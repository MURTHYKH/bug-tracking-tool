const db = require('../config/db');

// @desc    Get all projects for the current user
// @route   GET /api/projects
// @access  Private
exports.getUserProjects = (req, res) => {
  const userId = req.user.id;
  
  const sql = `
    SELECT p.*, pm.role, u.username as created_by_username
    FROM projects p
    JOIN project_members pm ON p.id = pm.project_id
    JOIN users u ON p.created_by = u.id
    WHERE pm.user_id = ?
    ORDER BY p.updated_at DESC
  `;
  
  db.all(sql, [userId], (err, projects) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ errors: [{ msg: 'Server error' }] });
    }
    
    res.json(projects);
  });
};

// @desc    Get project by ID
// @route   GET /api/projects/:id
// @access  Private (Project members)
exports.getProjectById = (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  
  // First check if user is a member of the project
  db.get(
    'SELECT * FROM project_members WHERE project_id = ? AND user_id = ?',
    [id, userId],
    (err, membership) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      if (!membership) {
        return res.status(403).json({ 
          errors: [{ msg: 'Not authorized to access this project' }] 
        });
      }
      
      // Get project details
      db.get(
        `SELECT p.*, u.username as created_by_username
         FROM projects p
         JOIN users u ON p.created_by = u.id
         WHERE p.id = ?`,
        [id],
        (err, project) => {
          if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ errors: [{ msg: 'Server error' }] });
          }
          
          if (!project) {
            return res.status(404).json({ errors: [{ msg: 'Project not found' }] });
          }
          
          // Add user's role in the project
          project.role = membership.role;
          
          res.json(project);
        }
      );
    }
  );
};

// @desc    Create a new project
// @route   POST /api/projects
// @access  Private
exports.createProject = (req, res) => {
  const { name, description = '' } = req.body;
  const userId = req.user.id;
  
  const newProject = {
    name,
    description,
    created_by: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  
  // Start a transaction
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // Insert the project
    db.run(
      'INSERT INTO projects (name, description, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [newProject.name, newProject.description, newProject.created_by, newProject.created_at, newProject.updated_at],
      function(err) {
        if (err) {
          console.error('Error creating project:', err);
          return db.run('ROLLBACK', () => {
            res.status(500).json({ errors: [{ msg: 'Error creating project' }] });
          });
        }
        
        const projectId = this.lastID;
        
        // Add the creator as an admin member
        db.run(
          'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
          [projectId, userId, 'admin'],
          function(err) {
            if (err) {
              console.error('Error adding project member:', err);
              return db.run('ROLLBACK', () => {
                res.status(500).json({ errors: [{ msg: 'Error adding project member' }] });
              });
            }
            
            // Commit the transaction
            db.run('COMMIT', (err) => {
              if (err) {
                console.error('Error committing transaction:', err);
                return res.status(500).json({ errors: [{ msg: 'Error creating project' }] });
              }
              
              // Get the created project with additional details
              db.get(
                `SELECT p.*, u.username as created_by_username
                 FROM projects p
                 JOIN users u ON p.created_by = u.id
                 WHERE p.id = ?`,
                [projectId],
                (err, project) => {
                  if (err) {
                    console.error('Error fetching created project:', err);
                    return res.status(500).json({ errors: [{ msg: 'Error fetching created project' }] });
                  }
                  
                  // Add user's role in the project
                  project.role = 'admin';
                  
                  res.status(201).json(project);
                }
              );
            });
          }
        );
      }
    );
  });
};

// @desc    Update a project
// @route   PUT /api/projects/:id
// @access  Private (Project admin)
exports.updateProject = (req, res) => {
  const { id } = req.params;
  const { name, description } = req.body;
  
  // Build the SQL query dynamically based on the fields provided
  const updates = [];
  const params = [];
  
  if (name !== undefined) {
    updates.push('name = ?');
    params.push(name);
  }
  
  if (description !== undefined) {
    updates.push('description = ?');
    params.push(description);
  }
  
  // Always update the updated_at timestamp
  updates.push('updated_at = ?');
  params.push(new Date().toISOString());
  
  // Add the project ID to the params for the WHERE clause
  params.push(id);
  
  const sql = `UPDATE projects SET ${updates.join(', ')} WHERE id = ?`;
  
  db.run(sql, params, function(err) {
    if (err) {
      console.error('Error updating project:', err);
      return res.status(500).json({ errors: [{ msg: 'Error updating project' }] });
    }
    
    if (this.changes === 0) {
      return res.status(404).json({ errors: [{ msg: 'Project not found' }] });
    }
    
    // Get the updated project with additional details
    db.get(
      `SELECT p.*, u.username as created_by_username
       FROM projects p
       JOIN users u ON p.created_by = u.id
       WHERE p.id = ?`,
      [id],
      (err, project) => {
        if (err) {
          console.error('Error fetching updated project:', err);
          return res.status(500).json({ errors: [{ msg: 'Error fetching updated project' }] });
        }
        
        // Get the user's role in the project
        db.get(
          'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
          [id, req.user.id],
          (err, membership) => {
            if (err) {
              console.error('Error fetching user role:', err);
              // Continue without the role if there's an error
              return res.json(project);
            }
            
            project.role = membership.role;
            res.json(project);
          }
        );
      }
    );
  });
};

