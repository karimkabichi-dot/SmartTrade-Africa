const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');
const bcrypt = require('bcryptjs');
const path = require('path');

let db;

async function initializeDatabase() {
  db = await open({
    filename: path.join(__dirname, 'ecommerce.db'),
    driver: sqlite3.Database
  });

  // Users Table with TPM binding
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      tpm_handle TEXT,
      fingerprint_hash TEXT,
      device_id TEXT,
      trust_score INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login DATETIME,
      failed_attempts INTEGER DEFAULT 0,
      account_locked BOOLEAN DEFAULT 0,
      totp_secret TEXT
    )
  `);

  // Products Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      price DECIMAL(10,2) NOT NULL,
      stock INTEGER DEFAULT 0,
      category TEXT,
      image_url TEXT,
      trust_badge BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Sessions Table with TPM binding
  await db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_token TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      tpm_quote TEXT,
      device_fingerprint TEXT,
      ip_address TEXT,
      user_agent TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      is_valid BOOLEAN DEFAULT 1,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Transactions Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      amount DECIMAL(10,2) NOT NULL,
      payment_method TEXT,
      payment_status TEXT DEFAULT 'pending',
      tpm_attestation TEXT,
      trust_signature TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Trust Logs Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS trust_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      event_type TEXT,
      trust_score_before INTEGER,
      trust_score_after INTEGER,
      event_details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Cart Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS cart (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER DEFAULT 1,
      added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);

  // Insert sample products
  await insertSampleProducts();

  return db;
}

async function insertSampleProducts() {
  const count = await db.get('SELECT COUNT(*) as count FROM products');
  if (count.count === 0) {
    const products = [
      ['Smartphone X1', 'Latest 5G smartphone with AI camera', 599.99, 50, 'Electronics', 'https://via.placeholder.com/300'],
      ['Laptop Pro', 'High-performance laptop for professionals', 1299.99, 30, 'Electronics', 'https://via.placeholder.com/300'],
      ['Wireless Headphones', 'Noise-cancelling Bluetooth headphones', 199.99, 100, 'Accessories', 'https://via.placeholder.com/300'],
      ['Smart Watch', 'Fitness tracker with heart rate monitor', 299.99, 75, 'Wearables', 'https://via.placeholder.com/300'],
      ['Tablet Ultra', '10-inch tablet with retina display', 449.99, 40, 'Electronics', 'https://via.placeholder.com/300'],
      ['Bluetooth Speaker', 'Portable waterproof speaker', 89.99, 150, 'Accessories', 'https://via.placeholder.com/300']
    ];
    
    for (const product of products) {
      await db.run(
        'INSERT INTO products (name, description, price, stock, category, image_url) VALUES (?, ?, ?, ?, ?, ?)',
        product
      );
    }
  }
}

module.exports = { initializeDatabase, getDb: () => db };
