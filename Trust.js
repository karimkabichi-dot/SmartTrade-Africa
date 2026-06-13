const { getDb } = require('../database/db');

const trustLogger = async (req, res, next) => {
  const start = Date.now();
  
  // Store original end to intercept response
  const originalEnd = res.end;
  const chunks = [];
  
  res.end = function(chunk) {
    chunks.push(chunk);
    originalEnd.apply(res, arguments);
  };
  
  res.on('finish', async () => {
    const responseTime = Date.now() - start;
    
    if (req.user?.id) {
      const db = getDb();
      await db.run(
        `INSERT INTO trust_logs (user_id, event_type, event_details) 
         VALUES (?, ?, ?)`,
        [
          req.user.id,
          `${req.method} ${req.path}`,
          JSON.stringify({
            statusCode: res.statusCode,
            responseTime,
            userAgent: req.headers['user-agent']
          })
        ]
      );
    }
  });
  
  next();
};

const calculateTrustScore = async (userId) => {
  const db = getDb();
  
  // Get user activity metrics
  const metrics = await db.get(`
    SELECT 
      COUNT(DISTINCT CASE WHEN payment_status = 'success' THEN t.id END) as successful_payments,
      COUNT(DISTINCT CASE WHEN event_type LIKE '%login%' THEN tl.id END) as login_attempts,
      COUNT(DISTINCT CASE WHEN event_type LIKE '%failed%' THEN tl.id END) as failed_actions,
      (JULIANDAY('now') - JULIANDAY(MAX(created_at))) as days_since_last_login
    FROM users u
    LEFT JOIN transactions t ON u.id = t.user_id
    LEFT JOIN trust_logs tl ON u.id = tl.user_id
    WHERE u.id = ?
  `, [userId]);
  
  let score = 100;
  
  // Deduct for failed attempts
  score -= (metrics.failed_actions || 0) * 2;
  
  // Deduct for long inactivity
  if (metrics.days_since_last_login > 30) {
    score -= 10;
  }
  
  // Ensure score stays within bounds
  score = Math.max(0, Math.min(100, score));
  
  // Update user's trust score
  await db.run('UPDATE users SET trust_score = ? WHERE id = ?', [score, userId]);
  
  return score;
};

module.exports = { trustLogger, calculateTrustScore };
