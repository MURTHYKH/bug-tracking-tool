const db = require('../config/db');

// @desc    Get all bugs for a project
// @route   GET /api/bugs/project/:projectId
// @access  Private (Project members)
exports.getBugsByProject = (req, res) => {
  const { projectId } = req.params;
  
  const sql = `
    SELECT b.*, 
           u1.username as reporter_username,
           u2.username as assignee_username
    FROM bugs b
    LEFT JOIN users u1 ON b.created_by = u1.id
    LEFT JOIN users u2 ON b.assigned_to = u2.id
    WHERE b.project_id = ?
    ORDER BY 
      CASE b.status 
        WHEN 'open' THEN 1
        WHEN 'in_progress' THEN 2
        WHEN 'resolved' THEN 3
        WHEN 'closed' THEN 4
        ELSE 5
      END,
      CASE b.priority
        WHEN 'critical' THEN 1
        WHEN 'high' THEN 2
        WHEN 'medium' THEN 3
        WHEN 'low' THEN 4
        ELSE 5
      END,
      b.created_at DESC
  `;
  
  db.all(sql, [projectId], (err, bugs) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }
    
    res.json(bugs);
  });
};

// @desc    Get bugs assigned to the current user
// @route   GET /api/bugs/assigned
// @access  Private
exports.getAssignedBugs = (req, res) => {
  const userId = req.user.id;
  
  const sql = `
    SELECT b.*, p.name as project_name,
           u1.username as reporter_username,
           u2.username as assignee_username
    FROM bugs b
    JOIN projects p ON b.project_id = p.id
    LEFT JOIN users u1 ON b.created_by = u1.id
    LEFT JOIN users u2 ON b.assigned_to = u2.id
    WHERE b.assigned_to = ?
    ORDER BY b.updated_at DESC
  `;
  
  db.all(sql, [userId], (err, bugs) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }
    
    res.json(bugs);
  });
};

// @desc    Get bugs reported by the current user
// @route   GET /api/bugs/reported
// @access  Private
exports.getReportedBugs = (req, res) => {
  const userId = req.user.id;
  
  const sql = `
    SELECT b.*, p.name as project_name,
           u1.username as reporter_username,
           u2.username as assignee_username
    FROM bugs b
    JOIN projects p ON b.project_id = p.id
    LEFT JOIN users u1 ON b.created_by = u1.id
    LEFT JOIN users u2 ON b.assigned_to = u2.id
    WHERE b.created_by = ?
    ORDER BY b.created_at DESC
  `;
  
  db.all(sql, [userId], (err, bugs) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }
    
    res.json(bugs);
  });
};

// @desc    Get bug by ID
// @route   GET /api/bugs/:id
// @access  Private (Project members)
exports.getBugById = (req, res) => {
  const { id } = req.params;
  
  const sql = `
    SELECT b.*, 
           p.name as project_name,
           u1.username as reporter_username,
           u2.username as assignee_username
    FROM bugs b
    JOIN projects p ON b.project_id = p.id
    LEFT JOIN users u1 ON b.created_by = u1.id
    LEFT JOIN users u2 ON b.assigned_to = u2.id
    WHERE b.id = ?
  `;
  
  db.get(sql, [id], (err, bug) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }
    
    if (!bug) {
      return res.status(404).json({ errors: [{ msg: 'Bug not found' }] });
    }
    
    res.json(bug);
  });
};

