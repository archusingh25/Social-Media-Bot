import dotenv from 'dotenv';

dotenv.config();

export const config = {
  server: {
    port: process.env.PORT || 3000,
    env: process.env.NODE_ENV || 'development',
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  linkedin: {
    clientId: process.env.LINKEDIN_CLIENT_ID,
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
    accessToken: process.env.LINKEDIN_ACCESS_TOKEN,
    orgId: process.env.LINKEDIN_ORG_ID,
    rateLimitPerMinute: parseInt(process.env.LINKEDIN_RATE_LIMIT_PER_MINUTE || '10', 10),
  },
  twitter: {
    apiKey: process.env.TWITTER_API_KEY,
    apiSecret: process.env.TWITTER_API_SECRET,
    accessToken: process.env.TWITTER_ACCESS_TOKEN,
    accessTokenSecret: process.env.TWITTER_ACCESS_TOKEN_SECRET,
    bearerToken: process.env.TWITTER_BEARER_TOKEN,
    rateLimitPerMinute: parseInt(process.env.TWITTER_RATE_LIMIT_PER_MINUTE || '50', 10),
  },
  retry: {
    maxAttempts: parseInt(process.env.MAX_RETRY_ATTEMPTS || '3', 10),
    delayMs: parseInt(process.env.RETRY_DELAY_MS || '5000', 10),
  },
};

// Validate required configuration
const requiredFields = [
  ['linkedin', 'accessToken'],
  ['twitter', 'apiKey'],
  ['twitter', 'apiSecret'],
  ['twitter', 'accessToken'],
  ['twitter', 'accessTokenSecret'],
];

for (const [section, field] of requiredFields) {
  if (!config[section][field]) {
    console.warn(`Warning: ${section}.${field} is not set. Some features may not work.`);
  }
}

