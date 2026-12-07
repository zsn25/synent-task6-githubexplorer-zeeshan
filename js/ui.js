// DevLens — DOM rendering.
// Every value that comes from the API is written with textContent / setAttribute (never innerHTML),
// so a bio or repo description can never inject HTML into the page.

import { sortRepos, filterRepos, languageBreakdown, formatCount, normalizeUrl, timeAgo } from './logic.js';

const LANG_COLORS = {
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Python: '#3572a5',
  Java: '#b07219',
  C: '#8b8b8b',
  'C++': '#f34b7d',
  'C#': '#178600',
  Go: '#00add8',
  Rust: '#dea584',
  Ruby: '#cc342d',
  PHP: '#4f5d95',
  Swift: '#f05138',
  Kotlin: '#a97bff',
  Dart: '#00b4ab',
  HTML: '#e34c26',
  CSS: '#663399',
  Shell: '#89e051',
  Vue: '#41b883',
  'Jupyter Notebook': '#da5b0b',
  Other: '#4b5563',
};

export const langColor = (name) => LANG_COLORS[name] ?? '#34d399';

/** Tiny element builder: el('a', { href, class: 'x' }, 'text', childNode) */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'style') Object.assign(node.style, value);
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

const icon = (path) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'currentColor');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', path);
  svg.append(p);
  return svg;
};

const ICONS = {
  star: 'M8 .25a.75.75 0 0 1 .67.42l1.88 3.81 4.2.61a.75.75 0 0 1 .42 1.28l-3.04 2.96.72 4.19a.75.75 0 0 1-1.09.79L8 12.33l-3.76 1.98a.75.75 0 0 1-1.09-.79l.72-4.19L.83 6.37a.75.75 0 0 1 .42-1.28l4.2-.61L7.33.67A.75.75 0 0 1 8 .25Z',
  fork: 'M5 3.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm0 2.12a2.25 2.25 0 1 0-1.5 0v.88A2.25 2.25 0 0 0 5.75 8.5h1.5v2.13a2.25 2.25 0 1 0 1.5 0V8.5h1.5a2.25 2.25 0 0 0 2.25-2.25v-.88a2.25 2.25 0 1 0-1.5 0v.88a.75.75 0 0 1-.75.75h-4.5A.75.75 0 0 1 5 6.25v-.88Zm6.75-1.37a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM8 12.75a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5Z',
  location: 'M8 0a5.5 5.5 0 0 1 5.5 5.5c0 3.9-4.67 9.62-4.87 9.86a.8.8 0 0 1-1.26 0C7.17 15.12 2.5 9.4 2.5 5.5A5.5 5.5 0 0 1 8 0Zm0 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  link: 'm7.78 3.22 1.47-1.47a3.5 3.5 0 0 1 4.95 4.95l-2.5 2.5a3.5 3.5 0 0 1-4.95 0 .75.75 0 0 1 1.06-1.06 2 2 0 0 0 2.83 0l2.5-2.5a2 2 0 0 0-2.83-2.83L8.84 4.28a.75.75 0 0 1-1.06-1.06Zm-4.5 4.5 2.5-2.5a3.5 3.5 0 0 1 4.95 0 .75.75 0 0 1-1.06 1.06 2 2 0 0 0-2.83 0l-2.5 2.5a2 2 0 0 0 2.83 2.83l1.47-1.47a.75.75 0 0 1 1.06 1.06l-1.47 1.47a3.5 3.5 0 0 1-4.95-4.95Z',
  company: 'M1.75 16A1.75 1.75 0 0 1 0 14.25V1.75C0 .78.78 0 1.75 0h8.5C11.22 0 12 .78 12 1.75v12.5c0 .09 0 .17-.02.25h2.27a.25.25 0 0 0 .25-.25V8.29a.25.25 0 0 0-.1-.2l-1.2-.9a.75.75 0 1 1 .9-1.2l1.2.9c.44.33.7.85.7 1.4v5.96A1.75 1.75 0 0 1 14.25 16h-3.5a.77.77 0 0 1-.12 0H8.75a.75.75 0 0 1-.75-.75V12h-2v3.25a.75.75 0 0 1-.75.75ZM3 3.75v.5c0 .14.11.25.25.25h1.5a.25.25 0 0 0 .25-.25v-.5a.25.25 0 0 0-.25-.25h-1.5a.25.25 0 0 0-.25.25Zm4 0v.5c0 .14.11.25.25.25h1.5A.25.25 0 0 0 9 4.25v-.5a.25.25 0 0 0-.25-.25h-1.5a.25.25 0 0 0-.25.25ZM3 7.75v.5c0 .14.11.25.25.25h1.5A.25.25 0 0 0 5 8.25v-.5a.25.25 0 0 0-.25-.25h-1.5a.25.25 0 0 0-.25.25Zm4 0v.5c0 .14.11.25.25.25h1.5A.25.25 0 0 0 9 8.25v-.5a.25.25 0 0 0-.25-.25h-1.5a.25.25 0 0 0-.25.25Z',
  calendar: 'M4.75 0a.75.75 0 0 1 .75.75V2h5V.75a.75.75 0 0 1 1.5 0V2h1.25c.97 0 1.75.78 1.75 1.75v10.5A1.75 1.75 0 0 1 13.25 16H2.75A1.75 1.75 0 0 1 1 14.25V3.75C1 2.78 1.78 2 2.75 2H4V.75A.75.75 0 0 1 4.75 0ZM2.5 7.5v6.75c0 .14.11.25.25.25h10.5a.25.25 0 0 0 .25-.25V7.5Z',
};

