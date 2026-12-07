# The Whiteboard

One question. One tap. See how you stack up.

The Whiteboard is the weekly vote page for JAE's Newsletter, **Dream it. Build it. AI it.** A reader taps one of five answers, sees the tally right away, and can send one sentence about what they need AI to do first. No login, no email needed to vote.

First live question, locked in Jason's wording: **Question of the Week: How do you AI?** It goes in the Sun Nov 29, 2026 issue.

## Why GitHub plus Netlify, not GitHub Pages alone

GitHub Pages is static hosting. A static page cannot share vote tallies across readers, so a Pages-only tally would be fake: every reader would see only their own votes. The honest setup is:

- **GitHub** is the source of truth. The repo holds the front end and the functions.
- **Netlify** hosts the site and runs the shared vote store: Netlify Functions plus Netlify Blobs. Every reader's vote lands in one shared tally.

Nothing here claims a live URL until the site is actually deployed. The URL pattern after deploy is `https://whiteboard-vote.netlify.app` (or whatever name Netlify assigns, or a custom domain later).

## Repo layout

| Path | What it is |
| --- | --- |
| `index.html` | The vote page: question, five big tap targets, results, needs box, teaser, archive |
| `app.js` | Vote once per browser, tally bars, majority/outlier line, needs form, demo fallback |
| `admin.html` / `admin.js` | Admin view: counts, one-sentence needs, switch the live question |
| `styles.css` | Warm cream paper, rust orange accent, serif headline, mobile first |
| `data/questions.json` | The questions: current, next teaser, and the queued next questions |
| `netlify/functions/state.js` | GET the live question and shared counts |
| `netlify/functions/vote.js` | POST one vote to the shared tally |
| `netlify/functions/need.js` | POST one sentence about what the reader needs |
| `netlify/functions/admin.js` | GET full state and needs, POST to switch the live question |
| `netlify/functions/_lib.js` | Shared helpers and the question list the functions use |
| `netlify.toml` | Tells Netlify the publish folder and the functions folder |
| `package.json` | Declares the `@netlify/blobs` dependency Netlify installs |
| `test-server.js` | Local test server only. Serves the files and mirrors the API. Do not deploy it. |

## How it works

1. A reader opens the page. It fetches the live question and shared counts.
2. One tap votes. The vote is saved server-side, and the browser remembers it in localStorage, so a return visit shows results, not a second vote.
3. Results show as tally bars with counts and percents, plus a line like "You picked D. 40% picked D with you." and whether that is the majority or the outlier.
4. Under the results, an optional box asks "What do you need AI to do for you first? Tell me in one sentence." No email. Those sentences are saved server-side for Jason to read in admin.
5. Under that, a teaser: "Next week's question: What do you want AI to do for you first? It lands in the next issue."
6. Past questions and their final tallies live in the archive section.

### If the API is unreachable

If the page is opened as a static file, or the functions are down, the page falls back to a local demo tally stored in that browser only, and it says so on the page: "Demo tally. Shared tally needs the live site." Demo results are never presented as shared results.

### Admin

Open `/admin.html`, enter the admin key, and you see vote counts, every one-sentence need, and a way to switch the live question to the next one. Switching archives the current question with its final tally and starts the new one at zero.

The admin key is the `ADMIN_KEY` environment variable in Netlify. It is never stored in the repo. If it is not set, the admin endpoint answers 503 and says so.

### Known limit, v1

One vote per browser is enforced in the front end. The server cannot prove a browser is new, so a determined reader could vote twice. That is accepted for v1: this is a friendly newsletter tally, not an election.

## Push it to GitHub (on your Mac)

The repo does not exist yet. Run these on your Mac, in Terminal, from the folder that holds this project. Replace `whiteboard-vote` below with the folder name if yours is different.

```bash
cd ~/workspace/whiteboard-vote
git init
git add .
git commit -m "The Whiteboard v1: one-question vote page for the Nov 29 issue"
gh repo create jaes-leads-solutions/whiteboard-vote --public --source=. --remote=origin --push
```

What each step does:

- `git init`, `git add`, `git commit`: makes the first commit locally.
- `gh repo create jaes-leads-solutions/whiteboard-vote --public --source=. --remote=origin --push`: creates the public repo under the `jaes-leads-solutions` org, adds it as `origin`, and pushes. It needs the GitHub CLI (`gh`) logged in on your Mac. If `gh` asks to log in, run `gh auth login` first and sign in as the org account.

After the push, the repo is at `https://github.com/jaes-leads-solutions/whiteboard-vote`.

If you would rather create the repo on github.com first, do that (public, empty, no README), then run:

```bash
cd ~/workspace/whiteboard-vote
git init
git add .
git commit -m "The Whiteboard v1: one-question vote page for the Nov 29 issue"
git remote add origin https://github.com/jaes-leads-solutions/whiteboard-vote.git
git branch -M main
git push -u origin main
```

## Deploy it on Netlify

1. Go to https://app.netlify.com and sign in.
2. Add new site, **Import an existing project**, pick **GitHub**, and choose `jaes-leads-solutions/whiteboard-vote`.
3. Build settings: Netlify reads `netlify.toml`, so leave the defaults it shows. Publish directory is the repo root, functions directory is `netlify/functions`. There is no build command.
4. Before the first deploy, add the admin key: **Site settings, Environment variables, Add a variable**. Name `ADMIN_KEY`, value a long random key you make up (for example, from `openssl rand -hex 24` in Terminal). Keep it private. This is the only secret in the whole setup.
5. Deploy the site. Netlify gives it a URL like `https://whiteboard-vote.netlify.app`. That is the real URL. Use that exact URL in the Nov 29 issue, in place of `[VOTE LINK]`.
6. Check it: open the URL on your phone, vote, reload, and confirm you see results. Then open `/admin.html` on the same URL, enter the key, and confirm you see the vote.

Netlify's free plan covers this. Netlify Blobs storage for a tally this size is free.

## Test it locally first (optional, before pushing)

```bash
cd ~/workspace/whiteboard-vote
node test-server.js
```

Open http://localhost:8137/ in a browser. The test server serves the same pages and the same API paths, with the tally in a local `.test-state.json` file instead of Netlify Blobs. The admin key for local testing is `test-key` (test only, change it with `TEST_ADMIN_KEY=... node test-server.js`).

## The Nov 29 issue link

In the Sun Nov 29 issue, Your Turn section, use the vote-first copy:

> Question of the Week: How do you AI? Vote in one tap here: [VOTE LINK]. You will see the tally right after you vote. Or just hit reply and send me one letter, A, B, C, D, or E. I will share the results next week, and what I will teach next based on what you pick.

Replace `[VOTE LINK]` with the real Netlify URL after deploy. Reply by letter stays as the fallback.

## Open decision

Repo name: `whiteboard-vote` under `jaes-leads-solutions` is the proposal. If Jason wants a different name, change it in the `gh repo create` command and the Netlify import, and the live URL pattern changes with it. Nothing else in the code depends on the repo name.
