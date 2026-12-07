import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, GitHubError } from '../js/api.js';

function memoryCache() {
  const data = {};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    raw: data,
  };
}

function fakeFetch(responses) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const next = typeof responses === 'function' ? responses(url) : responses.shift();
    if (next instanceof Error) throw next;
    return {
      ok: next.status >= 200 && next.status < 300,
      status: next.status,
      headers: new Headers(next.headers ?? {}),
      json: async () => next.body,
    };
  };
  fn.calls = calls;
  return fn;
}

test('getUser returns parsed JSON and sends the GitHub Accept header', async () => {
  const fetchImpl = fakeFetch([{ status: 200, body: { login: 'octocat' } }]);
  const client = createClient({ fetchImpl, cache: null });
  const user = await client.getUser('octocat');
  assert.equal(user.login, 'octocat');
  assert.equal(fetchImpl.calls[0].url, 'https://api.github.com/users/octocat');
  assert.equal(fetchImpl.calls[0].init.headers.Accept, 'application/vnd.github+json');
});

test('getRepos asks for up to 100 repos sorted by update', async () => {
  const fetchImpl = fakeFetch([{ status: 200, body: [] }]);
  await createClient({ fetchImpl, cache: null }).getRepos('octocat');
  assert.equal(fetchImpl.calls[0].url, 'https://api.github.com/users/octocat/repos?per_page=100&sort=updated');
});

test('username is URL-encoded', async () => {
  const fetchImpl = fakeFetch([{ status: 200, body: {} }]);
  await createClient({ fetchImpl, cache: null }).getUser('a/b?c');
  assert.equal(fetchImpl.calls[0].url, 'https://api.github.com/users/a%2Fb%3Fc');
});

test('404 becomes a not_found GitHubError', async () => {
  const client = createClient({ fetchImpl: fakeFetch([{ status: 404, body: {} }]), cache: null });
  await assert.rejects(client.getUser('nobody'), (err) => err instanceof GitHubError && err.kind === 'not_found');
});

test('403 with no remaining quota becomes rate_limit with the reset time', async () => {
  const fetchImpl = fakeFetch([
    { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1796626049' }, body: {} },
  ]);
  const client = createClient({ fetchImpl, cache: null });
  await assert.rejects(client.getUser('octocat'), (err) => {
    assert.equal(err.kind, 'rate_limit');
    assert.equal(err.resetAt.getTime(), 1796626049 * 1000);
    return true;
  });
});

test('429 with no remaining quota is also rate_limit', async () => {
  const fetchImpl = fakeFetch([{ status: 429, headers: { 'x-ratelimit-remaining': '0' }, body: {} }]);
  await assert.rejects(createClient({ fetchImpl, cache: null }).getUser('x'), (err) => err.kind === 'rate_limit');
});

test('other errors (403 with quota left, 500) become server errors', async () => {
  for (const res of [
    { status: 403, headers: { 'x-ratelimit-remaining': '12' }, body: {} },
    { status: 500, body: {} },
  ]) {
    const client = createClient({ fetchImpl: fakeFetch([res]), cache: null });
    await assert.rejects(client.getUser('x'), (err) => err instanceof GitHubError && err.kind === 'server');
  }
});

test('a thrown fetch (offline) becomes a network error', async () => {
  const client = createClient({ fetchImpl: fakeFetch([new TypeError('Failed to fetch')]), cache: null });
  await assert.rejects(client.getUser('x'), (err) => err instanceof GitHubError && err.kind === 'network');
});

test('fresh cache hit skips the network', async () => {
  const cache = memoryCache();
  const fetchImpl = fakeFetch([{ status: 200, body: { login: 'octocat' } }]);
  let now = 1_000_000;
  const client = createClient({ fetchImpl, cache, ttlMs: 60_000, now: () => now });

  await client.getUser('octocat');
  now += 30_000;
  const again = await client.getUser('octocat');

  assert.equal(again.login, 'octocat');
  assert.equal(fetchImpl.calls.length, 1);
});

test('expired or corrupt cache entries are refetched', async () => {
  const cache = memoryCache();
  const fetchImpl = fakeFetch(() => ({ status: 200, body: { login: 'octocat' } }));
  let now = 1_000_000;
  const client = createClient({ fetchImpl, cache, ttlMs: 60_000, now: () => now });

  await client.getUser('octocat');
  now += 61_000;
  await client.getUser('octocat');
  assert.equal(fetchImpl.calls.length, 2);

  for (const key of Object.keys(cache.raw)) cache.raw[key] = 'not json';
  await client.getUser('octocat');
  assert.equal(fetchImpl.calls.length, 3);
});

test('errors are not cached', async () => {
  const cache = memoryCache();
  const fetchImpl = fakeFetch([
    { status: 500, body: {} },
    { status: 200, body: { login: 'octocat' } },
  ]);
  const client = createClient({ fetchImpl, cache });
  await assert.rejects(client.getUser('octocat'));
  assert.equal((await client.getUser('octocat')).login, 'octocat');
});
