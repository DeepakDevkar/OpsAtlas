import mongoose from 'mongoose';

const handoverSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    fromUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    toUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    summary: { type: String, default: '', maxlength: 3000 },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    operationalNotes: { type: String, default: '', maxlength: 50000 },
    status: { type: String, enum: ['draft', 'published', 'closed'], default: 'draft' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    activityVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true, optimisticConcurrency: true },
);

handoverSchema.index({ teamId: 1, status: 1, periodStart: -1 });
handoverSchema.index({ teamId: 1, fromUserId: 1, toUserId: 1 });

export const Handover = mongoose.model('Handover', handoverSchema);
