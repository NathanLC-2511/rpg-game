export interface LogMeta {
  [key: string]: unknown;
}

function writeLog(level: 'info' | 'warn' | 'error', event: string, meta: LogMeta): void {
  if (process.env.LOG_SILENT === 'true') return;
  const line = JSON.stringify({
    level,
    ts: new Date().toISOString(),
    service: 'rpg-game-server',
    event,
    ...meta
  });
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info(event: string, meta: LogMeta = {}): void {
    writeLog('info', event, meta);
  },
  warn(event: string, meta: LogMeta = {}): void {
    writeLog('warn', event, meta);
  },
  error(event: string, meta: LogMeta = {}): void {
    writeLog('error', event, meta);
  }
};
