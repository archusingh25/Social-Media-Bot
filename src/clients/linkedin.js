import axios from 'axios';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { RateLimiter } from '../utils/rateLimiter.js';
import { retryWithBackoff, isRetryableError } from '../utils/retryHandler.js';

export class LinkedInClient {
  constructor() {
    this.accessToken = config.linkedin.accessToken;
    this.orgId = config.linkedin.orgId;
    this.baseURL = 'https://api.linkedin.com/v2';
    this.rateLimiter = new RateLimiter(
      config.linkedin.rateLimitPerMinute,
      60 * 1000
    );
  }

  /**
   * Make an authenticated request to LinkedIn API
   */
  async makeRequest(method, endpoint, data = null) {
    await this.rateLimiter.waitUntilAvailable();
    this.rateLimiter.recordRequest();

    const url = `${this.baseURL}${endpoint}`;
    const headers = {
      Authorization: `Bearer ${this.accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    };

    try {
      const response = await retryWithBackoff(
        async () => {
          const requestConfig = {
            method,
            url,
            headers,
          };

          if (data) {
            requestConfig.data = data;
          }

          const response = await axios(requestConfig);
          return response;
        },
        config.retry.maxAttempts,
        config.retry.delayMs,
        (attempt, error) => {
          if (isRetryableError(error)) {
            logger.warn(`LinkedIn API retry ${attempt}: ${error.message}`);
          } else {
            throw error; // Non-retryable error
          }
        }
      );

      return response.data;
    } catch (error) {
      logger.error(`LinkedIn API error: ${error.message}`, {
        endpoint,
        status: error.response?.status,
        data: error.response?.data,
      });
      throw error;
    }
  }

  /**
   * Post a text update to LinkedIn
   * @param {string} text - The text content to post
   * @returns {Promise<Object>} The created post
   */
  async postText(text) {
    if (!this.orgId) {
      throw new Error('LinkedIn organization ID is required for posting');
    }

    const shareData = {
      author: `urn:li:organization:${this.orgId}`,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: {
            text: text,
          },
          shareMediaCategory: 'NONE',
        },
      },
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
      },
    };

    try {
      const response = await this.makeRequest('POST', '/ugcPosts', shareData);
      logger.info('Successfully posted to LinkedIn', { postId: response.id });
      return {
        success: true,
        postId: response.id,
        platform: 'linkedin',
        text,
      };
    } catch (error) {
      logger.error('Failed to post to LinkedIn', { error: error.message });
      throw error;
    }
  }

  /**
   * Post a text with an article link
   * @param {string} text - The text content
   * @param {string} articleUrl - The article URL to share
   * @returns {Promise<Object>} The created post
   */
  async postArticle(text, articleUrl) {
    if (!this.orgId) {
      throw new Error('LinkedIn organization ID is required for posting');
    }

    const shareData = {
      author: `urn:li:organization:${this.orgId}`,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: {
            text: text,
          },
          shareMediaCategory: 'ARTICLE',
          media: [
            {
              status: 'READY',
              description: {
                text: text.substring(0, 200), // First 200 chars as description
              },
              originalUrl: articleUrl,
            },
          ],
        },
      },
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
      },
    };

    try {
      const response = await this.makeRequest('POST', '/ugcPosts', shareData);
      logger.info('Successfully posted article to LinkedIn', {
        postId: response.id,
      });
      return {
        success: true,
        postId: response.id,
        platform: 'linkedin',
        text,
        articleUrl,
      };
    } catch (error) {
      logger.error('Failed to post article to LinkedIn', {
        error: error.message,
      });
      throw error;
    }
  }
}

