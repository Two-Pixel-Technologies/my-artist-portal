// Keeps secrets and personal data out of the server log while leaving it useful for debugging.
//  - one-time review tokens in /review/<token> paths
//  - values of sensitive query parameters (search text, phone, email, names, tokens, passwords)
//  - cookies / auth headers if a serializer ever includes them

const SENSITIVE_QUERY_KEYS = new Set(['q', 'token', 'phone', 'email', 'name', 'password', 'key', 'secret']);
const REDACTED = '[redacted]';

export function redactUrl(url) {
  const s = String(url ?? '');
  const hash = s.indexOf('#');
  const noHash = hash === -1 ? s : s.slice(0, hash);
  const qi = noHash.indexOf('?');
  const path = (qi === -1 ? noHash : noHash.slice(0, qi)).replace(/(\/review\/)[^/?#]+/gi, `$1${REDACTED}`);
  if (qi === -1) return path;
  const query = noHash
    .slice(qi + 1)
    .split('&')
    .map((pair) => {
      const eq = pair.indexOf('=');
      if (eq === -1) return pair;
      let key = pair.slice(0, eq);
      try { key = decodeURIComponent(key); } catch { /* keep raw key */ }
      return SENSITIVE_QUERY_KEYS.has(key.replace(/\[\]$/, '').toLowerCase()) ? `${pair.slice(0, eq)}=${REDACTED}` : pair;
    })
    .join('&');
  return `${path}?${query}`;
}

const reqSerializer = (req) => ({
  method: req.method,
  url: redactUrl(req.url),
  host: req.host,
  remoteAddress: req.ip,
});

/** Wraps Fastify logger options (object form) with redaction. `false` / undefined pass through untouched. */
export function withRedaction(opts) {
  if (!opts || typeof opts !== 'object') return opts;
  return {
    ...opts,
    redact: { paths: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'], censor: REDACTED, ...(opts.redact || {}) },
    serializers: { ...(opts.serializers || {}), req: reqSerializer },
  };
}
