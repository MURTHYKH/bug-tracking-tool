const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const { validate, authenticate, checkProjectMember } = require('../middleware/auth');
const commentController = require('../controllers/comments');

// Apply authentication middleware to all routes
router.use(authenticate);

// @route   GET /api/comments/bug/:bugId
// @desc    Get all comments for a bug
// @access  Private (Project members)
router.get('/bug/:bugId', commentController.getCommentsByBug);

// @route   POST /api/comments
// @desc    Add a comment to a bug
// @access  Private (Project members)
router.post(
  '/',
  [
    check('content', 'Comment content is required').not().isEmpty(),
    check('bugId', 'Bug ID is required').isInt(),
  ],
  validate,
  commentController.createComment
);

// @route   PUT /api/comments/:id
// @desc    Update a comment
// @access  Private (Comment author or project admin)
router.put(
  '/:id',
  [
    check('content', 'Comment content is required').not().isEmpty(),
  ],
  validate,
  commentController.updateComment
);

// @route   DELETE /api/comments/:id
// @desc    Delete a comment
// @access  Private (Comment author or project admin)
router.delete('/:id', commentController.deleteComment);

module.exports = router;