/* ---------------- Loading ---------------- */

export function renderSkeleton(root) {
  root.setAttribute('aria-busy', 'true');
  const line = (w) => el('span', { class: 'sk sk-line', style: { width: w } });
  root.replaceChildren(
    el('p', { class: 'visually-hidden' }, 'Loading profile…'),
    el(
      'div',
      { class: 'layout', 'aria-hidden': 'true' },
      el('div', { class: 'card profile' }, el('span', { class: 'sk sk-avatar' }), line('60%'), line('40%'), line('90%'), line('80%')),
      el(
        'div',
        { class: 'stack' },
        el('div', { class: 'card' }, line('30%'), line('100%'), line('85%'), line('70%')),
        ...[1, 2, 3].map(() => el('div', { class: 'card repo' }, line('45%'), line('90%'), line('35%')))
      )
    )
  );
}

/* ---------------- Errors ---------------- */

const pad = (n) => String(n).padStart(2, '0');

export function errorMessage(err, username) {
  switch (err.kind) {
    case 'invalid':
      return "That doesn't look like a valid GitHub username.";
    case 'empty':
      return 'Type a username to search.';
    case 'not_found':
      return `No GitHub user named “${username}”.`;
    case 'rate_limit': {
      const at = err.resetAt ? `${pad(err.resetAt.getHours())}:${pad(err.resetAt.getMinutes())}` : 'a while';
      return `GitHub's hourly limit reached. Try again after ${at}.`;
    }
    case 'network':
      return 'You seem to be offline. Check your connection and retry.';
    default:
      return 'GitHub is having trouble right now. Please retry.';
  }
}

const ERROR_TITLES = {
  not_found: 'User not found',
  rate_limit: 'Slow down a little',
  network: 'Connection problem',
  server: 'Something went wrong',
};

export function renderError(root, err, { username, onRetry }) {
  root.setAttribute('aria-busy', 'false');
  const canRetry = err.kind !== 'not_found';
  root.replaceChildren(
    el(
      'div',
      { class: `card state state-${err.kind}`, role: 'alert' },
      el('div', { class: 'state-emoji', 'aria-hidden': 'true' }, err.kind === 'not_found' ? '🔍' : err.kind === 'rate_limit' ? '⏳' : '⚠️'),
      el('h2', {}, ERROR_TITLES[err.kind] ?? ERROR_TITLES.server),
      el('p', {}, errorMessage(err, username)),
      canRetry && el('button', { class: 'btn btn-primary', type: 'button', onclick: onRetry }, 'Retry')
    )
  );
}

/* ---------------- Profile ---------------- */

const joined = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

