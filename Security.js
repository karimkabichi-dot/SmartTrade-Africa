const crypto = require('crypto-js');
const { getDb } = require('../database/db');

class SecurityMiddleware {
  // TPM Simulation - Generate secure quote
  static generateTPMQuote(sessionData) {
    const quote = crypto.HmacSHA256(
      JSON.stringify(sessionData) + Date.now(),
      process.env.ENCRYPTION_KEY
    ).toString();
    return {
      quote,
      timestamp: Date.now(),
      pcr_values: this.simulatePCRValues(),
      attestation_key: crypto.SHA256(quote).toString()
    };
  }

  static simulatePCRValues() {
    return {
      pcr0: crypto.SHA256('secure_boot_verified').toString(),
      pcr1: crypto.SHA256('platform_firmware').toString(),
      pcr2: crypto.SHA256('secure_kernel').toString(),
      pcr7: crypto.SHA256('secure_app').toString()
    };
  }

  // Session validation with TPM binding
  static async validateSession(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1] || req.cookies?.session_token;
    
    if (token) {
      const db = getDb();
      const session = await db.get(
        'SELECT * FROM sessions WHERE session_token = ? AND is_valid = 1 AND expires_at > datetime("now")',
        [token]
      );
      
      if (session) {
        req.user = { id: session.user_id };
        req.tpmQuote = session.tpm_quote;
      }
    }
    next();
  }

  // Input sanitization for XSS prevention
  static sanitizeInput(input) {
    if (typeof input !== 'string') return input;
    return input
      .replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
      })
      .replace(/['"]/g, '');
  }

  // CSRF Protection
  static generateCSRFToken() {
    return crypto.lib.WordArray.random(32).toString();
  }

  // Encrypt sensitive data
  static encryptData(data) {
    return crypto.AES.encrypt(
      JSON.stringify(data),
      process.env.ENCRYPTION_KEY
    ).toString();
  }

  // Decrypt sensitive data
  static decryptData(encryptedData) {
    const bytes = crypto.AES.decrypt(encryptedData, process.env.ENCRYPTION_KEY);
    return JSON.parse(bytes.toString(crypto.enc.Utf8));
  }
}

module.exports = { securityMiddleware: SecurityMiddleware };
