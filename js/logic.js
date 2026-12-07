// DevLens — pure helpers (no DOM, no network) so they can be unit-tested with `node --test`.

/** GitHub usernames: 1–39 chars, letters/digits/single hyphens, no leading/trailing hyphen. */
const USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export function isValidUsername(value) {
  return typeof value === 'string' && USERNAME_RE.test(value);
}

const SORTERS = {
  stars: (a, b) => b.stargazers_count - a.stargazers_count,
  updated: (a, b) => new Date(b.pushed_at) - new Date(a.pushed_at),
  name: (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
};

/** Returns a new, sorted array — never mutates the input. */
export function sortRepos(repos, key = 'stars') {
  const compare = SORTERS[key] ?? SORTERS.stars;
  return [...repos].sort(compare);
}

/** Filter by language ('all' = any) and by text in the name or description. */
export function filterRepos(repos, language = 'all', query = '') {
  const q = query.trim().toLowerCase();
  return repos.filter((repo) => {
    if (language !== 'all' && repo.language !== language) return false;
    if (!q) return true;
    const haystack = `${repo.name} ${repo.description ?? ''}`.toLowerCase();
    return haystack.includes(q);
  });
}

/** Repo count per language, top N + "Other", with percentages (1 decimal). */
export function languageBreakdown(repos, top = 5) {
  const counts = new Map();
  for (const { language } of repos) {
    if (!language) continue;
    counts.set(language, (counts.get(language) ?? 0) + 1);
  }

  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  if (total === 0) return [];

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const head = sorted.slice(0, top);
  const restCount = sorted.slice(top).reduce((sum, [, n]) => sum + n, 0);
  if (restCount > 0) head.push(['Other', restCount]);

  const round1 = (n) => Math.round(n * 10) / 10;
  return head.map(([name, count]) => ({ name, count, percent: round1((count / total) * 100) }));
}

/** 1200 -> "1.2k", 15000 -> "15k", 1250000 -> "1.3M". */
export function formatCount(n) {
  const trim = (x) => x.toFixed(1).replace(/\.0$/, '');
  if (n >= 1_000_000) return `${trim(n / 1_000_000)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${trim(n / 1000)}k`;
  return String(n);
}

/** Make a user-entered blog URL clickable: adds https:// when no scheme is present. */
export function normalizeUrl(value) {
  if (!value || !value.trim()) return null;
  const url = value.trim();
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

const UNITS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
];

/** "just now", "5 min ago", "3 hours ago", "2 days ago", "4 months ago", "2 years ago". */
export function timeAgo(iso, now = new Date()) {
  const seconds = Math.max(0, Math.floor((now - new Date(iso)) / 1000));
  if (seconds < 60) return 'just now';
  for (const [unit, size] of UNITS) {
    const value = Math.floor(seconds / size);
    if (value >= 1) return `${value} ${unit}${value === 1 ? '' : 's'} ago`;
  }
  return `${Math.floor(seconds / 60)} min ago`;
}
