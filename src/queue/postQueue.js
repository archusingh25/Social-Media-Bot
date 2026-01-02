import { Queue, Worker } from 'bullmq';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { LinkedInClient } from '../clients/linkedin.js';
import { TwitterClient } from '../clients/twitter.js';
import { Post } from '../models/Post.js';

const connection = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
};

// Create queue
export const postQueue = new Queue('post-scheduler', { connection });

// Create clients
const linkedinClient = new LinkedInClient();
const twitterClient = new TwitterClient();

// Create worker to process jobs
export const postWorker = new Worker(
  'post-scheduler',
  async (job) => {
    const { postId, platform, text, articleUrl } = job.data;

    logger.info(`Processing post job: ${postId} for ${platform}`);

    try {
      let result;

      if (platform === 'linkedin') {
        if (articleUrl) {
          result = await linkedinClient.postArticle(text, articleUrl);
        } else {
          result = await linkedinClient.postText(text);
        }
      } else if (platform === 'twitter') {
        if (articleUrl) {
          result = await twitterClient.postTweetWithUrl(text, articleUrl);
        } else {
          result = await twitterClient.postTweet(text);
        }
      } else {
        throw new Error(`Unknown platform: ${platform}`);
      }

      // Mark as published in database
      await Post.markPublished(postId, platform, result.postId);

      logger.info(`Successfully posted to ${platform}`, { postId, platform });
      return result;
    } catch (error) {
      // Mark as failed in database
      await Post.markFailed(postId, platform, error);
      logger.error(`Failed to post to ${platform}`, {
        postId,
        platform,
        error: error.message,
      });
      throw error;
    }
  },
  {
    connection,
    concurrency: 5, // Process up to 5 jobs concurrently
    limiter: {
      max: 10, // Max 10 jobs
      duration: 60000, // Per minute
    },
  }
);

// Worker event handlers
postWorker.on('completed', (job) => {
  logger.info(`Job ${job.id} completed successfully`);
});

postWorker.on('failed', (job, err) => {
  logger.error(`Job ${job.id} failed: ${err.message}`);
});

/**
 * Schedule a post to be published at a specific time
 */
export async function schedulePost(post) {
  const scheduledDate = new Date(post.scheduledFor);
  const delay = scheduledDate.getTime() - Date.now();

  if (delay < 0) {
    throw new Error('Scheduled time must be in the future');
  }

  // Create a job for each platform
  const jobs = [];

  for (const platform of post.platforms) {
    const job = await postQueue.add(
      'publish-post',
      {
        postId: post.id,
        platform,
        text: post.text,
        articleUrl: post.articleUrl,
      },
      {
        delay,
        attempts: config.retry.maxAttempts,
        backoff: {
          type: 'exponential',
          delay: config.retry.delayMs,
        },
        jobId: `${post.id}-${platform}`, // Unique job ID
      }
    );

    jobs.push(job);
  }

  logger.info(`Scheduled post ${post.id} for ${post.platforms.join(', ')}`, {
    scheduledFor: post.scheduledFor,
    jobsCount: jobs.length,
  });

  return jobs;
}

