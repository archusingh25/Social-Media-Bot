import { Low } from 'lowdb';
import { JSONFile } from 'lowdb/node';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Initialize database
const adapter = new JSONFile(join(__dirname, '../../data/posts.json'));
const db = new Low(adapter, { posts: [] });

// Initialize database with empty array if it doesn't exist
await db.read();
if (!db.data || !db.data.posts) {
  db.data = db.data || {};
  db.data.posts = [];
  await db.write();
}

export class Post {
  /**
   * Create a new post
   */
  static async create(postData) {
    await db.read();
    
    const post = {
      id: uuidv4(),
      text: postData.text,
      platforms: postData.platforms || [], // ['linkedin', 'twitter']
      scheduledFor: postData.scheduledFor, // ISO date string
      articleUrl: postData.articleUrl || null,
      status: 'scheduled', // scheduled, published, failed
      createdAt: new Date().toISOString(),
      publishedAt: null,
      publishedOn: {}, // { linkedin: { postId: '...', publishedAt: '...' }, twitter: { ... } }
      errors: {},
      cronExpression: postData.cronExpression || null, // For recurring posts
      isRecurring: !!postData.cronExpression,
    };

    db.data.posts.push(post);
    await db.write();
    
    return post;
  }

  /**
   * Get all posts
   */
  static async findAll(filters = {}) {
    await db.read();
    let posts = [...db.data.posts];

    if (filters.status) {
      posts = posts.filter((p) => p.status === filters.status);
    }

    if (filters.platform) {
      posts = posts.filter((p) => p.platforms.includes(filters.platform));
    }

    return posts.sort((a, b) => 
      new Date(b.createdAt) - new Date(a.createdAt)
    );
  }

  /**
   * Get a post by ID
   */
  static async findById(id) {
    await db.read();
    return db.data.posts.find((p) => p.id === id);
  }

  /**
   * Get posts scheduled for a specific time range
   */
  static async findScheduled(startTime, endTime) {
    await db.read();
    return db.data.posts.filter((post) => {
      if (post.status !== 'scheduled') return false;
      const scheduledDate = new Date(post.scheduledFor);
      return scheduledDate >= startTime && scheduledDate <= endTime;
    });
  }

  /**
   * Update a post
   */
  static async update(id, updates) {
    await db.read();
    const postIndex = db.data.posts.findIndex((p) => p.id === id);
    
    if (postIndex === -1) {
      throw new Error('Post not found');
    }

    db.data.posts[postIndex] = {
      ...db.data.posts[postIndex],
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    await db.write();
    return db.data.posts[postIndex];
  }

  /**
   * Delete a post
   */
  static async delete(id) {
    await db.read();
    const postIndex = db.data.posts.findIndex((p) => p.id === id);
    
    if (postIndex === -1) {
      throw new Error('Post not found');
    }

    db.data.posts.splice(postIndex, 1);
    await db.write();
    
    return true;
  }

  /**
   * Mark post as published for a platform
   */
  static async markPublished(id, platform, postId) {
    await db.read();
    const postIndex = db.data.posts.findIndex((p) => p.id === id);
    
    if (postIndex === -1) {
      throw new Error('Post not found');
    }

    const post = db.data.posts[postIndex];
    post.publishedOn[platform] = {
      postId,
      publishedAt: new Date().toISOString(),
    };

    // If all platforms are published, mark as published
    const allPublished = post.platforms.every(
      (p) => post.publishedOn[p] && post.publishedOn[p].postId
    );

    if (allPublished) {
      post.status = 'published';
      post.publishedAt = new Date().toISOString();
    }

    await db.write();
    return post;
  }

  /**
   * Mark post as failed for a platform
   */
  static async markFailed(id, platform, error) {
    await db.read();
    const postIndex = db.data.posts.findIndex((p) => p.id === id);
    
    if (postIndex === -1) {
      throw new Error('Post not found');
    }

    const post = db.data.posts[postIndex];
    post.errors[platform] = {
      message: error.message,
      timestamp: new Date().toISOString(),
    };

    // If all platforms failed, mark as failed
    const allFailed = post.platforms.every(
      (p) => post.errors[p] && !post.publishedOn[p]
    );

    if (allFailed) {
      post.status = 'failed';
    } else {
      post.status = 'partial'; // Some platforms succeeded
    }

    await db.write();
    return post;
  }
}

