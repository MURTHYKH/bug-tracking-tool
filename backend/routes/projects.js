const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const { validate, authenticate, checkProjectAdmin } = require('../middleware/auth');
const projectController = require('../controllers/projects');

// Apply authentication middleware to all routes
router.use(authenticate);

// @route   GET /api/projects
// @desc    Get all projects for the current user
// @access  Private
router.get('/', projectController.getUserProjects);

// @route   GET /api/projects/:id
// @desc    Get project by ID
// @access  Private (Project members)
router.get('/:id', projectController.getProjectById);

// @route   POST /api/projects
// @desc    Create a new project
// @access  Private
router.post(
  '/',
  [
    check('name', 'Project name is required').not().isEmpty(),
    check('description', 'Description is required').optional(),
  ],
  validate,
  projectController.createProject
);

// @route   PUT /api/projects/:id
// @desc    Update a project
// @access  Private (Project admin)
router.put(
  '/:id',
  [
    check('name', 'Project name is required').optional().not().isEmpty(),
    check('description', 'Description is required').optional(),
  ],
  validate,
  checkProjectAdmin,
  projectController.updateProject
);

// @route   DELETE /api/projects/:id
// @desc    Delete a project
// @access  Private (Project admin)
router.delete('/:id', checkProjectAdmin, projectController.deleteProject);

// Project Members Routes
// @route   GET /api/projects/:id/members
// @desc    Get all members of a project
// @access  Private (Project members)
router.get('/:id/members', projectController.getProjectMembers);

// @route   POST /api/projects/:id/members
// @desc    Add a member to a project
// @access  Private (Project admin)
router.post(
  '/:id/members',
  [
    check('userId', 'User ID is required').isInt(),
    check('role', 'Role must be one of: admin, developer, tester')
      .isIn(['admin', 'developer', 'tester'])
  ],
  validate,
  checkProjectAdmin,
  projectController.addProjectMember
);

// @route   PUT /api/projects/:projectId/members/:userId
// @desc    Update a project member's role
// @access  Private (Project admin)
router.put(
  '/:projectId/members/:userId',
  [
    check('role', 'Role must be one of: admin, developer, tester')
      .isIn(['admin', 'developer', 'tester'])
  ],
  validate,
  checkProjectAdmin,
  projectController.updateProjectMember
);

// @route   DELETE /api/projects/:projectId/members/:userId
// @desc    Remove a member from a project
// @access  Private (Project admin)
router.delete(
  '/:projectId/members/:userId',
  checkProjectAdmin,
  projectController.removeProjectMember
);

module.exports = router;
