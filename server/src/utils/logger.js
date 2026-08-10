import env from '../config/env.js';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };
const threshold = LEVELS[env.LOG_LEVEL] ?? LEVELS.info;

/**
 * Tiny leveled logger. Structured JSON in production (ships cleanly into any
 * log aggregator), human-readable lines locally.
 */
function emit(level, message, meta) {
  if (LEVELS[level] < threshold) return;

  if (env.isProduction) {
    const line = JSON.stringify({
      level,
      time: new Date().toISOString(),
      message,
      ...(meta ? { meta } : {}),
    });
    console[level === 'debug' ? 'log' : level](line);
    return;
  }

  const label = `[${level.toUpperCase()}]`.padEnd(7);
  const suffix = meta ? ` ${JSON.stringify(meta)}` : '';
  console[level === 'debug' ? 'log' : level](`${label} ${message}${suffix}`);
}

export const logger = {
  debug: (message, meta) => emit('debug', message, meta),
  info: (message, meta) => emit('info', message, meta),
  warn: (message, meta) => emit('warn', message, meta),
  error: (message, meta) => emit('error', message, meta),
};

export default logger;
