import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRecent } from '../js/storage.js';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

test('recent searches: most recent first, de-duplicated case-insensitively', () => {
  const recent = createRecent(memoryStorage());
  recent.add('octocat');
  recent.add('torvalds');
  recent.add('OctoCat');
  assert.deepEqual(recent.list(), ['OctoCat', 'torvalds']);
});

test('recent searches are capped at max', () => {
  const recent = createRecent(memoryStorage(), 'k', 3);
  ['a', 'b', 'c', 'd'].forEach((u) => recent.add(u));
  assert.deepEqual(recent.list(), ['d', 'c', 'b']);
});

test('recent searches persist in storage and clear() empties them', () => {
  const storage = memoryStorage();
  createRecent(storage).add('gaearon');
  assert.deepEqual(createRecent(storage).list(), ['gaearon']);
  createRecent(storage).clear();
  assert.deepEqual(createRecent(storage).list(), []);
});

test('corrupt or non-array JSON in storage gives an empty list', () => {
  assert.deepEqual(createRecent(memoryStorage({ 'devlens:recent': '{bad json' })).list(), []);
  assert.deepEqual(createRecent(memoryStorage({ 'devlens:recent': '{"a":1}' })).list(), []);
});

test('storage that throws (e.g. private mode) does not break the app', () => {
  const broken = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('denied');
    },
    removeItem: () => {
      throw new Error('denied');
    },
  };
  const recent = createRecent(broken);
  assert.deepEqual(recent.add('octocat'), ['octocat']);
  assert.deepEqual(recent.list(), []);
});
