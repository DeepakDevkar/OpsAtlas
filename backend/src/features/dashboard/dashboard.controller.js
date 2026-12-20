import { KnowledgeItem } from '../../models/KnowledgeItem.js';
import { Service } from '../../models/Service.js';

export async function getDashboard(request, response, next) {
  try {
    const teamId = request.params.teamId;
    const canSeeDrafts = request.teamMembership.role !== 'VIEWER';
    const [serviceCount, publishedRunbookCount, draftDocumentCount, recentKnowledge] =
      await Promise.all([
        Service.countDocuments({ teamId }),
        KnowledgeItem.countDocuments({ teamId, kind: 'runbook', status: 'published' }),
        canSeeDrafts ? KnowledgeItem.countDocuments({ teamId, status: 'draft' }) : 0,
        KnowledgeItem.find({
          teamId,
          ...(canSeeDrafts ? {} : { status: 'published' }),
        })
          .sort({ updatedAt: -1, _id: -1 })
          .limit(5)
          .select('title kind status updatedAt'),
      ]);

    response.json({
      totals: {
        services: serviceCount,
        publishedRunbooks: publishedRunbookCount,
        draftDocuments: draftDocumentCount,
      },
      recentKnowledge,
    });
  } catch (error) {
    next(error);
  }
}
