import express from 'express';
import { Post } from '../models/Post.js';
import { schedulePost } from '../queue/postQueue.js';
import { scheduleRecurringPost } from '../scheduler/cronScheduler.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

/**
 * GET /api/posts
 * Get all posts with optional filters
 */
router.get('/', async (req, res) => {
  try {
    const filters = {
      status: req.query.status,
      platform: req.query.platform,
    };

    const posts = await Post.findAll(filters);
    res.json({ success: true, data: posts });
  } catch (error) {
    logger.error('Error fetching posts', { error: error.message });
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/posts/:id
 * Get a specific post by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ success: false, error: 'Post not found' });
    }

    res.json({ success: true, data: post });
  } catch (error) {
    logger.error('Error fetching post', { error: error.message });
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/posts
 * Create a new post
 */
router.post('/', async (req, res) => {
  try {
    const { text, platforms, scheduledFor, articleUrl, cronExpression } = req.body;

    // Validation
    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, error: 'Text is required' });
    }

    if (!platforms || !Array.isArray(platforms) || platforms.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'At least one platform is required',
      });
    }

    const validPlatforms = ['linkedin', 'twitter'];
    for (const platform of platforms) {
      if (!validPlatforms.includes(platform)) {
        return res.status(400).json({
          success: false,
          error: `Invalid platform: ${platform}. Must be one of: ${validPlatforms.join(', ')}`,
        });
      }
    }

    let scheduledDate;
    if (cronExpression) {
      // For recurring posts, use current time as initial scheduled time
      scheduledDate = new Date();
    } else {
      if (!scheduledFor) {
        return res.status(400).json({
          success: false,
          error: 'scheduledFor is required for non-recurring posts',
        });
      }
      scheduledDate = new Date(scheduledFor);
      if (isNaN(scheduledDate.getTime())) {
        return res.status(400).json({
          success: false,
          error: 'Invalid scheduledFor date format',
        });
      }
    }

    // Create post
    const post = await Post.create({
      text,
      platforms,
      scheduledFor: scheduledDate.toISOString(),
      articleUrl,
      cronExpression,
    });

    // Schedule the post
    if (cronExpression) {
      await scheduleRecurringPost(post, cronExpression);
    } else {
      await schedulePost(post);
    }

    res.status(201).json({ success: true, data: post });
  } catch (error) {
    logger.error('Error creating post', { error: error.message });
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /api/posts/:id
 * Update a post
 */
router.put('/:id', async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ success: false, error: 'Post not found' });
    }

    // Don't allow updating published posts
    if (post.status === 'published') {
      return res.status(400).json({
        success: false,
        error: 'Cannot update a published post',
      });
    }

    const updates = {};
    if (req.body.text !== undefined) updates.text = req.body.text;
    if (req.body.platforms !== undefined) updates.platforms = req.body.platforms;
    if (req.body.scheduledFor !== undefined) {
      updates.scheduledFor = new Date(req.body.scheduledFor).toISOString();
    }
    if (req.body.articleUrl !== undefined) updates.articleUrl = req.body.articleUrl;

    const updatedPost = await Post.update(req.params.id, updates);

    // If scheduled time changed, reschedule
    if (updates.scheduledFor && post.status === 'scheduled') {
      // Note: In production, you'd want to remove old jobs and create new ones
      // This is a simplified version
      await schedulePost(updatedPost);
    }

    res.json({ success: true, data: updatedPost });
  } catch (error) {
    logger.error('Error updating post', { error: error.message });
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /api/posts/:id
 * Delete a post
 */
router.delete('/:id', async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    
    if (!post) {
      return res.status(404).json({ success: false, error: 'Post not found' });
    }

    // Note: In production, you'd want to remove scheduled jobs from the queue
    // This is a simplified version
    await Post.delete(req.params.id);

    res.json({ success: true, message: 'Post deleted successfully' });
  } catch (error) {
    logger.error('Error deleting post', { error: error.message });
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;

