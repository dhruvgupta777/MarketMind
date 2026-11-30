type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEY_PATTERN =
  /^(api[-_]?key|apikey|authorization|password|token|secret|jwt[-_]?secret|gemini[-_]?api[-_]?key|scrapingdog[-_]?api[-_]?key|mongodb[-_]?uri|cookie|set-cookie)$/i;

export function sanitizeUrlSecrets(rawUrl: string): string {
  return rawUrl.replace(/([?&](?:api_key|apiKey|key|token|secret)=)[^&#]+/gi, '$1[REDACTED]');
}

export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return '[MAX_DEPTH]';
  }
  if (typeof value === 'string') {
    return sanitizeUrlSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    if (value instanceof Error) {
      return {
        name: value.name,
        message: sanitizeUrlSecrets(value.message),
      };
    }
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = redactSensitiveData(val, depth + 1);
      }
    }
    return sanitized;
  }
  return value;
}

export class StructuredLogger {
  private readonly minPriority: number;
  private readonly namespace: string;

  constructor(namespace = 'marketmind', level: LogLevel = 'info') {
    this.namespace = namespace;
    this.minPriority = LEVEL_PRIORITY[level];
  }

  public child(subNamespace: string): StructuredLogger {
    const level = (Object.entries(LEVEL_PRIORITY).find(([, p]) => p === this.minPriority)?.[0] ??
      'info') as LogLevel;
    return new StructuredLogger(`${this.namespace}:${subNamespace}`, level);
  }

  public debug(message: string, meta?: Record<string, unknown>): void {
    this.log('debug', message, meta);
  }

  public info(message: string, meta?: Record<string, unknown>): void {
    this.log('info', message, meta);
  }

  public warn(message: string, meta?: Record<string, unknown>): void {
    this.log('warn', message, meta);
  }

  public error(message: string, meta?: Record<string, unknown>): void {
    this.log('error', message, meta);
  }

  private log(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
    if (LEVEL_PRIORITY[level] < this.minPriority) {
      return;
    }

    const entry = {
      timestamp: new Date().toISOString(),
      level,
      service: this.namespace,
      message: sanitizeUrlSecrets(message),
      ...(meta ? { meta: redactSensitiveData(meta) } : {}),
    };

    const line = JSON.stringify(entry);
    if (level === 'error') {
      console.error(line);
    } else if (level === 'warn') {
      console.warn(line);
    } else {
      console.log(line);
    }
  }
}

export const logger = new StructuredLogger(
  'marketmind',
  (process.env.LOG_LEVEL as LogLevel | undefined) ?? 'info',
);
