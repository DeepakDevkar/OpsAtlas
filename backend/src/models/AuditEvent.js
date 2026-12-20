import mongoose from 'mongoose';

const auditEventSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, immutable: true },
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    action: {
      type: String,
      enum: [
        'HANDOVER_CREATED',
        'HANDOVER_UPDATED',
        'HANDOVER_PUBLISHED',
        'HANDOVER_ITEM_CREATED',
        'HANDOVER_ITEM_UPDATED',
        'HANDOVER_ACKNOWLEDGED',
        'HANDOVER_CLOSED',
      ],
      required: true,
      immutable: true,
    },
    resourceType: { type: String, enum: ['handover', 'handoverItem'], required: true, immutable: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {}, immutable: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditEventSchema.index({ teamId: 1, createdAt: -1 });
auditEventSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });

export const AuditEvent = mongoose.model('AuditEvent', auditEventSchema);
