const mongoose = require('mongoose');

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    fileName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    fileType: { type: String, default: 'application/pdf' },
    fileSize: { type: Number },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sharedWith: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    version: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ['draft', 'pending-signature', 'signed', 'archived'],
      default: 'draft',
    },
    signatures: [
      {
        signedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        signatureImage: { type: String },
        signedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Document', documentSchema);