// @desc    Delete a project
// @route   DELETE /api/projects/:id
// @access  Private (Project admin)
exports.deleteProject = (req, res) => {
  const { id } = req.params;
  
  // Start a transaction
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    // First delete all project members
    db.run('DELETE FROM project_members WHERE project_id = ?', [id], function(err) {
      if (err) {
        console.error('Error deleting project members:', err);
        return db.run('ROLLBACK', () => {
          res.status(500).json({ errors: [{ msg: 'Error deleting project' }] });
        });
      }
      
      // Then delete all bugs and their comments
      db.all('SELECT id FROM bugs WHERE project_id = ?', [id], (err, bugs) => {
        if (err) {
          console.error('Error fetching project bugs:', err);
          return db.run('ROLLBACK', () => {
            res.status(500).json({ errors: [{ msg: 'Error deleting project' }] });
          });
        }
        
        // If there are bugs, delete their comments first
        if (bugs.length > 0) {
          const bugIds = bugs.map(bug => bug.id);
          const placeholders = bugIds.map(() => '?').join(',');
          
          db.run(
            `DELETE FROM comments WHERE bug_id IN (${placeholders})`,
            bugIds,
            function(err) {
              if (err) {
                console.error('Error deleting bug comments:', err);
                return db.run('ROLLBACK', () => {
                  res.status(500).json({ errors: [{ msg: 'Error deleting project' }] });
                });
              }
              
              // Now delete the bugs
              db.run('DELETE FROM bugs WHERE project_id = ?', [id], function(err) {
                if (err) {
                  console.error('Error deleting bugs:', err);
                  return db.run('ROLLBACK', () => {
                    res.status(500).json({ errors: [{ msg: 'Error deleting project' }] });
                  });
                }
                
                // Finally, delete the project
                deleteProject();
              });
            }
          );
        } else {
          // No bugs to delete, just delete the project
          deleteProject();
        }
      });
      
      function deleteProject() {
        db.run('DELETE FROM projects WHERE id = ?', [id], function(err) {
          if (err) {
            console.error('Error deleting project:', err);
            return db.run('ROLLBACK', () => {
              res.status(500).json({ errors: [{ msg: 'Error deleting project' }] });
            });
          }
          
          if (this.changes === 0) {
            return db.run('ROLLBACK', () => {
              res.status(404).json({ errors: [{ msg: 'Project not found' }] });
            });
          }
          
          // Commit the transaction
          db.run('COMMIT', (err) => {
            if (err) {
              console.error('Error committing transaction:', err);
              return res.status(500).json({ errors: [{ msg: 'Error deleting project' }] });
            }
            
            res.json({ msg: 'Project deleted successfully' });
          });
        });
      }
    });
  });
};

// @desc    Get all members of a project
// @route   GET /api/projects/:id/members
// @access  Private (Project members)
exports.getProjectMembers = (req, res) => {
  const { id } = req.params;
  
  // Check if user is a member of the project
  db.get(
    'SELECT * FROM project_members WHERE project_id = ? AND user_id = ?',
    [id, req.user.id],
    (err, membership) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      if (!membership) {
        return res.status(403).json({ 
          errors: [{ msg: 'Not authorized to access this project' }] 
        });
      }
      
      // Get all project members with user details
      const sql = `
        SELECT u.id, u.username, u.email, u.role as user_role, pm.role as project_role, pm.added_at
        FROM users u
        JOIN project_members pm ON u.id = pm.user_id
        WHERE pm.project_id = ?
        ORDER BY pm.role, u.username
      `;
      
      db.all(sql, [id], (err, members) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ errors: [{ msg: 'Server error' }] });
        }
        
        res.json(members);
      });
    }
  );
};

// @desc    Add a member to a project
// @route   POST /api/projects/:id/members
// @access  Private (Project admin)
exports.addProjectMember = (req, res) => {
  const { id: projectId } = req.params;
  const { userId, role } = req.body;
  
  // Check if user is already a member of the project
  db.get(
    'SELECT * FROM project_members WHERE project_id = ? AND user_id = ?',
    [projectId, userId],
    (err, existingMember) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      if (existingMember) {
        return res.status(400).json({ 
          errors: [{ msg: 'User is already a member of this project' }] 
        });
      }
      
      // Add the user to the project
      db.run(
        'INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
        [projectId, userId, role],
        function(err) {
          if (err) {
            console.error('Error adding project member:', err);
            return res.status(500).json({ errors: [{ msg: 'Error adding project member' }] });
          }
          
          // Get the added member with user details
          db.get(
            `SELECT u.id, u.username, u.email, u.role as user_role, pm.role as project_role, pm.added_at
             FROM users u
             JOIN project_members pm ON u.id = pm.user_id
             WHERE pm.project_id = ? AND pm.user_id = ?`,
            [projectId, userId],
            (err, member) => {
              if (err) {
                console.error('Error fetching added member:', err);
                return res.status(500).json({ errors: [{ msg: 'Error fetching added member' }] });
              }
              
              res.status(201).json(member);
            }
          );
        }
      );
    }
  );
};

