const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const { validate } = require('../middleware/auth');
const authController = require('../controllers/auth');

// @route   POST api/auth/register
// @desc    Register user
// @access  Public
router.post(
  '/register',
  [
    check('username', 'Username is required').not().isEmpty(),
    check('email', 'Please include a valid email').isEmail(),
    check('password', 'Please enter a password with 6 or more characters').isLength({ min: 6 })
  ],
  validate,
  authController.register
);

// @route   POST api/auth/login
// @desc    Authenticate user & get token
// @access  Public
router.post(
  '/login',
  [
    check('email', 'Please include a valid email').isEmail(),
    check('password', 'Password is required').exists()
  ],
  validate,
  authController.login
);

// @route   GET api/auth/user
// @desc    Get user by token
// @access  Private
router.get('/user', authController.authenticate, authController.getUser);

module.exports = router;
