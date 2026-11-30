import { Router } from 'express';
import { getCompanyFinancials } from '../modules/finance/finance.service.js';
import { ValidationError } from '../utils/errors.js';

export const financeRouter = Router();

financeRouter.get('/', async (req, res, next) => {
  try {
    const symbol = typeof req.query.symbol === 'string' ? req.query.symbol.trim() : '';
    if (!symbol) {
      throw new ValidationError('Query parameter "symbol" is required (e.g., ?symbol=RELIANCE)');
    }
    const data = await getCompanyFinancials(symbol);
    res.status(200).json({ ok: true, data });
  } catch (error) {
    next(error);
  }
});

financeRouter.get('/:symbol', async (req, res, next) => {
  try {
    const symbol = req.params.symbol?.trim();
    if (!symbol) {
      throw new ValidationError('Stock symbol is required');
    }
    const data = await getCompanyFinancials(symbol);
    res.status(200).json({ ok: true, data });
  } catch (error) {
    next(error);
  }
});
