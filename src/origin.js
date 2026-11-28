const LOCAL_ORIGINS = new Set(['localhost', '127.0.0.1']);

function canonicalOrigin(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password
      || url.pathname !== '/' || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function isAllowedOrigin(requestOrigin, configuredOrigin, production = false) {
  if (!requestOrigin) return true;
  const request = canonicalOrigin(requestOrigin);
  const configured = canonicalOrigin(configuredOrigin);
  if (!request || !configured) return false;
  if (request === configured) return true;
  if (production) return false;

  try {
    const requestUrl = new URL(request);
    const configuredUrl = new URL(configured);
    return LOCAL_ORIGINS.has(requestUrl.hostname)
      && LOCAL_ORIGINS.has(configuredUrl.hostname)
      && requestUrl.protocol === configuredUrl.protocol
      && requestUrl.port === configuredUrl.port;
  } catch {
    return false;
  }
}
