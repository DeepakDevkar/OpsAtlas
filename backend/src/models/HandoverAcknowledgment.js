import mongoose from 'mongoose';

const handoverAcknowledgmentSchema = new mongoose.Schema(
  {
    handoverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Handover', required: true },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    acknowledgedAt: { type: Date, required: true, default: Date.now },
    note: { type: String, default: '', maxlength: 1000 },
  },
  { timestamps: true },
);

handoverAcknowledgmentSchema.index({ handoverId: 1, userId: 1 }, { unique: true });
handoverAcknowledgmentSchema.index({ teamId: 1, acknowledgedAt: -1 });

export const HandoverAcknowledgment = mongoose.model(
  'HandoverAcknowledgment',
  handoverAcknowledgmentSchema,
);
