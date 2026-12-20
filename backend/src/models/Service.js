import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, default: '', maxlength: 2000 },
    technologies: { type: [String], default: [] },
    lifecycleStatus: {
      type: String,
      enum: ['PLANNED', 'ACTIVE', 'MAINTENANCE', 'DEPRECATED'],
      default: 'ACTIVE',
    },
    ownerUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    associationVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);

serviceSchema.index({ teamId: 1, slug: 1 }, { unique: true });
serviceSchema.index({ teamId: 1, lifecycleStatus: 1, updatedAt: -1 });

export const Service = mongoose.model('Service', serviceSchema);
