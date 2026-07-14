const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { sendOTPEmail } = require('../utils/email');

const router = express.Router();

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }
  next();
};

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').isIn(['investor', 'entrepreneur']).withMessage('Role must be investor or entrepreneur'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, email, password, role } = req.body;

      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }

      const user = await User.create({ name, email, password, role });
      const token = signToken(user._id);

      res.status(201).json({
        success: true,
        token,
        user: { id: user._id, name: user.name, email: user.email, role: user.role },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  [body('email').isEmail(), body('password').notEmpty()],
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email }).select('+password +loginAttempts +lockUntil');

      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }

      if (user.isLocked()) {
        return res.status(423).json({
          success: false,
          message: 'Account locked due to too many failed attempts. Try again later.',
        });
      }

      const isMatch = await user.comparePassword(password);

      if (!isMatch) {
        user.loginAttempts += 1;
        if (user.loginAttempts >= 5) {
          user.lockUntil = Date.now() + 15 * 60 * 1000;
        }
        await user.save();
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }

      user.loginAttempts = 0;
      user.lockUntil = undefined;
      await user.save();

      const token = signToken(user._id);
      res.json({
        success: true,
        token,
        user: { id: user._id, name: user.name, email: user.email, role: user.role },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/send-otp', protect, async (req, res, next) => {
  try {
    const otp = crypto.randomInt(100000, 999999).toString();
    req.user.otp = otp;
    req.user.otpExpires = Date.now() + 10 * 60 * 1000;
    await req.user.save();

    await sendOTPEmail(req.user.email, otp);
    res.json({ success: true, message: 'OTP sent to registered email' });
  } catch (err) {
    next(err);
  }
});

router.post('/verify-otp', protect, [body('otp').notEmpty()], validate, async (req, res, next) => {
  try {
    const user = await require('../models/User').findById(req.user._id).select('+otp +otpExpires');
    if (!user.otp || user.otp !== req.body.otp || user.otpExpires < Date.now()) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }
    user.otp = undefined;
    user.otpExpires = undefined;
    user.isVerified = true;
    await user.save();
    res.json({ success: true, message: 'OTP verified successfully' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', protect, async (req, res) => {
  res.json({ success: true, user: req.user });
});

router.put('/profile', protect, async (req, res, next) => {
  try {
    const allowedFields = [
      'name',
      'bio',
      'avatar',
      'startupName',
      'startupStage',
      'fundingNeeded',
      'industry',
      'investmentRange',
      'preferredIndustries',
      'portfolioCompanies',
    ];

    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;