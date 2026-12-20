import mongoose from 'mongoose';

const knowledgeItemSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 2000 },
    kind: {
      type: String,
      enum: ['runbook', 'guide', 'decision', 'troubleshooting', 'sop'],
      required: true,
    },
    bodyMarkdown: { type: String, required: true, maxlength: 100000 },
    tags: { type: [String], default: [] },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    currentRevision: { type: Number, required: true, default: 1 },
    handoverRefsVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true, optimisticConcurrency: true },
);

knowledgeItemSchema.index({ teamId: 1, status: 1, updatedAt: -1 });
knowledgeItemSchema.index({ teamId: 1, serviceId: 1, kind: 1 });
knowledgeItemSchema.index({ title: 'text', description: 'text', bodyMarkdown: 'text', tags: 'text' });

export const KnowledgeItem = mongoose.model('KnowledgeItem', knowledgeItemSchema);
