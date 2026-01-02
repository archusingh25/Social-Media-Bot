# Social Media Auto-Posting Platform

A robust Node.js application for scheduling and auto-posting content across LinkedIn and Twitter/X. Features include API rate limiting, automatic retries, and support for both one-time and recurring posts.

## Features

- ✅ **Multi-platform Support**: Post to LinkedIn and Twitter/X simultaneously
- ✅ **Scheduled Posting**: Schedule posts for future dates and times
- ✅ **Recurring Posts**: Support for cron-based recurring posts
- ✅ **Rate Limiting**: Built-in rate limiting to respect API limits
- ✅ **Automatic Retries**: Exponential backoff retry mechanism for failed posts
- ✅ **Job Queue**: BullMQ-based queue system for reliable job processing
- ✅ **REST API**: Easy-to-use REST API for managing posts
- ✅ **Error Handling**: Comprehensive error handling and logging

## Tech Stack

- **Node.js** - Runtime environment
- **Express** - Web framework
- **BullMQ** - Job queue management with Redis
- **node-cron** - Cron job scheduling
- **Axios** - HTTP client for API requests
- **Winston** - Logging
- **LowDB** - Lightweight JSON database

## Prerequisites

- Node.js 18+ 
- Redis server (for BullMQ)

## Installation

1. **Clone the repository** (or navigate to the project directory)

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Install and start Redis**:
   - **Windows**: Download from [redis.io](https://redis.io/download) or use WSL
   - **macOS**: `brew install redis && brew services start redis`
   - **Linux**: `sudo apt-get install redis-server && sudo systemctl start redis`

4. **Set up environment variables**:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and add your API credentials.

## Configuration

### LinkedIn API Setup

1. Go to [LinkedIn Developers](https://www.linkedin.com/developers/)
2. Create a new app
3. Request access to "Marketing Developer Platform" products
4. Generate an access token with `w_member_social` and `w_organization_social` scopes
5. Get your Organization ID from the app settings
6. Add credentials to `.env`:
   ```
   LINKEDIN_CLIENT_ID=your_client_id
   LINKEDIN_CLIENT_SECRET=your_client_secret
   LINKEDIN_ACCESS_TOKEN=your_access_token
   LINKEDIN_ORG_ID=your_organization_id
   ```

### Twitter/X API Setup

1. Go to [Twitter Developer Portal](https://developer.twitter.com/)
2. Create a new project and app
3. Generate API keys, Access tokens, and Bearer token
4. Enable OAuth 1.0a authentication
5. Add credentials to `.env`:
   ```
   TWITTER_API_KEY=your_api_key
   TWITTER_API_SECRET=your_api_secret
   TWITTER_ACCESS_TOKEN=your_access_token
   TWITTER_ACCESS_TOKEN_SECRET=your_access_token_secret
   TWITTER_BEARER_TOKEN=your_bearer_token
   ```

### Redis Configuration

Update Redis settings in `.env` if using a remote Redis instance:
```
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```

## Usage

### Start the Server

```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

The API will be available at `http://localhost:3000`

### API Endpoints

#### Create a Post

```bash
POST /api/posts
Content-Type: application/json

{
  "text": "Hello from Social Media Bot! 🚀",
  "platforms": ["linkedin", "twitter"],
  "scheduledFor": "2024-01-15T10:00:00Z",
  "articleUrl": "https://example.com/article" // optional
}
```

#### Create a Recurring Post

```bash
POST /api/posts
Content-Type: application/json

{
  "text": "Weekly reminder: Check out our latest updates!",
  "platforms": ["linkedin", "twitter"],
  "cronExpression": "0 9 * * 1" // Every Monday at 9 AM
}
```

#### Get All Posts

```bash
GET /api/posts?status=scheduled&platform=linkedin
```

#### Get a Specific Post

```bash
GET /api/posts/:id
```

#### Update a Post

```bash
PUT /api/posts/:id
Content-Type: application/json

{
  "text": "Updated post text",
  "scheduledFor": "2024-01-20T15:00:00Z"
}
```

#### Delete a Post

```bash
DELETE /api/posts/:id
```

### Cron Expression Examples

- `0 9 * * *` - Every day at 9:00 AM
- `0 9 * * 1` - Every Monday at 9:00 AM
- `0 9,17 * * *` - Every day at 9:00 AM and 5:00 PM
- `*/30 * * * *` - Every 30 minutes
- `0 0 1 * *` - First day of every month at midnight

## Rate Limiting

The platform includes built-in rate limiting:

- **LinkedIn**: Default 10 requests per minute (configurable)
- **Twitter**: Default 50 requests per minute (configurable)

Adjust in `.env`:
```
LINKEDIN_RATE_LIMIT_PER_MINUTE=10
TWITTER_RATE_LIMIT_PER_MINUTE=50
```

## Retry Mechanism

Failed posts are automatically retried with exponential backoff:

- **Default attempts**: 3
- **Initial delay**: 5 seconds
- **Backoff**: Exponential (5s, 10s, 20s)

Configure in `.env`:
```
MAX_RETRY_ATTEMPTS=3
RETRY_DELAY_MS=5000
```

## Project Structure

```
social-media-bot/
├── src/
│   ├── clients/          # API clients (LinkedIn, Twitter)
│   ├── config/           # Configuration management
│   ├── models/           # Data models (Post)
│   ├── queue/            # BullMQ queue setup
│   ├── routes/           # Express routes
│   ├── scheduler/        # Cron scheduler
│   ├── utils/            # Utilities (logger, rate limiter, retry handler)
│   └── index.js          # Application entry point
├── data/                 # JSON database storage
├── logs/                 # Application logs
├── .env                  # Environment variables (not in repo)
├── .env.example          # Example environment file
├── package.json
└── README.md
```

## Logging

Logs are written to:
- Console (colored output)
- `logs/combined.log` - All logs
- `logs/error.log` - Error logs only

## Error Handling

The platform handles various error scenarios:

- API rate limits (429 errors) - Automatic retry with backoff
- Network errors - Automatic retry
- Invalid requests (4xx errors) - Logged and not retried
- Server errors (5xx errors) - Automatic retry

## Development

### Running in Development Mode

```bash
npm run dev
```

This uses Node's `--watch` flag for automatic restarts on file changes.

### Adding New Platforms

1. Create a new client in `src/clients/`
2. Implement the required methods (`postText`, etc.)
3. Add platform to validation in `src/routes/posts.js`
4. Update the queue worker in `src/queue/postQueue.js`

## Troubleshooting

### Redis Connection Issues

- Ensure Redis is running: `redis-cli ping` (should return `PONG`)
- Check Redis connection settings in `.env`

### API Authentication Errors

- Verify API credentials in `.env`
- Check token expiration (LinkedIn tokens expire after some time)
- Ensure proper scopes/permissions are granted

### Posts Not Publishing

- Check logs in `logs/error.log`
- Verify scheduled time is in the future
- Check Redis queue status
- Verify API rate limits aren't being exceeded

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

