/**
 * PostgreSQL UTF-8 safety helpers.
 * SQLite stores NUL (\u0000) bytes inside TEXT columns, whereas PostgreSQL rejects them
 * with "invalid byte sequence for encoding UTF8: 0x00".
 */

function stripNullBytes(value) {
  if (value === null || value === undefined) return value;
  return String(value).replace(/\u0000/g, '');
}

function sanitizeForPostgres(input) {
  if (input === null || input === undefined) return input;
  if (typeof input === 'string') {
    return input.replace(/\u0000/g, '');
  }
  if (input instanceof Date) {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeForPostgres(item));
  }
  const proto = Object.getPrototypeOf(input);
  if (typeof input === 'object' && (proto === Object.prototype || proto === null)) {
    const out = {};
    for (const [key, val] of Object.entries(input)) {
      out[stripNullBytes(key)] = sanitizeForPostgres(val);
    }
    return out;
  }
  return input;
}

module.exports = {
  stripNullBytes,
  sanitizeForPostgres
};
