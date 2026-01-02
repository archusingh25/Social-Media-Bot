/**
 * Simple in-memory rate limiter for API calls
 */
export class RateLimiter {
  constructor(maxRequests, windowMs) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.requests = [];
  }

  /**
   * Check if a request can be made
   * @returns {boolean} True if request can be made, false otherwise
   */
  canMakeRequest() {
    const now = Date.now();
    
    // Remove old requests outside the window
    this.requests = this.requests.filter(
      (timestamp) => now - timestamp < this.windowMs
    );

    return this.requests.length < this.maxRequests;
  }

  /**
   * Record a request
   */
  recordRequest() {
    this.requests.push(Date.now());
  }

  /**
   * Get time until next request can be made (in ms)
   * @returns {number} Milliseconds until next request can be made
   */
  getTimeUntilNextRequest() {
    if (this.canMakeRequest()) {
      return 0;
    }

    const now = Date.now();
    const oldestRequest = Math.min(...this.requests);
    const elapsed = now - oldestRequest;
    return this.windowMs - elapsed;
  }

  /**
   * Wait until a request can be made
   * @returns {Promise<void>}
   */
  async waitUntilAvailable() {
    while (!this.canMakeRequest()) {
      const waitTime = this.getTimeUntilNextRequest();
      if (waitTime > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitTime + 100)); // Add 100ms buffer
      }
    }
  }
}

