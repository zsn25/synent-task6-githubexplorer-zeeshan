// DevLens — app entry point (wires search, rendering, recent searches and URL state)

import { isValidUsername } from './logic.js';
import { createClient } from './api.js';
import { createRecent } from './storage.js';
import { el, renderSkeleton, renderError, renderResult } from './ui.js';

const client = createClient();
const recent = createRecent(safeLocalStorage());

const form = document.getElementById('search-form');
const input = document.getElementById('username');
const button = document.getElementById('search-btn');
const hint = document.getElementById('form-hint');
const results = document.getElementById('results');
const recentBox = document.getElementById('recent');
const recentList = document.getElementById('recent-list');
const recentClear = document.getElementById('recent-clear');
const status = document.getElementById('status'); // short screen-reader announcements
const welcomeTemplate =document.getElementById('welcome').cloneNode(true);
const baseTitle = document.title;

let latestRequest = 0;

function safeLocalStorage() {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  }
}

function setBusy(busy) {
  button.disabled = busy;
  button.textContent = busy ? 'Searching…' : 'Search';
}

function userFromUrl() {
  return new URLSearchParams(window.location.search).get('user')?.trim() ?? '';
}

function setUrlUser(login) {
  const url = new URL(window.location.href);
  if (url.searchParams.get('user') === login) return;
  url.searchParams.set('user', login);
  history.pushState({ user: login }, '', url);
}

function renderRecent(list = recent.list()) {
  recentBox.hidden = list.length === 0;
  recentList.replaceChildren(
    ...list.map((name) => el('li', {}, el('button', { type: 'button', class: 'chip', 'data-user': name }, name)))
  );
}

function showWelcome() {
  latestRequest++; // cancel anything in flight
  setBusy(false);
  input.value = '';
  hint.textContent = '';
  document.title = baseTitle;
  status.textContent = '';
  results.setAttribute('aria-busy', 'false');
  results.replaceChildren(welcomeTemplate.cloneNode(true));
}

/**
 * Validate, fetch user + repos in parallel, and render — ignoring stale responses.
 * @param {string} rawName
 * @param {{ updateUrl?: boolean }} [options]  false when the search came from the URL itself
 */
async function search(rawName, { updateUrl = true } = {}) {
  const username = rawName.trim();
  hint.textContent = '';

  if (!username) {
    hint.textContent = 'Type a username to search.';
    input.focus();
    return;
  }
  if (!isValidUsername(username)) {
    hint.textContent = "That doesn't look like a valid GitHub username.";
    input.focus();
    return;
  }

  const requestId = ++latestRequest;
  input.value = username;
  setBusy(true);
  renderSkeleton(results);
  status.textContent = `Loading ${username}…`;

  try {
    const [user, repos] = await Promise.all([client.getUser(username), client.getRepos(username)]);
    if (requestId !== latestRequest) return; // a newer search started meanwhile
    renderResult(results, { user, repos });
    status.textContent = `Loaded ${user.login}: ${repos.length} ${repos.length === 1 ? 'repository' : 'repositories'}.`;
    document.title = `${user.login} · DevLens`;
    renderRecent(recent.add(user.login));
    if (updateUrl) setUrlUser(user.login);
  } catch (err) {
    if (requestId !== latestRequest) return;
    status.textContent = ''; // the error card itself has role="alert"
    renderError(results, err, { username, onRetry: () => search(username, { updateUrl }) });
  } finally {
    if (requestId === latestRequest) setBusy(false);
  }
}

/* ---------------- Events ---------------- */

form.addEventListener('submit', (event) => {
  event.preventDefault();
  search(input.value);
});

input.addEventListener('input', () => {
  hint.textContent = '';
});

// Suggestion chips (welcome) and recent-search chips both carry data-user.
document.addEventListener('click', (event) => {
  const chip = event.target.closest('[data-user]');
  if (chip) search(chip.dataset.user);
});

recentClear.addEventListener('click', () => {
  recent.clear();
  renderRecent([]);
  input.focus();
});

// Browser back / forward between searched users.
window.addEventListener('popstate', () => {
  const user = userFromUrl();
  if (user) search(user, { updateUrl: false });
  else showWelcome();
});

/* ---------------- Start ---------------- */

renderRecent();
const initialUser = userFromUrl();
if (initialUser) search(initialUser, { updateUrl: false });
