const express = require('express');
const { body, validationResult } = require('express-validator');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

const stripe = process.env.STRIPE_SECRET_KEY
  ? require('stripe')(process.env.STRIPE_SECRET_KEY)
  : null;

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });
  next();
};

router.post('/deposit', protect, [body('amount').isFloat({ gt: 0 })], validate, async (req, res, next) => {
  try {
    const { amount } = req.body;
    let status = 'completed';
    let paymentIntentId = '';

    if (stripe) {
      const intent = await stripe.paymentIntents.create({
        amount: Math.round(amount * 100),
        currency: 'usd',
        payment_method_types: ['card'],
        confirm: false,
        metadata: { userId: req.user._id.toString(), type: 'deposit' },
      });
      paymentIntentId = intent.id;
      status = 'pending';
    }

    const transaction = await Transaction.create({
      user: req.user._id,
      type: 'deposit',
      amount,
      status,
      stripePaymentIntentId: paymentIntentId,
      description: 'Wallet deposit',
    });

    res.status(201).json({ success: true, transaction, clientSecret: stripe ? undefined : null });
  } catch (err) {
    next(err);
  }
});

router.post('/withdraw', protect, [body('amount').isFloat({ gt: 0 })], validate, async (req, res, next) => {
  try {
    const transaction = await Transaction.create({
      user: req.user._id,
      type: 'withdraw',
      amount: req.body.amount,
      status: 'completed',
      description: 'Wallet withdrawal',
    });
    res.status(201).json({ success: true, transaction });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/transfer',
  protect,
  [body('amount').isFloat({ gt: 0 }), body('recipient').isMongoId()],
  validate,
  async (req, res, next) => {
    try {
      const { amount, recipient } = req.body;

      const recipientUser = await User.findById(recipient);
      if (!recipientUser) return res.status(404).json({ success: false, message: 'Recipient not found' });

      const transaction = await Transaction.create({
        user: req.user._id,
        type: 'transfer',
        amount,
        recipient,
        status: 'completed',
        description: `Transfer to ${recipientUser.name}`,
      });

      res.status(201).json({ success: true, transaction });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/history', protect, async (req, res, next) => {
  try {
    const transactions = await Transaction.find({
      $or: [{ user: req.user._id }, { recipient: req.user._id }],
    })
      .populate('user', 'name email')
      .populate('recipient', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: transactions.length, transactions });
  } catch (err) {
    next(err);
  }
});

module.exports = router;