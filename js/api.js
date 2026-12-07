// DevLens — GitHub REST API client.
// Maps every failure to a GitHubError with a `kind` the UI can turn into a clear message,
// and caches successful responses for a few minutes to save the 60 requests/hour limit.

const API = 'https://api.github.com';

export class GitHubError extends Error {
  /**
   * @param {'not_found'|'rate_limit'|'network'|'server'} kind
   * @param {string} message
   * @param {{ resetAt?: Date, status?: number }} [extra]
   */
  constructor(kind, message, extra = {}) {
    super(message);
    this.name = 'GitHubError';
    this.kind = kind;
    this.resetAt = extra.resetAt;
    this.status = extra.status;
  }
}

function errorFromResponse(res) {
  if (res.status === 404) return new GitHubError('not_found', 'User not found', { status: 404 });

  const remaining = res.headers.get('x-ratelimit-remaining');
  if ((res.status === 403 || res.status === 429) && remaining === '0') {
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    const resetAt = Number.isFinite(reset) && reset > 0 ? new Date(reset * 1000) : undefined;
    return new GitHubError('rate_limit', 'Rate limit reached', { status: res.status, resetAt });
  }

  return new GitHubError('server', `GitHub responded with ${res.status}`, { status: res.status });
}

/**
 * @param {object} [options]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {Pick<Storage,'getItem'|'setItem'>|null} [options.cache]  e.g. sessionStorage; null disables caching
 * @param {number} [options.ttlMs]
 * @param {() => number} [options.now]
 */
export function createClient({
  fetchImpl = (...args) => fetch(...args),
  cache = typeof sessionStorage !== 'undefined' ? sessionStorage : null,
  ttlMs = 10 * 60 * 1000,
  now = () => Date.now(),
} = {}) {
  const readCache = (key) => {
    if (!cache) return undefined;
    try {
      const entry = JSON.parse(cache.getItem(key));
      if (entry && now() - entry.t < ttlMs) return entry.data;
    } catch {
      // corrupt entry — fall through and refetch
    }
    return undefined;
  };

  const writeCache = (key, data) => {
    if (!cache) return;
    try {
      cache.setItem(key, JSON.stringify({ t: now(), data }));
    } catch {
      // storage full — caching is optional
    }
  };

  async function get(url) {
    const key = `devlens:${url}`;
    const cached = readCache(key);
    if (cached !== undefined) return cached;

    let res;
    try {
      res = await fetchImpl(url, { headers: { Accept: 'application/vnd.github+json' } });
    } catch {
      throw new GitHubError('network', 'Network request failed');
    }

    if (!res.ok) throw errorFromResponse(res);

    const data = await res.json();
    writeCache(key, data);
    return data;
  }

  return {
    getUser: (username) => get(`${API}/users/${encodeURIComponent(username)}`),
    getRepos: (username) => get(`${API}/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`),
  };
}
