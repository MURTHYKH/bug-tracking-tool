const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
exports.register = (req, res, next) => {
  const { username, email, password } = req.body;

  // Check if user already exists
  db.get('SELECT * FROM users WHERE email = ? OR username = ?', [email, username], (err, user) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }

    if (user) {
      return res.status(400).json({ 
        errors: [{ 
          msg: user.email === email ? 'Email already exists' : 'Username already taken' 
        }] 
      });
    }

    // Create user
    bcrypt.genSalt(10, (err, salt) => {
      if (err) throw err;
      
      bcrypt.hash(password, salt, (err, hashedPassword) => {
        if (err) throw err;

        const newUser = {
          username,
          email,
          password: hashedPassword,
          role: 'user',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };

        const sql = 'INSERT INTO users (username, email, password, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)';
        
        db.run(sql, 
          [newUser.username, newUser.email, newUser.password, newUser.role, newUser.created_at, newUser.updated_at], 
          function(err) {
            if (err) {
              console.error('Error creating user:', err);
              return res.status(500).json({ errors: [{ msg: 'Error creating user' }] });
            }

            const userId = this.lastID;
            
            // Create payload for JWT
            const payload = {
              user: {
                id: userId,
                username: newUser.username,
                email: newUser.email,
                role: newUser.role
              }
            };

            // Sign JWT
            jwt.sign(
              payload,
              process.env.JWT_SECRET,
              { expiresIn: '7d' },
              (err, token) => {
                if (err) throw err;
                res.json({ token });
              }
            );
          }
        );
      });
    });
  });
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
exports.login = (req, res) => {
  const { email, password } = req.body;

  // Check if user exists
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }

    if (!user) {
      return res.status(400).json({ errors: [{ msg: 'Invalid credentials' }] });
    }

    // Check password
    bcrypt.compare(password, user.password, (err, isMatch) => {
      if (err) throw err;

      if (!isMatch) {
        return res.status(400).json({ errors: [{ msg: 'Invalid credentials' }] });
      }

      // Create payload for JWT
      const payload = {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role
        }
      };

      // Sign JWT
      jwt.sign(
        payload,
        process.env.JWT_SECRET,
        { expiresIn: '7d' },
        (err, token) => {
          if (err) throw err;
          res.json({ token });
        }
      );
    });
  });
};

// @desc    Get user by token
// @route   GET /api/auth/user
// @access  Private
exports.getUser = (req, res) => {
  // User is already in req.user from the auth middleware
  db.get(
    'SELECT id, username, email, role, created_at FROM users WHERE id = ?',
    [req.user.id],
    (err, user) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      if (!user) {
        return res.status(404).json({ errors: [{ msg: 'User not found' }] });
      }
      
      res.json(user);
    }
  );
};

// Export the authenticate middleware for use in routes
exports.authenticate = authenticate;
