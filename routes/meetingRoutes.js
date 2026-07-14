const express = require('express');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const Meeting = require('../models/Meeting');
const { protect } = require('../middleware/auth');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });
  next();
};

async function hasConflict(userId, startTime, endTime, excludeId = null) {
  const query = {
    $or: [{ organizer: userId }, { participant: userId }],
    status: { $in: ['pending', 'accepted'] },
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  };
  if (excludeId) query._id = { $ne: excludeId };
  const conflict = await Meeting.findOne(query);
  return conflict;
}

router.post(
  '/',
  protect,
  [
    body('title').notEmpty(),
    body('participant').isMongoId(),
    body('startTime').isISO8601(),
    body('endTime').isISO8601(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { title, description, participant, startTime, endTime } = req.body;

      if (new Date(startTime) >= new Date(endTime)) {
        return res.status(400).json({ success: false, message: 'endTime must be after startTime' });
      }

      const organizerConflict = await hasConflict(req.user._id, startTime, endTime);
      if (organizerConflict) {
        return res.status(409).json({ success: false, message: 'You already have a meeting in this time slot' });
      }

      const participantConflict = await hasConflict(participant, startTime, endTime);
      if (participantConflict) {
        return res
          .status(409)
          .json({ success: false, message: 'Participant already has a meeting in this time slot' });
      }

      const meeting = await Meeting.create({
        title,
        description,
        organizer: req.user._id,
        participant,
        startTime,
        endTime,
        roomId: crypto.randomBytes(8).toString('hex'),
      });

      res.status(201).json({ success: true, meeting });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/', protect, async (req, res, next) => {
  try {
    const meetings = await Meeting.find({
      $or: [{ organizer: req.user._id }, { participant: req.user._id }],
    })
      .populate('organizer', 'name email role')
      .populate('participant', 'name email role')
      .sort({ startTime: 1 });

    res.json({ success: true, count: meetings.length, meetings });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/:id/respond',
  protect,
  [body('status').isIn(['accepted', 'rejected'])],
  validate,
  async (req, res, next) => {
    try {
      const meeting = await Meeting.findById(req.params.id);
      if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found' });

      if (meeting.participant.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Only the invited participant can respond' });
      }

      meeting.status = req.body.status;
      await meeting.save();
      res.json({ success: true, meeting });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', protect, async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ success: false, message: 'Meeting not found' });

    const isOwner =
      meeting.organizer.toString() === req.user._id.toString() ||
      meeting.participant.toString() === req.user._id.toString();
    if (!isOwner) return res.status(403).json({ success: false, message: 'Not authorized' });

    meeting.status = 'cancelled';
    await meeting.save();
    res.json({ success: true, message: 'Meeting cancelled' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;