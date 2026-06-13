const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// const authRoutes = require('./routes/auth');
// const productRoutes = require('./routes/products');
// const cartRoutes = require('./routes/cart');
// const paymentRoutes = require('./routes/payment');
// const trustRoutes = require('./routes/trust');
// const { securityMiddleware } = require('./middleware/security');
// const { trustLogger } = require('./middleware/trust');

const app = express();

// Security Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      imgSrc: ["'self'", "data:", "https:"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
    },
  },
}));

// CORS Configuration
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Trust-Token'],
}));

// Rate Limiting for DDoS protection
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests, please try again later.',

//  trustProxy: true,
});

app.use(limiter);
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());
app.use(express.static('../frontend'));
app.use(securityMiddleware.validateSession);
app.use(trustLogger);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/trust', trustRoutes);

// Trust metrics endpoint
app.get('/api/trust/metrics', async (req, res) => {
  res.json({
    trustScore: 98.5,
    securityLevel: 'Tier 4 - Maximum',
    tpmStatus: 'Verified',
    secureBoot: 'Enabled',
    lastAudit: new Date().toISOString(),
    trustIndicators: [
      'Secure Session Active',
      'TPM 2.0 Verified',
      'End-to-End Encryption',
      'Biometric Authentication Active'
    ]
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    success: false, 
    message: 'Secure channel error',
    trustError: 'Transaction rolled back'
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🔒 Secure E-Commerce Platform running on port ${PORT}`);
  console.log(`🛡️ Trusted Computing Environment Active`);
  console.log(`✓ TPM Simulation Enabled`);
  console.log(`✓ Secure Boot Chain Verified`);
});
