import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidUsername,
  sortRepos,
  filterRepos,
  languageBreakdown,
  formatCount,
  normalizeUrl,
  timeAgo,
} from '../js/logic.js';

const repo = (name, extra = {}) => ({
  name,
  description: null,
  language: null,
  stargazers_count: 0,
  forks_count: 0,
  pushed_at: '2026-01-01T00:00:00Z',
  ...extra,
});

test('isValidUsername accepts real GitHub usernames', () => {
  for (const u of ['octocat', 'torvalds', 'a', 'gaearon', 'some-user', 'A1-b2', 'x'.repeat(39)]) {
    assert.equal(isValidUsername(u), true, u);
  }
});

test('isValidUsername rejects invalid usernames', () => {
  for (const u of ['', '-a', 'a-', 'a--b', 'bad user!', 'has_underscore', 'x'.repeat(40), 'émile']) {
    assert.equal(isValidUsername(u), false, JSON.stringify(u));
  }
});

test('sortRepos by stars, updated and name without mutating input', () => {
  const input = [
    repo('beta', { stargazers_count: 5, pushed_at: '2026-03-01T00:00:00Z' }),
    repo('Alpha', { stargazers_count: 50, pushed_at: '2025-01-01T00:00:00Z' }),
    repo('gamma', { stargazers_count: 1, pushed_at: '2026-06-01T00:00:00Z' }),
  ];
  const before = input.map((r) => r.name);

  assert.deepEqual(sortRepos(input, 'stars').map((r) => r.name), ['Alpha', 'beta', 'gamma']);
  assert.deepEqual(sortRepos(input, 'updated').map((r) => r.name), ['gamma', 'beta', 'Alpha']);
  assert.deepEqual(sortRepos(input, 'name').map((r) => r.name), ['Alpha', 'beta', 'gamma']);
  assert.deepEqual(input.map((r) => r.name), before);
});

test('filterRepos by language and case-insensitive text in name or description', () => {
  const repos = [
    repo('react-app', { language: 'JavaScript', description: 'A UI thing' }),
    repo('kernel', { language: 'C', description: 'Operating system core' }),
    repo('notes', { language: null, description: null }),
  ];
  assert.equal(filterRepos(repos, 'all', '').length, 3);
  assert.deepEqual(filterRepos(repos, 'C', '').map((r) => r.name), ['kernel']);
  assert.deepEqual(filterRepos(repos, 'all', 'OPERATING').map((r) => r.name), ['kernel']);
  assert.deepEqual(filterRepos(repos, 'all', 'react').map((r) => r.name), ['react-app']);
  assert.deepEqual(filterRepos(repos, 'JavaScript', 'kernel'), []);
  assert.deepEqual(filterRepos(repos, 'all', '  ui  ').map((r) => r.name), ['react-app']);
});

test('languageBreakdown counts, sorts, ignores null and groups the rest as Other', () => {
  assert.deepEqual(languageBreakdown([]), []);
  assert.deepEqual(languageBreakdown([repo('x')]), []);

  const langs = ['JS', 'JS', 'JS', 'Go', 'Go', 'Rust', 'C', 'Ruby', 'PHP', null];
  const stats = languageBreakdown(langs.map((language, i) => repo(`r${i}`, { language })), 3);
  // ties (C, PHP, Ruby, Rust all = 1) break alphabetically, so the order is deterministic
  assert.deepEqual(stats.map((s) => s.name), ['JS', 'Go', 'C', 'Other']);
  assert.deepEqual(stats.map((s) => s.count), [3, 2, 1, 3]);
  assert.equal(stats[0].percent, 33.3);
  assert.equal(Math.round(stats.reduce((sum, s) => sum + s.percent, 0)), 100);
});

test('formatCount shortens big numbers', () => {
  assert.equal(formatCount(0), '0');
  assert.equal(formatCount(999), '999');
  assert.equal(formatCount(1200), '1.2k');
  assert.equal(formatCount(15000), '15k');
  assert.equal(formatCount(1_250_000), '1.3M');
});

test('normalizeUrl adds https when missing and handles empty', () => {
  assert.equal(normalizeUrl('example.com'), 'https://example.com');
  assert.equal(normalizeUrl('http://a.dev'), 'http://a.dev');
  assert.equal(normalizeUrl('https://a.dev'), 'https://a.dev');
  assert.equal(normalizeUrl(''), null);
  assert.equal(normalizeUrl('   '), null);
  assert.equal(normalizeUrl(null), null);
});

test('timeAgo gives human readable relative time', () => {
  const now = new Date('2026-12-07T12:00:00Z');
  assert.equal(timeAgo('2026-12-07T11:59:40Z', now), 'just now');
  assert.equal(timeAgo('2026-12-07T11:55:00Z', now), '5 min ago');
  assert.equal(timeAgo('2026-12-07T09:00:00Z', now), '3 hours ago');
  assert.equal(timeAgo('2026-12-06T11:00:00Z', now), '1 day ago');
  assert.equal(timeAgo('2026-12-05T12:00:00Z', now), '2 days ago');
  assert.equal(timeAgo('2026-08-01T12:00:00Z', now), '4 months ago');
  assert.equal(timeAgo('2024-11-01T12:00:00Z', now), '2 years ago');
});
