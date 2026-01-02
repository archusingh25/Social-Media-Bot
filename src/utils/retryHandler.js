import { logger } from './logger.js';

/**
 * Retry handler with exponential backoff
 */
export async function retryWithBackoff(
  fn,
  maxAttempts = 3,
  baseDelay = 5000,
  onRetry = null
) {
  let lastError;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      if (attempt < maxAttempts) {
        const delay = baseDelay * Math.pow(2, attempt - 1);
        logger.warn(
          `Attempt ${attempt}/${maxAttempts} failed: ${error.message}. Retrying in ${delay}ms...`
        );
        
        if (onRetry) {
          onRetry(attempt, error, delay);
        }
        
        await new Promise((resolve) => setTimeout(resolve, delay));
      } else {
        logger.error(
          `All ${maxAttempts} attempts failed. Last error: ${error.message}`
        );
      }
    }
  }

  throw lastError;
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error) {
  if (!error.response) {
    return true; // Network errors are retryable
  }

  const status = error.response?.status;
  
  // Retry on 5xx errors and rate limit errors
  return (
    (status >= 500 && status < 600) ||
    status === 429 || // Too Many Requests
    status === 408 || // Request Timeout
    status === 503 || // Service Unavailable
    status === 504    // Gateway Timeout
  );
}

