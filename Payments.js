const express = require('express');
const { authenticateToken, requireFingerprint } = require('../middleware/auth');
const { getDb } = require('../database/db');
const { securityMiddleware } = require('../middleware/security');
const { calculateTrustScore } = require('../middleware/trust');
const crypto = require('crypto-js');

const router = express.Router();

// Simulated Payment Gateway API (Stripe-like)
class PaymentGateway {
  static async processPayment(amount, currency, paymentMethod, trustScore) {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // Risk scoring based on trust score
    const riskLevel = trustScore > 80 ? 'low' : trustScore > 50 ? 'medium' : 'high';
    
    // Simulate fraud detection
    const isFraudulent = riskLevel === 'high' && Math.random() < 0.3;
    
    if (isFraudulent) {
      return {
        success: false,
        error: 'Transaction flagged for review',
        fraudScore: 85,
        trustRequired: true
      };
    }
    
    // Generate payment intent
    const paymentIntent = {
      id: 'pi_' + crypto.lib.WordArray.random(16).toString(),
      amount,
      currency,
      status: 'succeeded',
      payment_method: paymentMethod,
      risk_level: riskLevel,
      trust_score: trustScore,
      created: Date.now(),
      receipt_url: `https://api.smarttrade.africa/receipts/${Date.now()}`
    };
    
    return {
      success: true,
      paymentIntent,
      transactionId: paymentIntent.id
    };
  }
  
  static async refundPayment(transactionId) {
    await new Promise(resolve => setTimeout(resolve, 800));
    
    return {
      success: true,
      refundId: 're_' + crypto.lib.WordArray.random(16).toString(),
      status: 'refunded'
    };
  }
}

// Initialize payment
router.post('/initialize', authenticateToken, requireFingerprint, async (req, res) => {
  const { amount, currency = 'USD', paymentMethod = 'card' } = req.body;
  const userId = req.user.id;
  
  try {
    const db = getDb();
    
    // Get user's cart total and trust score
    const cartTotal = await db.get(`
      SELECT SUM(p.price * c.quantity) as total 
      FROM cart c
      JOIN products p ON c.product_id = p.id
      WHERE c.user_id = ?
    `, [userId]);
    
    const paymentAmount = amount || cartTotal.total;
    
    if (!paymentAmount || paymentAmount <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid payment amount' 
      });
    }
    
    const trustScore = await calculateTrustScore(userId);
    
    // Generate TPM attestation for payment
    const tpmAttestation = securityMiddleware.generateTPMQuote({
      userId,
      amount: paymentAmount,
      timestamp: Date.now(),
      trustScore
    });
    
    // Create transaction record
    const transactionId = 'txn_' + crypto.lib.WordArray.random(16).toString();
    await db.run(
      `INSERT INTO transactions (transaction_id, user_id, amount, tpm_attestation, payment_status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [transactionId, userId, paymentAmount, JSON.stringify(tpmAttestation)]
    );
    
    // Process payment through gateway
    const paymentResult = await PaymentGateway.processPayment(
      paymentAmount, 
      currency, 
      paymentMethod,
      trustScore
    );
    
    if (paymentResult.success) {
      // Update transaction status
      await db.run(
        `UPDATE transactions 
         SET payment_status = 'success', 
             trust_signature = ?,
             payment_method = ?
         WHERE transaction_id = ?`,
        [
          crypto.HmacSHA256(transactionId, process.env.ENCRYPTION_KEY).toString(),
          paymentMethod,
          transactionId
        ]
      );
      
      // Log successful payment
      await db.run(
        `INSERT INTO trust_logs (user_id, event_type, event_details)
         VALUES (?, 'payment_success', ?)`,
        [userId, JSON.stringify({ amount: paymentAmount, transactionId })]
      );
      
      // Clear user's cart after successful payment
      await db.run('DELETE FROM cart WHERE user_id = ?', [userId]);
      
      res.json({
        success: true,
        message: 'Payment processed successfully',
        transaction: {
          id: transactionId,
          amount: paymentAmount,
          status: 'success',
          trustVerified: true,
          tpmAttestation: tpmAttestation.quote,
          receipt: paymentResult.paymentIntent.receipt_url
        },
        trustIndicators: {
          transactionScore: trustScore,
          secureChannel: true,
          encryptionLevel: 'AES-256',
          tpmStatus: 'Verified'
        }
      });
    } else {
      // Update failed transaction
      await db.run(
        `UPDATE transactions SET payment_status = 'failed' WHERE transaction_id = ?`,
        [transactionId]
      );
      
      await db.run(
        `INSERT INTO trust_logs (user_id, event_type, event_details)
         VALUES (?, 'payment_failed', ?)`,
        [userId, JSON.stringify({ error: paymentResult.error, amount: paymentAmount })]
      );
      
      res.status(400).json({
        success: false,
        message: paymentResult.error || 'Payment processing failed',
        trustStatus: 'Transaction requires additional verification'
      });
    }
  } catch (error) {
    console.error('Payment error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Payment processing error. Please try again.',
      trustError: 'Secure transaction failed'
    });
  }
});

// Get payment status
router.get('/status/:transactionId', authenticateToken, async (req, res) => {
  const { transactionId } = req.params;
  const userId = req.user.id;
  
  const db = getDb();
  const transaction = await db.get(
    'SELECT * FROM transactions WHERE transaction_id = ? AND user_id = ?',
    [transactionId, userId]
  );
  
  if (!transaction) {
    return res.status(404).json({ success: false, message: 'Transaction not found' });
  }
  
  res.json({
    success: true,
    transaction: {
      id: transaction.transaction_id,
      amount: transaction.amount,
      status: transaction.payment_status,
      date: transaction.created_at,
      tpmVerified: !!transaction.tpm_attestation
    }
  });
});

// Webhook for payment gateway callbacks (simulated)
router.post('/webhook', async (req, res) => {
  const { event, transactionId, status } = req.body;
  
  // Verify webhook signature (in production, validate with gateway's signature)
  console.log(`Payment webhook received: ${event} for ${transactionId}`);
  
  res.json({ received: true });
});

module.exports = router;
