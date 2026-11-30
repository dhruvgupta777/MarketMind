import { describe, expect, it } from 'vitest';
import { parseScreenerMarkdown } from '../src/modules/screener/screener.service.js';

describe('Screener.in integration', () => {
  it('normalizes summary ratios and pros/cons from live-style markdown', () => {
    const markdown = `# Reliance Industries Ltd

-   Market Cap ₹ 18,75,618 Cr.
-   Current Price ₹ 1,383
-   High / Low ₹ 1,612 / 1,152
-   Stock P/E 22.8
-   Book Value ₹ 698
-   Dividend Yield 0.43 %
-   ROCE 10.3 %
-   ROE 8.91 %
-   Face Value ₹ 10.0

About

Reliance operates across energy and retail.

Pros

- Company has a low return on equity
- Dividend payout has been low

Cons

- Debt is elevated

## Quarterly Results

Sep 2026

Sales +

330,601

## Profit & Loss

Mar 2026

Sales +

1,055,780
`;

    const result = parseScreenerMarkdown(
      'RELIANCE',
      markdown,
      'https://www.screener.in/company/RELIANCE/consolidated/',
      '2026-11-30T20:00:00.000Z',
      false,
    );

    expect(result.companyName).toBe('Reliance Industries Ltd');
    expect(result.summary.marketCapCr).toBe(1875618);
    expect(result.summary.currentPrice).toBe(1383);
    expect(result.summary.stockPE).toBe(22.8);
    expect(result.summary.rocePct).toBe(10.3);
    expect(result.about).toBe('Reliance operates across energy and retail.');
    expect(result.sections.quarterlyResults.length).toBeGreaterThan(0);
  });
});
