import cron from 'node-cron';
import { logger } from '../utils/logger.js';
import { Post } from '../models/Post.js';
import { schedulePost } from '../queue/postQueue.js';

/**
 * Schedule recurring posts based on cron expressions
 */
export function initializeCronScheduler() {
  // Check for scheduled posts every minute
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      const oneMinuteFromNow = new Date(now.getTime() + 60 * 1000);

      // Find posts scheduled for the next minute
      const scheduledPosts = await Post.findScheduled(now, oneMinuteFromNow);

      for (const post of scheduledPosts) {
        try {
          await schedulePost(post);
        } catch (error) {
          logger.error(`Failed to schedule post ${post.id}`, {
            error: error.message,
          });
        }
      }
    } catch (error) {
      logger.error('Error in cron scheduler', { error: error.message });
    }
  });

  logger.info('Cron scheduler initialized - checking for scheduled posts every minute');
}

/**
 * Schedule a recurring post based on cron expression
 */
export async function scheduleRecurringPost(post, cronExpression) {
  // Validate cron expression
  if (!cron.validate(cronExpression)) {
    throw new Error(`Invalid cron expression: ${cronExpression}`);
  }

  // Create a task that runs on the cron schedule
  cron.schedule(cronExpression, async () => {
    try {
      logger.info(`Executing recurring post ${post.id}`, { cronExpression });

      // Create a new post instance for this occurrence
      const newPost = {
        ...post,
        id: undefined, // Will be generated
        scheduledFor: new Date().toISOString(),
        cronExpression: null, // Don't make this one recurring
        isRecurring: false,
      };

      const createdPost = await Post.create(newPost);
      await schedulePost(createdPost);
    } catch (error) {
      logger.error(`Failed to execute recurring post ${post.id}`, {
        error: error.message,
      });
    }
  });

  logger.info(`Scheduled recurring post ${post.id}`, { cronExpression });
}

