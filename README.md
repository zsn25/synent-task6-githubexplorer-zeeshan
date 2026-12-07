# DevLens — GitHub Profile Explorer

> **Synent Technologies Web Development Internship · Task 6 (Intermediate level: API integration)**
> Search any GitHub username to explore their profile, repositories and top languages. It uses live data from the GitHub REST API, fetched with plain JavaScript.

**🔗 Live demo:** https://synent-task6-githubexplorer-zeeshan.vercel.app · Try a shareable link: [?user=torvalds](https://synent-task6-githubexplorer-zeeshan.vercel.app/?user=torvalds)

![DevLens desktop view](screenshots/desktop.png)

## ✨ Features

- **Live data with the Fetch API.** The user profile and up to 100 repositories are fetched **in parallel** (`Promise.all`).
- **Profile card:**
  - Avatar, name, bio, and repo / follower / following counts (e.g. `334k`).
  - Company, location, blog link and join date.
  - Empty fields are hidden, so you never see "null".
- **Repository explorer:**
  - Sort by **most stars**, **recently updated** or **name**.
  - Filter by **language**, plus live text search on the name or description.
  - Each card shows the language, ⭐ stars, forks, a "Fork"/"Archived" badge and "Updated 3 days ago".
- **Top-languages chart:** a stacked bar plus a legend, built with pure CSS (no chart library).
- **Loading state:** skeleton cards with a shimmer effect, and the button shows "Searching…".
- **Error handling.** Every failure gets a clear message, and Retry where it makes sense:

  | Situation | What the user sees |
  |---|---|
  | Empty / invalid username | Inline hint, **no API call is made** |
  | User doesn't exist (404) | "No GitHub user named …" |
  | Rate limit hit (403/429) | "Try again after 14:05" (read from GitHub's reset header) |
  | Offline / network error | "You seem to be offline…" + Retry |
  | GitHub server error | "GitHub is having trouble…" + Retry |

- **Recent searches.** The last 6 searches are saved in `localStorage` as clickable chips, with a "Clear" option.
- **Shareable links.** `?user=octocat` opens that profile directly, and the browser Back/Forward buttons move between searched users.
- **Smart caching.** Responses are cached in `sessionStorage` for 10 minutes, to save GitHub's 60 requests/hour limit.
- **Race-safe.** If you search A and then quickly B, only B's result is shown.
- **Secure rendering.** API text (bios, descriptions) is inserted with `textContent`, never `innerHTML`, so there is no XSS.
- **Accessible and responsive.**
  - `aria-live` result region, labelled controls and visible focus outlines.
  - Respects reduced motion.
  - Works from 360 px phones to desktops.

## 📱 Screenshots

| Mobile | Error state |
|---|---|
| ![Mobile view](screenshots/mobile.jpg) | ![User not found](screenshots/error.jpg) |

## 🛠 Tech used

- HTML5, CSS3 (Grid, Flexbox, custom properties) and vanilla JavaScript (ES modules)
- [GitHub REST API](https://docs.github.com/en/rest): `GET /users/{user}` and `GET /users/{user}/repos`
- Unit tests with Node's built-in test runner (`node --test`). There are zero dependencies.
- Hosted on Vercel as a static site

## 🧪 Tests

The logic and the API layer are unit-tested: 24 tests covering username validation, sorting, filtering, language stats, number/date formatting, recent searches, and every API error path including the cache.

```bash
npm test
# or: node --test "tests/*.test.js"
```

## 📁 Folder structure

```
synent-task6-githubexplorer-zeeshan/
├── index.html          # layout: search form, results region
├── css/styles.css      # theme tokens, layout, cards, skeleton, states
├── js/
│   ├── app.js          # entry: search flow, race guard, recent searches, URL state
│   ├── api.js          # GitHub client: fetch, typed GitHubError, session cache
│   ├── logic.js        # pure helpers: validate, sort, filter, language stats, formatting
│   ├── storage.js      # recent searches (localStorage)
│   └── ui.js           # DOM rendering (profile, languages, repos, loading, errors)
├── tests/              # node --test unit tests
└── screenshots/
```

## ▶️ Run locally

No build step is needed, but ES modules must be served over HTTP (not opened as `file://`).

```bash
git clone https://github.com/zsn25/synent-task6-githubexplorer-zeeshan.git
cd synent-task6-githubexplorer-zeeshan
npx serve .            # or: python -m http.server 8000
```

## ⚠️ Limits

- Unauthenticated GitHub API: **60 requests/hour per IP**. One search uses 2 requests, and repeat searches are served from the cache.
- Up to **100 repositories** per user are shown (one API page).

## 👤 Author

**Zeeshan Anjum**: built for the Synent Technologies Web Development Internship.

`#internship #webdevelopment #learning #technology`
