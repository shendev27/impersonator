const isDev = process.env.NODE_ENV !== 'production';

function emit(level: string, msg: string, meta?: object): void {
  if (isDev) {
    // eslint-disable-next-line no-console
    console.log(`[${level.toUpperCase()}] ${msg}`, meta ?? '');
  } else {
    // eslint-disable-next-line no-console
    console.log(JSON.stringify({ level, msg, time: Date.now(), ...meta }));
  }
}

export const logger = {
  debug: (msg: string, meta?: object) => { if (isDev) emit('debug', msg, meta); },
  info:  (msg: string, meta?: object) => emit('info', msg, meta),
  warn:  (msg: string, meta?: object) => emit('warn', msg, meta),
  error: (msg: string, meta?: object) => emit('error', msg, meta),
};
