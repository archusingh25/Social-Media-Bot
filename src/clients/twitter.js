import axios from 'axios';
import crypto from 'crypto';
import OAuth from 'oauth-1.0a';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { RateLimiter } from '../utils/rateLimiter.js';
import { retryWithBackoff, isRetryableError } from '../utils/retryHandler.js';

export class TwitterClient {
  constructor() {
    this.apiKey = config.twitter.apiKey;
    this.apiSecret = config.twitter.apiSecret;
    this.accessToken = config.twitter.accessToken;
    this.accessTokenSecret = config.twitter.accessTokenSecret;
    this.bearerToken = config.twitter.bearerToken;
    this.baseURL = 'https://api.twitter.com/2';
    this.rateLimiter = new RateLimiter(
      config.twitter.rateLimitPerMinute,
      60 * 1000
    );

    // OAuth 1.0a setup for authenticated requests
    this.oauth = new OAuth({
      consumer: {
        key: this.apiKey,
        secret: this.apiSecret,
      },
      signature_method: 'HMAC-SHA1',
      hash_function(baseString, key) {
        return crypto.createHmac('sha1', key).update(baseString).digest('base64');
      },
    });
  }

  /**
   * Generate OAuth authorization header
   */
  getAuthHeader(url, method, data = null) {
    const token = {
      key: this.accessToken,
      secret: this.accessTokenSecret,
    };

    return this.oauth.toHeader(
      this.oauth.authorize(
        {
          url,
          method,
        },
        token,
        data
      )
    );
  }

  /**
   * Make an authenticated request to Twitter API
   */
  async makeRequest(method, endpoint, data = null) {
    await this.rateLimiter.waitUntilAvailable();
    this.rateLimiter.recordRequest();

    const url = `${this.baseURL}${endpoint}`;
    const headers = this.getAuthHeader(url, method, data);
    headers['Content-Type'] = 'application/json';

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
            logger.warn(`Twitter API retry ${attempt}: ${error.message}`);
          } else {
            throw error; // Non-retryable error
          }
        }
      );

      return response.data;
    } catch (error) {
      logger.error(`Twitter API error: ${error.message}`, {
        endpoint,
        status: error.response?.status,
        data: error.response?.data,
      });
      throw error;
    }
  }

  /**
   * Post a tweet
   * @param {string} text - The tweet text (max 280 characters)
   * @returns {Promise<Object>} The created tweet
   */
  async postTweet(text) {
    if (text.length > 280) {
      throw new Error('Tweet text exceeds 280 characters');
    }

    const tweetData = {
      text: text,
    };

    try {
      const response = await this.makeRequest('POST', '/tweets', tweetData);
      logger.info('Successfully posted to Twitter', {
        tweetId: response.data?.id,
      });
      return {
        success: true,
        postId: response.data?.id,
        platform: 'twitter',
        text,
      };
    } catch (error) {
      logger.error('Failed to post to Twitter', { error: error.message });
      throw error;
    }
  }

  /**
   * Post a tweet with a URL
   * @param {string} text - The tweet text
   * @param {string} url - The URL to include in the tweet
   * @returns {Promise<Object>} The created tweet
   */
  async postTweetWithUrl(text, url) {
    const fullText = `${text} ${url}`;
    if (fullText.length > 280) {
      // Twitter counts URLs as 23 characters
      const urlLength = 23;
      const maxTextLength = 280 - urlLength - 1; // -1 for space
      const truncatedText = text.substring(0, maxTextLength);
      return this.postTweet(`${truncatedText} ${url}`);
    }
    return this.postTweet(fullText);
  }
}