// @desc    Update a project member's role
// @route   PUT /api/projects/:projectId/members/:userId
// @access  Private (Project admin)
exports.updateProjectMember = (req, res) => {
  const { projectId, userId } = req.params;
  const { role } = req.body;
  
  // Check if the target user is the last admin
  db.get(
    `SELECT COUNT(*) as adminCount 
     FROM project_members 
     WHERE project_id = ? AND role = 'admin'`,
    [projectId],
    (err, result) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      // If this is the last admin and we're changing their role, prevent it
      if (result.adminCount <= 1) {
        db.get(
          'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
          [projectId, userId],
          (err, member) => {
            if (err) {
              console.error('Database error:', err);
              return res.status(500).json({ errors: [{ msg: 'Server error' }] });
            }
            
            if (member && member.role === 'admin' && role !== 'admin') {
              return res.status(400).json({ 
                errors: [{ msg: 'Cannot remove the last admin from a project' }] 
              });
            }
            
            // Update the member's role
            updateRole();
          }
        );
      } else {
        // Not the last admin, safe to update
        updateRole();
      }
    }
  );
  
  function updateRole() {
    db.run(
      'UPDATE project_members SET role = ? WHERE project_id = ? AND user_id = ?',
      [role, projectId, userId],
      function(err) {
        if (err) {
          console.error('Error updating project member:', err);
          return res.status(500).json({ errors: [{ msg: 'Error updating project member' }] });
        }
        
        if (this.changes === 0) {
          return res.status(404).json({ errors: [{ msg: 'Project member not found' }] });
        }
        
        // Get the updated member with user details
        db.get(
          `SELECT u.id, u.username, u.email, u.role as user_role, pm.role as project_role, pm.added_at
           FROM users u
           JOIN project_members pm ON u.id = pm.user_id
           WHERE pm.project_id = ? AND pm.user_id = ?`,
          [projectId, userId],
          (err, member) => {
            if (err) {
              console.error('Error fetching updated member:', err);
              return res.status(500).json({ errors: [{ msg: 'Error fetching updated member' }] });
            }
            
            res.json(member);
          }
        );
      }
    );
  }
};

// @desc    Remove a member from a project
// @route   DELETE /api/projects/:projectId/members/:userId
// @access  Private (Project admin)
exports.removeProjectMember = (req, res) => {
  const { projectId, userId } = req.params;
  
  // Check if the target user is the last admin
  db.get(
    `SELECT COUNT(*) as adminCount 
     FROM project_members 
     WHERE project_id = ? AND role = 'admin'`,
    [projectId],
    (err, result) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      // If this is the last admin, prevent removal
      if (result.adminCount <= 1) {
        db.get(
          'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
          [projectId, userId],
          (err, member) => {
            if (err) {
              console.error('Database error:', err);
              return res.status(500).json({ errors: [{ msg: 'Server error' }] });
            }
            
            if (member && member.role === 'admin') {
              return res.status(400).json({ 
                errors: [{ msg: 'Cannot remove the last admin from a project' }] 
              });
            }
            
            // Remove the member
            removeMember();
          }
        );
      } else {
        // Not the last admin, safe to remove
        removeMember();
      }
    }
  );
  
  function removeMember() {
    // Start a transaction
    db.serialize(() => {
      db.run('BEGIN TRANSACTION');
      
      // First, unassign any bugs assigned to this user
      db.run(
        'UPDATE bugs SET assigned_to = NULL WHERE project_id = ? AND assigned_to = ?',
        [projectId, userId],
        function(err) {
          if (err) {
            console.error('Error unassigning bugs:', err);
            return db.run('ROLLBACK', () => {
              res.status(500).json({ errors: [{ msg: 'Error removing project member' }] });
            });
          }
          
          // Then remove the member
          db.run(
            'DELETE FROM project_members WHERE project_id = ? AND user_id = ?',
            [projectId, userId],
            function(err) {
              if (err) {
                console.error('Error removing project member:', err);
                return db.run('ROLLBACK', () => {
                  res.status(500).json({ errors: [{ msg: 'Error removing project member' }] });
                });
              }
              
              if (this.changes === 0) {
                return db.run('ROLLBACK', () => {
                  res.status(404).json({ errors: [{ msg: 'Project member not found' }] });
                });
              }
              
              // Commit the transaction
              db.run('COMMIT', (err) => {
                if (err) {
                  console.error('Error committing transaction:', err);
                  return res.status(500).json({ errors: [{ msg: 'Error removing project member' }] });
                }
                
                res.json({ msg: 'Member removed from project successfully' });
              });
            }
          );
        }
      );
    });
  }
};
