const express = require('express');
const { body, validationResult } = require('express-validator');
const Document = require('../models/Document');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });
  next();
};

router.post('/upload', protect, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

    const document = await Document.create({
      title: req.body.title || req.file.originalname,
      fileName: req.file.filename,
      fileUrl: `/uploads/${req.file.filename}`,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      uploadedBy: req.user._id,
      sharedWith: req.body.sharedWith ? JSON.parse(req.body.sharedWith) : [],
    });

    res.status(201).json({ success: true, document });
  } catch (err) {
    next(err);
  }
});

router.get('/', protect, async (req, res, next) => {
  try {
    const documents = await Document.find({
      $or: [{ uploadedBy: req.user._id }, { sharedWith: req.user._id }],
    })
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: documents.length, documents });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', protect, async (req, res, next) => {
  try {
    const document = await Document.findById(req.params.id).populate('uploadedBy', 'name email');
    if (!document) return res.status(404).json({ success: false, message: 'Document not found' });

    const isAuthorized =
      document.uploadedBy._id.toString() === req.user._id.toString() ||
      document.sharedWith.some((id) => id.toString() === req.user._id.toString());
    if (!isAuthorized) return res.status(403).json({ success: false, message: 'Not authorized to view this document' });

    res.json({ success: true, document });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/sign',
  protect,
  [body('signatureImage').notEmpty().withMessage('Signature image (base64) is required')],
  validate,
  async (req, res, next) => {
    try {
      const document = await Document.findById(req.params.id);
      if (!document) return res.status(404).json({ success: false, message: 'Document not found' });

      document.signatures.push({
        signedBy: req.user._id,
        signatureImage: req.body.signatureImage,
        signedAt: new Date(),
      });
      document.status = 'signed';
      await document.save();

      res.json({ success: true, document });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/:id/version', protect, upload.single('file'), async (req, res, next) => {
  try {
    const original = await Document.findById(req.params.id);
    if (!original) return res.status(404).json({ success: false, message: 'Document not found' });
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

    original.fileName = req.file.filename;
    original.fileUrl = `/uploads/${req.file.filename}`;
    original.fileSize = req.file.size;
    original.version += 1;
    original.status = 'draft';
    await original.save();

    res.json({ success: true, document: original });
  } catch (err) {
    next(err);
  }
});
module.exports = router;