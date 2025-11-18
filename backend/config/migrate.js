const db = require('./db');
const fs = require('fs');
const path = require('path');

// Read and execute SQL file
const executeSqlFile = (filePath) => {
  return new Promise((resolve, reject) => {
    const sql = fs.readFileSync(filePath, 'utf8');
    db.exec(sql, (err) => {
      if (err) {
        console.error(`Error executing SQL file ${filePath}:`, err);
        reject(err);
      } else {
        console.log(`Executed SQL file: ${filePath}`);
        resolve();
      }
    });
  });
};

// Main migration function
const migrate = async () => {
  try {
    // Create tables
    await executeSqlFile(path.join(__dirname, 'schema.sql'));
    console.log('Database migration completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
  } finally {
    // Close the database connection
    db.close();
  }
};

migrate();
