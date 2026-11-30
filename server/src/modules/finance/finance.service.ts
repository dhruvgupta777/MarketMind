import { getGoogleFinanceSnapshot } from '../market/googleFinance.service.js';
import { resolveStockMeta } from '../stocks/stockCatalog.js';

export async function getCompanyFinancials(rawSymbol: string) {
  const symbol = rawSymbol.trim().toUpperCase();
  const meta = resolveStockMeta(symbol);
  const gf = await getGoogleFinanceSnapshot(`${symbol}:NSE`);

  const latestQ = gf.financials.quarterly[0] ?? null;
  const latestA = gf.financials.annually[0] ?? null;
  const baseRow = latestQ ?? latestA;

  const revenueVal = baseRow?.revenue?.value ?? null;
  const opExpVal = baseRow?.operatingExpense?.value ?? null;
  const netIncVal = baseRow?.netIncome?.value ?? null;
  const operatingProfit =
    revenueVal !== null && opExpVal !== null ? revenueVal - opExpVal : null;
  const operatingMarginPct =
    operatingProfit !== null && revenueVal !== null && revenueVal > 0
      ? Number(((operatingProfit / revenueVal) * 100).toFixed(2))
      : null;

  return {
    symbol,
    companyName: gf.title !== `${symbol}:NSE` ? gf.title : meta.companyName,
    currency: baseRow?.currency ?? gf.currency ?? 'INR',
    summaryRatios: {
      latestPeriod: baseRow?.periodLabel ?? null,
      revenue: revenueVal,
      revenueGrowthYoYPct: baseRow?.revenue?.changePct ?? null,
      operatingProfit,
      operatingMarginPct,
      netProfit: netIncVal,
      netProfitGrowthYoYPct: baseRow?.netIncome?.changePct ?? null,
      netProfitMarginPct: baseRow?.netProfitMargin?.value ?? null,
      eps: baseRow?.eps?.value ?? null,
      freeCashFlow: baseRow?.freeCashFlow?.value ?? null,
      peRatio: null as number | null,
      pbRatio: null as number | null,
      roePct: null as number | null,
      rocePct: null as number | null,
      debtToEquity: null as number | null,
      unavailableRatioNote:
        'Valuation/balance-sheet ratios (P/E, P/B, ROE, ROCE, Debt-to-Equity) are omitted unless verified exchange filings supply share count and debt breakdowns.',
    },
    quarterly: gf.financials.quarterly,
    annually: gf.financials.annually,
    meta: {
      sourceUrl: gf.sourceUrl,
      retrievedAt: gf.retrievedAt,
      cached: gf.cached,
    },
  };
}
