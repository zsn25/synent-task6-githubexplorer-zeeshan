// DevLens — recent searches kept in localStorage (storage is injected so it can be tested).

/**
 * @param {Storage} storage  e.g. window.localStorage
 * @param {string} key
 * @param {number} max       how many usernames to keep
 */
export function createRecent(storage, key = 'devlens:recent', max = 6) {
  const read = () => {
    try {
      const parsed = JSON.parse(storage.getItem(key) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter((u) => typeof u === 'string') : [];
    } catch {
      return [];
    }
  };

  const write = (list) => {
    try {
      storage.setItem(key, JSON.stringify(list));
    } catch {
      // Storage full or blocked (private mode) — recent searches are a nice-to-have.
    }
  };

  return {
    list: read,

    add(username) {
      const lower = username.toLowerCase();
      const next = [username, ...read().filter((u) => u.toLowerCase() !== lower)].slice(0, max);
      write(next);
      return next;
    },

    clear() {
      try {
        storage.removeItem(key);
      } catch {
        // ignore
      }
    },
  };
}
