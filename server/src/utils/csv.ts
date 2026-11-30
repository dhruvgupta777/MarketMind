export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsv(rawText: string): ParsedCsv {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = splitCsvLine(lines[0]!).map((h) => h.replace(/^\uFEFF/, '').trim());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = splitCsvLine(lines[i]!);
    if (values.length === 1 && values[0] === '') {
      continue;
    }
    const row: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      const header = headers[c];
      if (header) {
        row[header] = (values[c] ?? '').trim();
      }
    }
    rows.push(row);
  }

  return { headers, rows };
}

export function parseNumericCell(value: string | undefined): number | null {
  if (!value) return null;
  const normalized = value.replace(/,/g, '').trim();
  if (normalized === '' || normalized === '-' || normalized.toUpperCase() === 'NA') {
    return null;
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}