// @desc    Create a new bug
// @route   POST /api/bugs
// @access  Private (Project members)
exports.createBug = (req, res) => {
  const { title, description, status = 'open', priority = 'medium', projectId } = req.body;
  const userId = req.user.id;
  
  const newBug = {
    title,
    description,
    status,
    priority,
    project_id: projectId,
    created_by: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  
  const sql = `
    INSERT INTO bugs (title, description, status, priority, project_id, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  
  db.run(
    sql,
    [
      newBug.title,
      newBug.description,
      newBug.status,
      newBug.priority,
      newBug.project_id,
      newBug.created_by,
      newBug.created_at,
      newBug.updated_at
    ],
    function(err) {
      if (err) {
        console.error('Error creating bug:', err);
        return res.status(500).json({ errors: [{ msg: 'Error creating bug' }] });
      }
      
      const bugId = this.lastID;
      
      // Get the created bug with additional details
      db.get(
        `SELECT b.*, u1.username as reporter_username, u2.username as assignee_username
         FROM bugs b
         LEFT JOIN users u1 ON b.created_by = u1.id
         LEFT JOIN users u2 ON b.assigned_to = u2.id
         WHERE b.id = ?`,
        [bugId],
        (err, bug) => {
          if (err) {
            console.error('Error fetching created bug:', err);
            return res.status(500).json({ errors: [{ msg: 'Error fetching created bug' }] });
          }
          
          res.status(201).json(bug);
        }
      );
    }
  );
};

// @desc    Update a bug
// @route   PUT /api/bugs/:id
// @access  Private (Bug reporter, assignee, or project admin)
exports.updateBug = (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  const { title, description, status, priority, assigned_to } = req.body;
  
  // First, get the current bug to check permissions
  db.get('SELECT * FROM bugs WHERE id = ?', [id], (err, bug) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }
    
    if (!bug) {
      return res.status(404).json({ errors: [{ msg: 'Bug not found' }] });
    }
    
    // Check if user has permission to update this bug
    // Allow if user is the reporter, assignee, or a project admin
    db.get(
      'SELECT * FROM project_members WHERE project_id = ? AND user_id = ? AND role = ?',
      [bug.project_id, userId, 'admin'],
      (err, isAdmin) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ errors: [{ msg: 'Server error' }] });
        }
        
        const isReporter = bug.created_by === userId;
        const isAssignee = bug.assigned_to === userId;
        
        if (!isAdmin && !isReporter && !isAssignee) {
          return res.status(403).json({ 
            errors: [{ msg: 'Not authorized to update this bug' }] 
          });
        }
        
        // Build the SQL query dynamically based on the fields provided
        const updates = [];
        const params = [];
        
        if (title !== undefined) {
          updates.push('title = ?');
          params.push(title);
        }
        
        if (description !== undefined) {
          updates.push('description = ?');
          params.push(description);
        }
        
        if (status !== undefined) {
          updates.push('status = ?');
          params.push(status);
        }
        
        if (priority !== undefined) {
          updates.push('priority = ?');
          params.push(priority);
        }
        
        if (assigned_to !== undefined) {
          updates.push('assigned_to = ?');
          params.push(assigned_to);
        }
        
        // Always update the updated_at timestamp
        updates.push('updated_at = ?');
        params.push(new Date().toISOString());
        
        // Add the bug ID to the params for the WHERE clause
        params.push(id);
        
        const sql = `UPDATE bugs SET ${updates.join(', ')} WHERE id = ?`;
        
        db.run(sql, params, function(err) {
          if (err) {
            console.error('Error updating bug:', err);
            return res.status(500).json({ errors: [{ msg: 'Error updating bug' }] });
          }
          
          if (this.changes === 0) {
            return res.status(404).json({ errors: [{ msg: 'Bug not found' }] });
          }
          
          // Get the updated bug with additional details
          db.get(
            `SELECT b.*, u1.username as reporter_username, u2.username as assignee_username
             FROM bugs b
             LEFT JOIN users u1 ON b.created_by = u1.id
             LEFT JOIN users u2 ON b.assigned_to = u2.id
             WHERE b.id = ?`,
            [id],
            (err, updatedBug) => {
              if (err) {
                console.error('Error fetching updated bug:', err);
                return res.status(500).json({ errors: [{ msg: 'Error fetching updated bug' }] });
              }
              
              res.json(updatedBug);
            }
          );
        });
      }
    );
  });
};

// @desc    Delete a bug
// @route   DELETE /api/bugs/:id
// @access  Private (Bug reporter or project admin)
exports.deleteBug = (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  
  // First, get the bug to check permissions
  db.get('SELECT * FROM bugs WHERE id = ?', [id], (err, bug) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }
    
    if (!bug) {
      return res.status(404).json({ errors: [{ msg: 'Bug not found' }] });
    }
    
    // Check if user is the reporter or a project admin
    db.get(
      'SELECT * FROM project_members WHERE project_id = ? AND user_id = ? AND role = ?',
      [bug.project_id, userId, 'admin'],
      (err, isAdmin) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ errors: [{ msg: 'Server error' }] });
        }
        
        const isReporter = bug.created_by === userId;
        
        if (!isAdmin && !isReporter) {
          return res.status(403).json({ 
            errors: [{ msg: 'Not authorized to delete this bug' }] 
          });
        }
        
        // Delete the bug
        db.run('DELETE FROM bugs WHERE id = ?', [id], function(err) {
          if (err) {
            console.error('Error deleting bug:', err);
            return res.status(500).json({ errors: [{ msg: 'Error deleting bug' }] });
          }
          
          if (this.changes === 0) {
            return res.status(404).json({ errors: [{ msg: 'Bug not found' }] });
          }
          
          // Also delete associated comments
          db.run('DELETE FROM comments WHERE bug_id = ?', [id], (err) => {
            if (err) {
              console.error('Error deleting comments:', err);
              // Don't fail the request if comments deletion fails
            }
            
            res.json({ msg: 'Bug deleted successfully' });
          });
        });
      }
    );
  });
};
