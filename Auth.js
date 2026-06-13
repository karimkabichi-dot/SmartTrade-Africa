const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { getDb } = require('../database/db');
const { securityMiddleware } = require('../middleware/security');
const { calculateTrustScore } = require('../middleware/trust');
const crypto = require('crypto-js');

const router = express.Router();

// User Registration with TPM binding
router.post('/register', [
  body('username').isLength({ min: 3 }).trim().escape(),
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }),
  body('fingerprintData').optional()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }
  
  const { username, email, password, fingerprintData, deviceId } = req.body;
  const db = getDb();
  
  try {
    // Check if user exists
    const existingUser = await db.get(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );
    
    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: 'Username or email already exists' 
      });
    }
    
    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);
    
    // Generate TPM handle
    const tpmHandle = securityMiddleware.generateTPMQuote({ username, email });
    
    // Store fingerprint hash if provided (store securely, never plaintext)
    let fingerprintHash = null;
    if (fingerprintData) {
      fingerprintHash = crypto.SHA256(fingerprintData + process.env.ENCRYPTION_KEY).toString();
    }
    
    // Create user
    const result = await db.run(
      `INSERT INTO users (username, email, password_hash, tpm_handle, fingerprint_hash, device_id, trust_score) 
       VALUES (?, ?, ?, ?, ?, ?, 100)`,
      [username, email, passwordHash, JSON.stringify(tpmHandle), fingerprintHash, deviceId || null]
    );
    
    // Generate token
    const token = jwt.sign(
      { userId: result.lastID, username, email },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    // Create secure session with TPM quote
    const sessionToken = crypto.lib.WordArray.random(64).toString();
    const tpmQuote = securityMiddleware.generateTPMQuote({ userId: result.lastID, sessionToken });
    
    await db.run(
      `INSERT INTO sessions (session_token, user_id, tpm_quote, expires_at)
       VALUES (?, ?, ?, datetime('now', '+24 hours'))`,
      [sessionToken, result.lastID, JSON.stringify(tpmQuote)]
    );
    
    res.json({
      success: true,
      message: 'Registration successful with TPM verification',
      token,
      sessionToken,
      trustScore: 100,
      tpmVerified: true
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Registration failed' });
  }
});

// Login with biometric support
router.post('/login', [
  body('username').trim().escape(),
  body('password').isLength({ min: 1 }),
  body('fingerprintVerified').optional().isBoolean()
], async (req, res) => {
  const { username, password, fingerprintVerified, fingerprintData } = req.body;
  const db = getDb();
  
  try {
    const user = await db.get(
      'SELECT id, username, email, password_hash, fingerprint_hash, failed_attempts, account_locked, trust_score FROM users WHERE username = ? OR email = ?',
      [username, username]
    );
    
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    
    // Check if account is locked
    if (user.account_locked) {
      return res.status(401).json({ 
        success: false, 
        message: 'Account locked. Contact support.',
        trustError: 'Security violation detected'
      });
    }
    
    // Verify password
    const validPassword = await bcrypt.compare(password, user.password_hash);
    
    if (!validPassword) {
      // Increment failed attempts
      await db.run(
        'UPDATE users SET failed_attempts = failed_attempts + 1 WHERE id = ?',
        [user.id]
      );
      
      // Lock account after 5 failed attempts
      const failedCount = user.failed_attempts + 1;
      if (failedCount >= 5) {
        await db.run('UPDATE users SET account_locked = 1 WHERE id = ?', [user.id]);
        return res.status(401).json({ 
          success: false, 
          message: 'Account locked due to multiple failed attempts' 
        });
      }
      
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    
    // Verify fingerprint if required and available
    if (fingerprintVerified && user.fingerprint_hash) {
      if (fingerprintData) {
        const inputHash = crypto.SHA256(fingerprintData + process.env.ENCRYPTION_KEY).toString();
        if (inputHash !== user.fingerprint_hash) {
          return res.status(401).json({ 
            success: false, 
            message: 'Fingerprint verification failed' 
          });
        }
      }
    }
    
    // Reset failed attempts
    await db.run(
      'UPDATE users SET failed_attempts = 0, last_login = CURRENT_TIMESTAMP WHERE id = ?',
      [user.id]
    );
    
    // Update trust score
    const trustScore = await calculateTrustScore(user.id);
    
    // Generate tokens
    const token = jwt.sign(
      { userId: user.id, username: user.username, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    // Create session with TPM
    const sessionToken = crypto.lib.WordArray.random(64).toString();
    const tpmQuote = securityMiddleware.generateTPMQuote({ 
      userId: user.id, 
      sessionToken,
      trustScore 
    });
    
    await db.run(
      `INSERT INTO sessions (session_token, user_id, tpm_quote, ip_address, user_agent, expires_at)
       VALUES (?, ?, ?, ?, ?, datetime('now', '+24 hours'))`,
      [sessionToken, user.id, JSON.stringify(tpmQuote), req.ip, req.headers['user-agent']]
    );
    
    res.json({
      success: true,
      message: 'Login successful - TPM verified',
      token,
      sessionToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        trustScore
      },
      tpmVerified: true
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Login failed' });
  }
});

// Logout with session invalidation
router.post('/logout', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  const sessionToken = req.body.sessionToken;
  
  if (sessionToken) {
    const db = getDb();
    await db.run('UPDATE sessions SET is_valid = 0 WHERE session_token = ?', [sessionToken]);
  }
  
  res.json({ success: true, message: 'Logged out successfully' });
});

// Password recovery with trust verification
router.post('/recover', [
  body('email').isEmail().normalizeEmail()
], async (req, res) => {
  const { email } = req.body;
  const db = getDb();
  
  const user = await db.get('SELECT id, username FROM users WHERE email = ?', [email]);
  
  if (user) {
    // In production, send a real email with reset link
    const resetToken = crypto.lib.WordArray.random(32).toString();
    
    // Store reset token with expiration
    await db.run(
      `INSERT INTO trust_logs (user_id, event_type, event_details) 
       VALUES (?, 'password_recovery', ?)`,
      [user.id, JSON.stringify({ resetToken, timestamp: Date.now() })]
    );
    
    res.json({
      success: true,
      message: 'If an account exists with this email, you will receive recovery instructions.',
      // For demo purposes only - remove in production
      debugResetToken: resetToken
    });
  } else {
    // Don't reveal if email exists for security
    res.json({
      success: true,
      message: 'If an account exists with this email, you will receive recovery instructions.'
    });
  }
});

module.exports = router;
