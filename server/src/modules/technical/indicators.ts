export interface OhlcBar {
  timestamp: number;
  dateLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  deliveryPct?: number | null;
}

export interface SupportResistanceLevel {
  price: number;
  type: 'Support' | 'Resistance';
  touches: number;
}

export function computeSma(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = [];
  let sum = 0;

  for (let i = 0; i < values.length; i += 1) {
    sum += values[i]!;
    if (i >= period) {
      sum -= values[i - period]!;
    }
    if (i >= period - 1) {
      out.push(Number((sum / period).toFixed(2)));
    } else {
      out.push(null);
    }
  }
  return out;
}

export function computeEma(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = [];
  if (values.length === 0) return out;
  const k = 2 / (period + 1);
  let prevEma: number | null = null;

  for (let i = 0; i < values.length; i += 1) {
    if (i < period - 1) {
      out.push(null);
      continue;
    }
    if (i === period - 1) {
      const seed = values.slice(0, period).reduce((acc, v) => acc + v, 0) / period;
      prevEma = seed;
      out.push(Number(seed.toFixed(2)));
      continue;
    }
    prevEma = values[i]! * k + prevEma! * (1 - k);
    out.push(Number(prevEma.toFixed(2)));
  }
  return out;
}

export function computeRsi(values: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length <= period) return out;

  let gainSum = 0;
  let lossSum = 0;

  for (let i = 1; i <= period; i += 1) {
    const diff = values[i]! - values[i - 1]!;
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  const calcRsi = (g: number, l: number) => {
    if (l === 0) return 100;
    const rs = g / l;
    return Number((100 - 100 / (1 + rs)).toFixed(2));
  };

  out[period] = calcRsi(avgGain, avgLoss);

  for (let i = period + 1; i < values.length; i += 1) {
    const diff = values[i]! - values[i - 1]!;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = calcRsi(avgGain, avgLoss);
  }

  return out;
}

export function computeMacd(values: number[]): {
  macd: Array<number | null>;
  signal: Array<number | null>;
  histogram: Array<number | null>;
} {
  const ema12 = computeEma(values, 12);
  const ema26 = computeEma(values, 26);
  const macdLine: Array<number | null> = values.map((_, i) => {
    const fast = ema12[i];
    const slow = ema26[i];
    if (fast === null || slow === null || fast === undefined || slow === undefined) return null;
    return Number((fast - slow).toFixed(2));
  });

  const validMacdValues = macdLine.filter((v): v is number => v !== null);
  const signalEma = computeEma(validMacdValues, 9);

  const signal: Array<number | null> = new Array(values.length).fill(null);
  const histogram: Array<number | null> = new Array(values.length).fill(null);

  let validIdx = 0;
  for (let i = 0; i < values.length; i += 1) {
    const m = macdLine[i];
    if (m !== null && m !== undefined) {
      const s = signalEma[validIdx] ?? null;
      signal[i] = s;
      if (s !== null) {
        histogram[i] = Number((m - s).toFixed(2));
      }
      validIdx += 1;
    }
  }

  return { macd: macdLine, signal, histogram };
}

export function computeBollingerBands(values: number[], period = 20, stdDevMultiplier = 2) {
  const middle = computeSma(values, period);
  const upper: Array<number | null> = [];
  const lower: Array<number | null> = [];

  for (let i = 0; i < values.length; i += 1) {
    const mid = middle[i];
    if (mid === null || mid === undefined || i < period - 1) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    const slice = values.slice(i - period + 1, i + 1);
    const variance = slice.reduce((acc, v) => acc + Math.pow(v - mid, 2), 0) / period;
    const std = Math.sqrt(variance);
    upper.push(Number((mid + stdDevMultiplier * std).toFixed(2)));
    lower.push(Number((mid - stdDevMultiplier * std).toFixed(2)));
  }

  return { upper, middle, lower };
}

export function computeSupportResistance(bars: OhlcBar[]): SupportResistanceLevel[] {
  if (bars.length < 5) {
    if (bars.length === 0) return [];
    const low = Math.min(...bars.map((b) => b.low));
    const high = Math.max(...bars.map((b) => b.high));
    return [
      { price: Number(low.toFixed(2)), type: 'Support', touches: 1 },
      { price: Number(high.toFixed(2)), type: 'Resistance', touches: 1 },
    ];
  }

  const latestClose = bars[bars.length - 1]!.close;
  const candidates: Array<{ price: number; kind: 'Support' | 'Resistance' }> = [];

  for (let i = 1; i < bars.length - 1; i += 1) {
    const prev = bars[i - 1]!;
    const curr = bars[i]!;
    const next = bars[i + 1]!;

    if (curr.low <= prev.low && curr.low <= next.low) {
      candidates.push({ price: curr.low, kind: 'Support' });
    }
    if (curr.high >= prev.high && curr.high >= next.high) {
      candidates.push({ price: curr.high, kind: 'Resistance' });
    }
  }

  // Cluster pivots within 1.2% tolerance
  const clusters: SupportResistanceLevel[] = [];
  for (const cand of candidates) {
    const hit = clusters.find(
      (c) => Math.abs(c.price - cand.price) / Math.max(1, c.price) <= 0.012,
    );
    if (hit) {
      hit.price = Number(((hit.price * hit.touches + cand.price) / (hit.touches + 1)).toFixed(2));
      hit.touches += 1;
      hit.type = hit.price <= latestClose ? 'Support' : 'Resistance';
    } else {
      clusters.push({
        price: Number(cand.price.toFixed(2)),
        type: cand.price <= latestClose ? 'Support' : 'Resistance',
        touches: 1,
      });
    }
  }

  const supports = clusters
    .filter((c) => c.type === 'Support')
    .sort((a, b) => b.touches - a.touches || b.price - a.price)
    .slice(0, 3);
  const resistances = clusters
    .filter((c) => c.type === 'Resistance')
    .sort((a, b) => b.touches - a.touches || a.price - b.price)
    .slice(0, 3);

  return [...supports, ...resistances].sort((a, b) => a.price - b.price);
}
