import {
  getLatestBhavcopy,
  getNseBlockDeals,
  getNseBulkDeals,
  type NseDealRecord,
} from '../market/nse.service.js';
import { resolveStockMeta } from '../stocks/stockCatalog.js';

export interface SmartMoneyFilterOptions {
  symbol?: string;
  dealType?: 'BUY' | 'SELL' | 'ALL';
  minDeliveryPct?: number;
  minTurnoverLacs?: number;
  forceRefresh?: boolean;
}

export interface UnusualActivityObservation {
  symbol: string;
  companyName: string;
  sector: string;
  close: number;
  changePct: number;
  volume: number;
  turnoverLacs: number;
  deliveryQty: number | null;
  deliveryPct: number | null;
  patternLabel: string;
  evidence: string;
}

export async function getSmartMoneyIntelligence(options: SmartMoneyFilterOptions = {}) {
  const symbolFilter = options.symbol?.trim().toUpperCase();
  const minDelivery = options.minDeliveryPct ?? 55;
  const minTurnover = options.minTurnoverLacs ?? 250;

  const [bulkSettled, blockSettled, bhavcopySettled] = await Promise.allSettled([
    getNseBulkDeals(options.forceRefresh),
    getNseBlockDeals(options.forceRefresh),
    getLatestBhavcopy({ forceRefresh: options.forceRefresh }),
  ]);

  const filterDeals = (deals: NseDealRecord[]) =>
    deals.filter((d) => {
      if (symbolFilter && d.symbol !== symbolFilter) return false;
      if (options.dealType && options.dealType !== 'ALL' && d.dealType !== options.dealType) {
        return false;
      }
      return true;
    });

  const bulkDeals =
    bulkSettled.status === 'fulfilled' ? filterDeals(bulkSettled.value.deals) : [];
  const blockDeals =
    blockSettled.status === 'fulfilled' ? filterDeals(blockSettled.value.deals) : [];

  const bhavRecords = bhavcopySettled.status === 'fulfilled' ? bhavcopySettled.value.records : [];
  const filteredEquities = bhavRecords.filter((r) => {
    if (symbolFilter && r.symbol !== symbolFilter) return false;
    return r.turnoverLacs >= minTurnover;
  });

  const highDelivery = filteredEquities
    .filter((r) => r.deliveryPct !== null && r.deliveryPct >= minDelivery)
    .sort((a, b) => (b.deliveryPct ?? 0) - (a.deliveryPct ?? 0))
    .slice(0, 30)
    .map((r) => {
      const meta = resolveStockMeta(r.symbol);
      return {
        ...r,
        companyName: meta.companyName,
        sector: meta.sector,
      };
    });

  // Identify unusual combinations strictly from quantitative evidence
  const unusualActivity: UnusualActivityObservation[] = [];
  for (const r of filteredEquities) {
    if (r.deliveryPct === null) continue;
    const meta = resolveStockMeta(r.symbol);

    if (r.deliveryPct >= 65 && r.turnoverLacs >= 1000 && Math.abs(r.changePct) >= 1.5) {
      unusualActivity.push({
        symbol: r.symbol,
        companyName: meta.companyName,
        sector: meta.sector,
        close: r.close,
        changePct: r.changePct,
        volume: r.volume,
        turnoverLacs: r.turnoverLacs,
        deliveryQty: r.deliveryQty,
        deliveryPct: r.deliveryPct,
        patternLabel:
          r.changePct > 0
            ? 'High Delivery + Upward Price Move'
            : 'High Delivery + Downward Price Move',
        evidence: `${r.deliveryPct}% delivery on ₹${r.turnoverLacs.toLocaleString('en-IN')} Lacs turnover with ${r.changePct >= 0 ? '+' : ''}${r.changePct}% close move (${r.tradeDate}).`,
      });
    } else if (r.deliveryPct <= 20 && r.turnoverLacs >= 2500 && Math.abs(r.changePct) >= 2.5) {
      unusualActivity.push({
        symbol: r.symbol,
        companyName: meta.companyName,
        sector: meta.sector,
        close: r.close,
        changePct: r.changePct,
        volume: r.volume,
        turnoverLacs: r.turnoverLacs,
        deliveryQty: r.deliveryQty,
        deliveryPct: r.deliveryPct,
        patternLabel: 'Heavy Turnover / Low Delivery Churn',
        evidence: `Only ${r.deliveryPct}% delivery despite ₹${r.turnoverLacs.toLocaleString('en-IN')} Lacs turnover and ${r.changePct >= 0 ? '+' : ''}${r.changePct}% move — predominantly intraday activity.`,
      });
    }
  }

  unusualActivity.sort((a, b) => b.turnoverLacs - a.turnoverLacs);

  // Client summary aggregation from real bulk + block deals
  const combinedDeals = [...blockDeals, ...bulkDeals];
  const netBuyValue = combinedDeals
    .filter((d) => d.dealType === 'BUY')
    .reduce((acc, d) => acc + d.valueInr, 0);
  const netSellValue = combinedDeals
    .filter((d) => d.dealType === 'SELL')
    .reduce((acc, d) => acc + d.valueInr, 0);

  return {
    summary: {
      bulkDealsCount: bulkDeals.length,
      blockDealsCount: blockDeals.length,
      totalBuyValueInr: netBuyValue,
      totalSellValueInr: netSellValue,
      highDeliveryCount: highDelivery.length,
      tradeDate: bhavcopySettled.status === 'fulfilled' ? bhavcopySettled.value.tradeDate : null,
      methodologyNote:
        'Bulk and block deals list reported NSE client transactions without assuming every buy represents long-term institutional accumulation.',
    },
    bulkDeals,
    blockDeals,
    deliveryIntelligence: highDelivery,
    unusualActivity: unusualActivity.slice(0, 20),
    sources: {
      bulkDealsUrl: bulkSettled.status === 'fulfilled' ? bulkSettled.value.sourceUrl : null,
      blockDealsUrl: blockSettled.status === 'fulfilled' ? blockSettled.value.sourceUrl : null,
      bhavcopyUrl: bhavcopySettled.status === 'fulfilled' ? bhavcopySettled.value.sourceUrl : null,
    },
  };
}
