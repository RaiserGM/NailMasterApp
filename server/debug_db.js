// Debug script for database issues
const db = require('./db');

console.log('Testing database connection...');

try {
  // Test basic users table structure
  const usersTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get();
  console.log('Users table exists:', !!usersTable);
  
  if (usersTable) {
    // Check columns in users table
    const columns = db.prepare("PRAGMA table_info(users)").all();
    console.log('Users table columns:');
    columns.forEach(col => console.log(`  ${col.name} (${col.type})`));
    
    // Test the query that's failing
    const testQuery = `SELECT u.id,phone,email,telegram,whatsapp,max_id,role,name,salutation,is_active,notes,reminder,confirm_text,created_at,COUNT(a.id) as appointments_count FROM users u LEFT JOIN appointments a ON a.user_id=u.id GROUP BY u.id ORDER BY u.created_at DESC`;
    console.log('Testing query:', testQuery);
    
    const result = db.prepare(testQuery).all();
    console.log('Query successful, found', result.length, 'users');
  }
} catch (error) {
  console.error('Database error:', error.message);
  console.error('Stack:', error.stack);
}