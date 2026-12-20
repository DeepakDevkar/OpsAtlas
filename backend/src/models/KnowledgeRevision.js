import mongoose from 'mongoose';

const knowledgeRevisionSchema = new mongoose.Schema(
  {
    knowledgeItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KnowledgeItem',
      required: true,
      immutable: true,
    },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, immutable: true },
    version: { type: Number, required: true, immutable: true },
    title: { type: String, required: true, immutable: true },
    description: { type: String, default: '', immutable: true },
    kind: { type: String, required: true, immutable: true },
    bodyMarkdown: { type: String, required: true, immutable: true },
    tags: { type: [String], default: [], immutable: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null, immutable: true },
    status: { type: String, enum: ['draft', 'published'], required: true, immutable: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    changeNote: { type: String, default: '', maxlength: 500, immutable: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

knowledgeRevisionSchema.index({ knowledgeItemId: 1, version: 1 }, { unique: true });
knowledgeRevisionSchema.index({ teamId: 1, knowledgeItemId: 1, createdAt: -1 });

export const KnowledgeRevision = mongoose.model('KnowledgeRevision', knowledgeRevisionSchema);