export function renderProfile(user) {
  const blog = normalizeUrl(user.blog);
  const meta = [
    user.company && el('li', {}, icon(ICONS.company), user.company),
    user.location && el('li', {}, icon(ICONS.location), user.location),
    blog && el('li', {}, icon(ICONS.link), el('a', { href: blog, target: '_blank', rel: 'noopener noreferrer' }, user.blog.trim())),
    user.created_at && el('li', {}, icon(ICONS.calendar), `Joined ${joined(user.created_at)}`),
  ].filter(Boolean);

  const stat = (value, label) => el('li', {}, el('strong', {}, formatCount(value ?? 0)), el('span', {}, label));

  return el(
    'aside',
    { class: 'card profile' },
    el('img', { class: 'avatar', src: user.avatar_url, alt: `${user.login}'s avatar`, width: 120, height: 120 }),
    el('h2', { class: 'profile-name' }, user.name || user.login),
    el('a', { class: 'profile-login', href: user.html_url, target: '_blank', rel: 'noopener noreferrer' }, `@${user.login}`),
    user.bio && el('p', { class: 'profile-bio' }, user.bio),
    el('ul', { class: 'profile-stats' }, stat(user.public_repos, 'Repos'), stat(user.followers, 'Followers'), stat(user.following, 'Following')),
    meta.length > 0 && el('ul', { class: 'profile-meta' }, meta),
    el('a', { class: 'btn btn-outline', href: user.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'View on GitHub ↗')
  );
}

/* ---------------- Languages ---------------- */

export function renderLanguages(stats) {
  if (stats.length === 0) return null;
  return el(
    'section',
    { class: 'card', 'aria-labelledby': 'lang-title' },
    el('h3', { id: 'lang-title', class: 'card-title' }, 'Top languages'),
    el(
      'div',
      { class: 'lang-bar', role: 'img', 'aria-label': stats.map((s) => `${s.name} ${s.percent}%`).join(', ') },
      stats.map((s) => el('span', { style: { width: `${s.percent}%`, background: langColor(s.name) } }))
    ),
    el(
      'ul',
      { class: 'lang-list' },
      stats.map((s) =>
        el(
          'li',
          {},
          el('span', { class: 'dot', style: { background: langColor(s.name) }, 'aria-hidden': 'true' }),
          el('span', { class: 'lang-name' }, s.name),
          el('span', { class: 'lang-pct' }, `${s.percent}%`),
          el('span', { class: 'lang-count' }, `${s.count} repo${s.count === 1 ? '' : 's'}`)
        )
      )
    )
  );
}

/* ---------------- Repositories ---------------- */

function repoCard(repo, now) {
  return el(
    'li',
    { class: 'card repo' },
    el(
      'div',
      { class: 'repo-head' },
      el('a', { class: 'repo-name', href: repo.html_url, target: '_blank', rel: 'noopener noreferrer' }, repo.name),
      repo.fork && el('span', { class: 'badge' }, 'Fork'),
      repo.archived && el('span', { class: 'badge' }, 'Archived')
    ),
    el('p', { class: repo.description ? 'repo-desc' : 'repo-desc muted' }, repo.description || 'No description'),
    el(
      'ul',
      { class: 'repo-meta' },
      repo.language &&
        el('li', {}, el('span', { class: 'dot', style: { background: langColor(repo.language) }, 'aria-hidden': 'true' }), repo.language),
      el('li', { title: `${repo.stargazers_count} stars` }, icon(ICONS.star), formatCount(repo.stargazers_count), el('span', { class: 'visually-hidden' }, ' stars')),
      el('li', { title: `${repo.forks_count} forks` }, icon(ICONS.fork), formatCount(repo.forks_count), el('span', { class: 'visually-hidden' }, ' forks')),
      el('li', {}, `Updated ${timeAgo(repo.pushed_at, now)}`)
    )
  );
}

export function renderEmptyRepos() {
  return el('div', { class: 'card state' }, el('div', { class: 'state-emoji', 'aria-hidden': 'true' }, '📭'), el('p', {}, 'No public repositories yet.'));
}

/** Repo section with its own sort / language / text controls. */
export function renderRepos(repos, now = new Date()) {
  if (repos.length === 0) return renderEmptyRepos();

  const languages = [...new Set(repos.map((r) => r.language).filter(Boolean))].sort();
  const state = { sort: 'stars', language: 'all', query: '' };

  const list = el('ul', { class: 'repo-list' });
  const count = el('p', { class: 'repo-count', 'aria-live': 'polite' });

  const update = () => {
    const visible = sortRepos(filterRepos(repos, state.language, state.query), state.sort);
    count.textContent = `Showing ${visible.length} of ${repos.length} repositories`;
    list.replaceChildren(
      ...(visible.length > 0 ? visible.map((r) => repoCard(r, now)) : [el('li', { class: 'card state' }, el('p', {}, 'No repositories match these filters.'))])
    );
  };

  const select = (id, label, options, key) =>
    el(
      'label',
      { class: 'control', for: id },
      el('span', {}, label),
      el(
        'select',
        { id, onchange: (e) => ((state[key] = e.target.value), update()) },
        options.map(([value, text]) => el('option', { value }, text))
      )
    );

  const controls = el(
    'div',
    { class: 'repo-controls' },
    el(
      'label',
      { class: 'control control-grow', for: 'repo-filter' },
      el('span', {}, 'Find a repository'),
      el('input', { id: 'repo-filter', type: 'search', placeholder: 'Filter by name or description', oninput: (e) => ((state.query = e.target.value), update()) })
    ),
    select('repo-lang', 'Language', [['all', 'All languages'], ...languages.map((l) => [l, l])], 'language'),
    select('repo-sort', 'Sort by', [['stars', 'Most stars'], ['updated', 'Recently updated'], ['name', 'Name (A–Z)']], 'sort')
  );

  update();
  return el(
    'section',
    { class: 'repos', 'aria-labelledby': 'repos-title' },
    el('div', { class: 'repos-head' }, el('h3', { id: 'repos-title', class: 'card-title' }, 'Repositories'), count),
    controls,
    list
  );
}

/* ---------------- Whole result ---------------- */

export function renderResult(root, { user, repos, now = new Date() }) {
  root.setAttribute('aria-busy', 'false');
  root.replaceChildren(
    el(
      'div',
      { class: 'layout' },
      renderProfile(user),
      el('div', { class: 'stack' }, renderLanguages(languageBreakdown(repos)), renderRepos(repos, now))
    )
  );
}
