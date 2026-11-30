import { describe, expect, it } from 'vitest';
import {
  computeBollingerBands,
  computeEma,
  computeMacd,
  computeRsi,
  computeSma,
  computeSupportResistance,
} from '../src/modules/technical/indicators.js';
import { parseCsv, parseNumericCell } from '../src/utils/csv.js';

describe('CSV and Technical Indicator Math', () => {
  it('parses trimmed NSE Bhavcopy CSV rows and missing delivery values safely', () => {
    const sample = `SYMBOL, SERIES, DATE1, PREV_CLOSE, CLOSE_PRICE, DELIV_QTY, DELIV_PER
    RELIANCE, EQ, 30-Nov-2026, 1380.00, 1383.40, 5152126, 54.20
    TESTBE, BE, 30-Nov-2026, 100.00, 101.00, -, -`;

    const parsed = parseCsv(sample);
    expect(parsed.headers).toContain('SYMBOL');
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]?.SYMBOL).toBe('RELIANCE');
    expect(parseNumericCell(parsed.rows[0]?.DELIV_PER)).toBe(54.2);
    expect(parseNumericCell(parsed.rows[1]?.DELIV_QTY)).toBeNull();
  });

  it('computes SMA, EMA, RSI, MACD, Bollinger, and Support/Resistance levels', () => {
    const closes = Array.from({ length: 30 }, (_, i) => 100 + Math.sin(i / 3) * 5 + i * 0.4);
    const bars = closes.map((c, i) => ({
      timestamp: 1700000000000 + i * 86400000,
      dateLabel: `D${i + 1}`,
      open: c - 0.5,
      high: c + 1.2,
      low: c - 1.2,
      close: c,
      volume: 10000 + i * 200,
    }));

    const sma10 = computeSma(closes, 10);
    expect(sma10.slice(0, 9).every((v) => v === null)).toBe(true);
    expect(sma10[9]).not.toBeNull();

    const ema12 = computeEma(closes, 12);
    expect(ema12[11]).not.toBeNull();

    const rsi = computeRsi(closes, 14);
    expect(rsi[14]).toBeGreaterThanOrEqual(0);
    expect(rsi[14]).toBeLessThanOrEqual(100);

    const macd = computeMacd(closes);
    expect(macd.macd[25]).not.toBeNull();

    const boll = computeBollingerBands(closes, 20, 2);
    expect(boll.upper[19]! > boll.middle[19]!).toBe(true);
    expect(boll.lower[19]! < boll.middle[19]!).toBe(true);

    const sr = computeSupportResistance(bars);
    expect(sr.length).toBeGreaterThan(0);
  });
});
