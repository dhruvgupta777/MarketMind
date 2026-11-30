import { Router } from 'express';
import { z } from 'zod';
import {
  executeAiResearchQuery,
  getResearchReportById,
  listResearchReports,
} from '../modules/ai/research.service.js';
import { ValidationError } from '../utils/errors.js';

export const researchRouter = Router();

const researchBodySchema = z.object({
  query: z.string().trim().min(3).max(500),
});

researchRouter.post('/', async (req, res, next) => {
  try {
    const parsed = researchBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ValidationError('Please provide a research query (3–500 characters)', parsed.error.issues);
    }

    const report = await executeAiResearchQuery(parsed.data.query);
    res.status(200).json({
      ok: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
});

researchRouter.get('/reports', async (_req, res, next) => {
  try {
    const reports = await listResearchReports();
    res.status(200).json({
      ok: true,
      count: reports.length,
      items: reports,
    });
  } catch (error) {
    next(error);
  }
});

researchRouter.get('/reports/:id', async (req, res, next) => {
  try {
    const report = await getResearchReportById(req.params.id);
    if (!report) {
      res.status(404).json({
        ok: false,
        error: {
          code: 'REPORT_NOT_FOUND',
          message: `Research report "${req.params.id}" not found`,
        },
      });
      return;
    }
    res.status(200).json({
      ok: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
});
