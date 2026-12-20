import mongoose from 'mongoose';

const teamMembershipSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: {
      type: String,
      enum: ['OWNER', 'EDITOR', 'VIEWER'],
      required: true,
    },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    handoverVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);

teamMembershipSchema.index({ teamId: 1, userId: 1 }, { unique: true });
teamMembershipSchema.index({ userId: 1, teamId: 1, status: 1 });

export const TeamMembership = mongoose.model('TeamMembership', teamMembershipSchema);
