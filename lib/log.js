/**
 * Structured JSON logging (stdout). Vercel/hosting log drains index these
 * fields; nothing sensitive (passwords, tokens, emails) should be passed in.
 */
function emit(level, msg, fields) {
  const line = { level, msg, time: new Date().toISOString(), ...fields };
  const out = JSON.stringify(line, (_k, v) => (v instanceof Error ? { name: v.name, message: v.message } : v));
  if (level === 'error') console.error(out);
  else if (level === 'warn') console.warn(out);
  else if (process.env.NODE_ENV !== 'test' || process.env.DEBUG_LOGS) console.log(out);
}

export const log = {
  info: (msg, fields = {}) => emit('info', msg, fields),
  warn: (msg, fields = {}) => emit('warn', msg, fields),
  error: (msg, fields = {}) => emit('error', msg, fields),
};
