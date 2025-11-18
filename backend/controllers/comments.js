const db = require('../config/db');

// @desc    Get all comments for a bug
// @route   GET /api/comments/bug/:bugId
// @access  Private (Project members)
exports.getCommentsByBug = (req, res) => {
  const { bugId } = req.params;
  const userId = req.user.id;
  
  // First, get the bug to check project membership
  db.get(
    `SELECT b.*, pm.user_id as member_id
     FROM bugs b
     LEFT JOIN project_members pm ON b.project_id = pm.project_id AND pm.user_id = ?
     WHERE b.id = ?`,
    [userId, bugId],
    (err, bug) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      if (!bug) {
        return res.status(404).json({ errors: [{ msg: 'Bug not found' }] });
      }
      
      if (!bug.member_id && bug.created_by !== userId) {
        return res.status(403).json({ 
          errors: [{ msg: 'Not authorized to view comments for this bug' }] 
        });
      }
      
      // Get all comments for the bug
      const sql = `
        SELECT c.*, u.username, u.role
        FROM comments c
        JOIN users u ON c.user_id = u.id
        WHERE c.bug_id = ?
        ORDER BY c.created_at ASC
      `;
      
      db.all(sql, [bugId], (err, comments) => {
        if (err) {
          console.error('Database error:', err);
          return res.status(500).json({ errors: [{ msg: 'Server error' }] });
        }
        
        res.json(comments);
      });
    }
  );
};

// @desc    Add a comment to a bug
// @route   POST /api/comments
// @access  Private (Project members)
exports.createComment = (req, res) => {
  const { content, bugId } = req.body;
  const userId = req.user.id;
  
  // First, get the bug to check project membership
  db.get(
    `SELECT b.*, pm.user_id as member_id
     FROM bugs b
     LEFT JOIN project_members pm ON b.project_id = pm.project_id AND pm.user_id = ?
     WHERE b.id = ?`,
    [userId, bugId],
    (err, bug) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      if (!bug) {
        return res.status(404).json({ errors: [{ msg: 'Bug not found' }] });
      }
      
      if (!bug.member_id && bug.created_by !== userId) {
        return res.status(403).json({ 
          errors: [{ msg: 'Not authorized to comment on this bug' }] 
        });
      }
      
      const newComment = {
        content,
        bug_id: bugId,
        user_id: userId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      // Insert the comment
      const sql = `
        INSERT INTO comments (content, bug_id, user_id, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `;
      
      db.run(
        sql,
        [newComment.content, newComment.bug_id, newComment.user_id, newComment.created_at, newComment.updated_at],
        function(err) {
          if (err) {
            console.error('Error creating comment:', err);
            return res.status(500).json({ errors: [{ msg: 'Error creating comment' }] });
          }
          
          const commentId = this.lastID;
          
          // Get the created comment with user details
          db.get(
            `SELECT c.*, u.username, u.role
             FROM comments c
             JOIN users u ON c.user_id = u.id
             WHERE c.id = ?`,
            [commentId],
            (err, comment) => {
              if (err) {
                console.error('Error fetching created comment:', err);
                return res.status(500).json({ errors: [{ msg: 'Error fetching created comment' }] });
              }
              
              res.status(201).json(comment);
            }
          );
        }
      );
    }
  );
};

// @desc    Update a comment
// @route   PUT /api/comments/:id
// @access  Private (Comment author or project admin)
exports.updateComment = (req, res) => {
  const { id } = req.params;
  const { content } = req.body;
  const userId = req.user.id;
  
  // First, get the comment to check permissions
  db.get(
    `SELECT c.*, b.project_id, pm.role as user_role
     FROM comments c
     JOIN bugs b ON c.bug_id = b.id
     LEFT JOIN project_members pm ON b.project_id = pm.project_id AND pm.user_id = ?
     WHERE c.id = ?`,
    [userId, id],
    (err, comment) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      if (!comment) {
        return res.status(404).json({ errors: [{ msg: 'Comment not found' }] });
      }
      
      // Check if user is the comment author or a project admin
      const isAuthor = comment.user_id === userId;
      const isAdmin = comment.user_role === 'admin';
      
      if (!isAuthor && !isAdmin) {
        return res.status(403).json({ 
          errors: [{ msg: 'Not authorized to update this comment' }] 
        });
      }
      
      // Update the comment
      const updatedAt = new Date().toISOString();
      
      db.run(
        'UPDATE comments SET content = ?, updated_at = ? WHERE id = ?',
        [content, updatedAt, id],
        function(err) {
          if (err) {
            console.error('Error updating comment:', err);
            return res.status(500).json({ errors: [{ msg: 'Error updating comment' }] });
          }
          
          if (this.changes === 0) {
            return res.status(404).json({ errors: [{ msg: 'Comment not found' }] });
          }
          
          // Get the updated comment with user details
          db.get(
            `SELECT c.*, u.username, u.role
             FROM comments c
             JOIN users u ON c.user_id = u.id
             WHERE c.id = ?`,
            [id],
            (err, updatedComment) => {
              if (err) {
                console.error('Error fetching updated comment:', err);
                return res.status(500).json({ errors: [{ msg: 'Error fetching updated comment' }] });
              }
              
              res.json(updatedComment);
            }
          );
        }
      );
    }
  );
};

// @desc    Delete a comment
// @route   DELETE /api/comments/:id
// @access  Private (Comment author or project admin)
exports.deleteComment = (req, res) => {
  const { id } = req.params;
  const userId = req.user.id;
  
  // First, get the comment to check permissions
  db.get(
    `SELECT c.*, b.project_id, pm.role as user_role
     FROM comments c
     JOIN bugs b ON c.bug_id = b.id
     LEFT JOIN project_members pm ON b.project_id = pm.project_id AND pm.user_id = ?
     WHERE c.id = ?`,
    [userId, id],
    (err, comment) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({ errors: [{ msg: 'Server error' }] });
      }
      
      if (!comment) {
        return res.status(404).json({ errors: [{ msg: 'Comment not found' }] });
      }
      
      // Check if user is the comment author or a project admin
      const isAuthor = comment.user_id === userId;
      const isAdmin = comment.user_role === 'admin';
      
      if (!isAuthor && !isAdmin) {
        return res.status(403).json({ 
          errors: [{ msg: 'Not authorized to delete this comment' }] 
        });
      }
      
      // Delete the comment
      db.run('DELETE FROM comments WHERE id = ?', [id], function(err) {
        if (err) {
          console.error('Error deleting comment:', err);
          return res.status(500).json({ errors: [{ msg: 'Error deleting comment' }] });
        }
        
        if (this.changes === 0) {
          return res.status(404).json({ errors: [{ msg: 'Comment not found' }] });
        }
        
        res.json({ msg: 'Comment deleted successfully' });
      });
    }
  );
};
