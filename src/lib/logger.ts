type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: Record<string, unknown>;
  error?: Error;
}

class Logger {
  private static instance: Logger;
  private logs: LogEntry[] = [];
  private maxLogs = 100;
  private minLevel: LogLevel = 'info';

  private levels: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
  };

  private constructor() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('log-level');
      if (saved && saved in this.levels) {
        this.minLevel = saved as LogLevel;
      }
    }
  }

  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  setLevel(level: LogLevel): void {
    this.minLevel = level;
    if (typeof window !== 'undefined') {
      localStorage.setItem('log-level', level);
    }
  }

  private shouldLog(level: LogLevel): boolean {
    return this.levels[level] >= this.levels[this.minLevel];
  }

  private log(level: LogLevel, message: string, context?: Record<string, unknown>, error?: Error): void {
    if (!this.shouldLog(level)) return;

    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      context,
      error,
    };

    this.logs.push(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    const prefix = `[${level.toUpperCase()}]`;
    const ctxStr = context ? ` ${JSON.stringify(context)}` : '';
    
    switch (level) {
      case 'debug':
        console.debug(prefix, message, ctxStr);
        break;
      case 'info':
        console.info(prefix, message, ctxStr);
        break;
      case 'warn':
        console.warn(prefix, message, ctxStr);
        break;
      case 'error':
        console.error(prefix, message, ctxStr, error);
        break;
    }
  }

  debug(message: string, context?: Record<string, unknown>): void {
    this.log('debug', message, context);
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.log('info', message, context);
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.log('warn', message, context);
  }

  error(message: string, error?: Error, context?: Record<string, unknown>): void {
    this.log('error', message, context, error);
  }

  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  clearLogs(): void {
    this.logs = [];
  }

  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }
}

export const logger = Logger.getInstance();

export function createLogger(context: string) {
  return {
    debug: (message: string, ctx?: Record<string, unknown>) => 
      logger.debug(`[${context}] ${message}`, ctx),
    info: (message: string, ctx?: Record<string, unknown>) => 
      logger.info(`[${context}] ${message}`, ctx),
    warn: (message: string, ctx?: Record<string, unknown>) => 
      logger.warn(`[${context}] ${message}`, ctx),
    error: (message: string, error?: Error, ctx?: Record<string, unknown>) => 
      logger.error(`[${context}] ${message}`, error, ctx),
  };
}
