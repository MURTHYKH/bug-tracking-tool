const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const { validate, authenticate, checkProjectMember } = require('../middleware/auth');
const bugController = require('../controllers/bugs');

// Apply authentication middleware to all routes
router.use(authenticate);

// @route   GET /api/bugs/project/:projectId
// @desc    Get all bugs for a project
// @access  Private (Project members)
router.get('/project/:projectId', checkProjectMember, bugController.getBugsByProject);

// @route   GET /api/bugs/assigned
// @desc    Get bugs assigned to the current user
// @access  Private
router.get('/assigned', bugController.getAssignedBugs);

// @route   GET /api/bugs/reported
// @desc    Get bugs reported by the current user
// @access  Private
router.get('/reported', bugController.getReportedBugs);

// @route   GET /api/bugs/:id
// @desc    Get bug by ID
// @access  Private (Project members)
router.get('/:id', bugController.getBugById);

// @route   POST /api/bugs
// @desc    Create a new bug
// @access  Private (Project members)
router.post(
  '/',
  [
    check('title', 'Title is required').not().isEmpty(),
    check('description', 'Description is required').not().isEmpty(),
    check('projectId', 'Project ID is required').isInt(),
    check('priority', 'Priority must be one of: low, medium, high, critical')
      .optional()
      .isIn(['low', 'medium', 'high', 'critical']),
  ],
  validate,
  checkProjectMember,
  bugController.createBug
);

// @route   PUT /api/bugs/:id
// @desc    Update a bug
// @access  Private (Bug reporter, assignee, or project admin)
router.put(
  '/:id',
  [
    check('title', 'Title is required').optional().not().isEmpty(),
    check('description', 'Description is required').optional().not().isEmpty(),
    check('status', 'Status must be one of: open, in_progress, resolved, closed')
      .optional()
      .isIn(['open', 'in_progress', 'resolved', 'closed']),
    check('priority', 'Priority must be one of: low, medium, high, critical')
      .optional()
      .isIn(['low', 'medium', 'high', 'critical']),
  ],
  validate,
  bugController.updateBug
);

// @route   DELETE /api/bugs/:id
// @desc    Delete a bug
// @access  Private (Bug reporter or project admin)
router.delete('/:id', bugController.deleteBug);

module.exports = router;
