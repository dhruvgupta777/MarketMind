import type { PrimaryIntegrationStatus } from '@/types/system';

export function formatInr(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatCroresFromInr(valueInr: number | null | undefined): string {
  if (valueInr === null || valueInr === undefined || !Number.isFinite(valueInr)) return '—';
  const cr = valueInr / 1e7;
  if (Math.abs(cr) >= 1) {
    return `₹${cr.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
  }
  const lacs = valueInr / 1e5;
  return `₹${lacs.toLocaleString('en-IN', { maximumFractionDigits: 2 })} L`;
}

export function formatCroresFromLacs(lacs: number | null | undefined): string {
  if (lacs === null || lacs === undefined || !Number.isFinite(lacs)) return '—';
  if (lacs >= 100) {
    return `₹${(lacs / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
  }
  return `₹${lacs.toLocaleString('en-IN', { maximumFractionDigits: 1 })} L`;
}

export function formatCompactNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value >= 1e7) return `${(value / 1e7).toFixed(2)} Cr`;
  if (value >= 1e5) return `${(value / 1e5).toFixed(2)} L`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)} K`;
  return value.toLocaleString('en-IN');
}

export function formatChangePct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function formatSignedPrice(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDurationSeconds(seconds: number): string {
  if (seconds <= 0) return 'No cache';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  return `${(seconds / 3600).toFixed(1).replace(/\.0$/, '')}h`;
}

export function formatUptime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatIntegrationStatusLabel(status: PrimaryIntegrationStatus): string {
  switch (status) {
    case 'integrated':
      return 'Integrated';
    case 'tested':
      return 'Tested';
    case 'failed':
      return 'Failed';
    case 'implemented':
      return 'Implemented';
    case 'configured':
      return 'Configured';
    case 'registered':
      return 'Registered';
    case 'disabled':
      return 'Disabled';
  }
}

export function formatProviderLabel(provider: string): string {
  switch (provider) {
    case 'scrapingdog':
      return 'ScrapingDog';
    case 'nse_india':
      return 'NSE India';
    case 'bse_india':
      return 'BSE India';
    case 'llm_gemini':
      return 'Gemini AI';
    default:
      return provider;
  }
}

export function formatIsoTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
