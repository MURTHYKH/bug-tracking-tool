const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Database file will be created in the project root
const dbPath = path.join(__dirname, '..', 'database.sqlite');

// Create and configure the database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to SQLite database:', err.message);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Enable foreign key constraints
db.get("PRAGMA foreign_keys = ON");

// Handle database errors
db.on('error', (err) => {
  console.error('Database error:', err.message);
});

// Close the database connection when the Node process ends
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err.message);
    } else {
      console.log('Database connection closed');
    }
    process.exit(0);
  });
});

module.exports = db;
