// DevLens — app entry point (wires search, rendering and URL state)

import { isValidUsername } from './logic.js';
import { createClient } from './api.js';
import { renderSkeleton, renderError, renderResult } from './ui.js';

const client = createClient();

const form = document.getElementById('search-form');
const input = document.getElementById('username');
const button = document.getElementById('search-btn');
const hint = document.getElementById('form-hint');
const results = document.getElementById('results');
const welcome = document.getElementById('welcome');

let latestRequest = 0;

function setBusy(busy) {
  button.disabled = busy;
  button.textContent = busy ? 'Searching…' : 'Search';
}

/** Validate, fetch user + repos in parallel, and render — ignoring stale responses. */
async function search(rawName) {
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

  try {
    const [user, repos] = await Promise.all([client.getUser(username), client.getRepos(username)]);
    if (requestId !== latestRequest) return; // a newer search started meanwhile
    renderResult(results, { user, repos });
    document.title = `${user.login} · DevLens`;
  } catch (err) {
    if (requestId !== latestRequest) return;
    renderError(results, err, { username, onRetry: () => search(username) });
  } finally {
    if (requestId === latestRequest) setBusy(false);
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  search(input.value);
});

input.addEventListener('input', () => {
  hint.textContent = '';
});

welcome?.addEventListener('click', (event) => {
  const chip = event.target.closest('[data-user]');
  if (chip) search(chip.dataset.user);
});
