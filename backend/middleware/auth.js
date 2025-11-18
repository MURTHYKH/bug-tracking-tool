const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const db = require('../config/db');

// Authentication middleware
exports.authenticate = (req, res, next) => {
  // Get token from header
  const token = req.header('x-auth-token');

  // Check if no token
  if (!token) {
    return res.status(401).json({ errors: [{ msg: 'No token, authorization denied' }] });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Add user from payload
    req.user = decoded.user;
    next();
  } catch (err) {
    res.status(401).json({ errors: [{ msg: 'Token is not valid' }] });
  }
};

// Authorization middleware
exports.authorize = (roles = []) => {
  return (req, res, next) => {
    if (roles.length && !roles.includes(req.user.role)) {
      return res.status(403).json({ errors: [{ msg: 'Not authorized to access this route' }] });
    }
    next();
  };
};

// Check project membership
exports.checkProjectMember = (req, res, next) => {
  const { projectId } = req.params;
  const userId = req.user.id;

  const sql = 'SELECT * FROM project_members WHERE project_id = ? AND user_id = ?';
  
  db.get(sql, [projectId, userId], (err, row) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }
    
    if (!row) {
      return res.status(403).json({ errors: [{ msg: 'Not authorized to access this project' }] });
    }
    
    req.projectMember = row;
    next();
  });
};

// Check project admin
exports.checkProjectAdmin = (req, res, next) => {
  const { projectId } = req.params;
  const userId = req.user.id;

  const sql = 'SELECT * FROM project_members WHERE project_id = ? AND user_id = ? AND role = ?';
  
  db.get(sql, [projectId, userId, 'admin'], (err, row) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }
    
    if (!row) {
      return res.status(403).json({ 
        errors: [{ msg: 'Not authorized. Only project admins can perform this action' }] 
      });
    }
    
    next();
  });
};

// Validation middleware
exports.validate = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    return res.status(400).json({ errors: errors.array() });
  };
};
