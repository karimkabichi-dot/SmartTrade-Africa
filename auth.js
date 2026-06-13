const jwt = require('jsonwebtoken');
const { getDb } = require('../database/db');

const authenticateToken = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: 'Authentication required',
      trustError: 'Unauthorized access attempt detected'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const db = getDb();
    
    const user = await db.get(
      'SELECT id, username, email, trust_score, account_locked FROM users WHERE id = ?',
      [decoded.userId]
    );
    
    if (!user || user.account_locked) {
      return res.status(403).json({ 
        success: false, 
        message: 'Access denied - Account security compromised' 
      });
    }
    
    req.user = user;
    next();
  } catch (err) {
    return res.status(403).json({ 
      success: false, 
      message: 'Invalid or expired token',
      trustError: 'Token validation failed'
    });
  }
};

const requireFingerprint = async (req, res, next) => {
  const fingerprintValid = req.headers['x-fingerprint-verified'];
  
  if (!fingerprintValid || fingerprintValid !== 'true') {
    return res.status(401).json({
      success: false,
      message: 'Biometric authentication required for this action'
    });
  }
  
  next();
};

module.exports = { authenticateToken, requireFingerprint };
