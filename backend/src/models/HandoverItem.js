import mongoose from 'mongoose';

const handoverItemSchema = new mongoose.Schema(
  {
    handoverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Handover', required: true, index: true },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    details: { type: String, default: '', maxlength: 3000 },
    ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' },
    status: { type: String, enum: ['OPEN', 'IN_PROGRESS', 'BLOCKED', 'DONE'], default: 'OPEN' },
    dueAt: { type: Date, required: true },
    knowledgeItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'KnowledgeItem', default: null },
  },
  { timestamps: true },
);

handoverItemSchema.index({ teamId: 1, handoverId: 1, status: 1, dueAt: 1 });

export const HandoverItem = mongoose.model('HandoverItem', handoverItemSchema);
