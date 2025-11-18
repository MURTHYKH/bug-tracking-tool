// Error handler middleware
exports.errorHandler = (err, req, res, next) => {
  console.error(err.stack);

  // Default error status and message
  let statusCode = err.statusCode || 500;
  let message = 'Server Error';
  let errors = [];

  // Handle specific error types
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation Error';
    errors = Object.values(err.errors).map(e => ({
      msg: e.message,
      param: e.param,
      value: e.value
    }));
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
    errors = [{ msg: 'Authentication token is invalid' }];
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
    errors = [{ msg: 'Authentication token has expired' }];
  } else if (err.code === 'SQLITE_CONSTRAINT') {
    statusCode = 400;
    message = 'Database constraint error';
    
    if (err.message.includes('UNIQUE constraint failed: users.email')) {
      errors = [{ msg: 'Email already exists', param: 'email' }];
    } else if (err.message.includes('UNIQUE constraint failed: users.username')) {
      errors = [{ msg: 'Username already taken', param: 'username' }];
    } else {
      errors = [{ msg: 'Database constraint violation' }];
    }
  } else if (err.customMessage) {
    // Custom error with message
    message = err.message || message;
    errors = [{ msg: err.customMessage }];
  } else if (process.env.NODE_ENV === 'development') {
    // In development, send the full error
    message = err.message || message;
    errors = [{ msg: err.message, stack: err.stack }];
  }

  // Send error response
  res.status(statusCode).json({
    success: false,
    message,
    errors: errors.length ? errors : [{ msg: err.message || 'An error occurred' }],
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

// 404 Not Found middleware
exports.notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

// Async handler wrapper to catch async/await errors
exports.asyncHandler = (fn) => (req, res, next) => {
  return Promise.resolve(fn(req, res, next)).catch(next);
};
