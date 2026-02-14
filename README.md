# GitHub to Trello Sync

One-way sync tool that mirrors GitHub issues into Trello boards for visual project tracking. GitHub remains the source of truth while Trello is the visual layer.

The tool **auto-creates a Trello board per repo** with no manual board setup required. Just list the repos you want to track and run it.

## GitHub Action

The easiest way to use this tool is as a GitHub Action.

**Minimal (sync current repo):**

```yaml
- uses: 4worlds4w-svg/github2trello@v1
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
    TRELLO_KEY: ${{ secrets.TRELLO_KEY }}
    TRELLO_TOKEN: ${{ secrets.TRELLO_TOKEN }}
```

**Multiple repos:**

```yaml
- uses: 4worlds4w-svg/github2trello@v1
  with:
    repos: |
      4worlds4w-svg/repo1
      4worlds4w-svg/repo2
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
    TRELLO_KEY: ${{ secrets.TRELLO_KEY }}
    TRELLO_TOKEN: ${{ secrets.TRELLO_TOKEN }}
```

**Full workflow example (run on issue changes + daily schedule):**

```yaml
name: Sync to Trello
on:
  issues:
    types: [opened, edited, closed, reopened, labeled, unlabeled]
  schedule:
    - cron: '0 */6 * * *'
  workflow_dispatch:

jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: 4worlds4w-svg/github2trello@v1
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          TRELLO_KEY: ${{ secrets.TRELLO_KEY }}
          TRELLO_TOKEN: ${{ secrets.TRELLO_TOKEN }}
```

Tokens are passed via `env:` — store them as repository secrets.

## How It Works

1. You list GitHub repos in `src/config.ts` (or pass them via the `repos` input / `REPOS` env var).
2. For each repo, the tool checks if a Trello board named `owner/repo` already exists.
   - If not, it creates the board with 5 lists: **Inbox**, **Backlog**, **Active**, **Blocked**, **Done**.
   - If yes, it reuses the existing board.
3. It fetches all issues from the GitHub repo and syncs them to the Trello board:
   - New issues get a card created.
   - Existing cards get updated if the title, description, or list has changed.
4. Cards are placed into lists based on GitHub issue state and labels:

| Condition | Trello List |
|-----------|-------------|
| Issue is closed | Done |
| Has label `status:active` | Active |
| Has label `status:blocked` | Blocked |
| Has label `status:backlog` | Backlog |
| No status label (default) | Inbox |

5. Each card's description contains the GitHub Issue ID, making syncs **idempotent** — running it multiple times won't create duplicates.

## CLI Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Get your API credentials

You need three tokens in a `.env` file at the project root:

```
GITHUB_TOKEN=your-github-token
TRELLO_KEY=your-trello-key
TRELLO_TOKEN=your-trello-token
```

**GitHub Token:**
1. Go to https://github.com/settings/tokens
2. Generate a new token (classic) with the `repo` scope (for private repos) or `public_repo` scope (for public repos only).

**Trello Key + Token:**
1. Go to https://trello.com/power-ups/admin and create a new Power-Up (or use an existing one).
2. Copy the **API Key** from the Power-Up's API Key page.
3. On that same page, click the link to manually generate a **Token**. Authorize the app when prompted.

### 3. Add your repos

Edit `src/config.ts` and list the repos you want to sync, or set the `REPOS` environment variable:

```bash
REPOS="owner/repo1, owner/repo2" node dist/index.js
```

### Repo access rules

- **Public repos** — any public repo works, no special permissions needed.
- **Private repos** — your `GITHUB_TOKEN` must have access. This means you need to be a collaborator on the repo, or it must be in an organization where your token has the `repo` scope.
- **Other people's repos** — works fine as long as the repo is public. For their private repos, you'd need to be added as a collaborator.

## Running

**Development (auto-restarts on file changes):**

```bash
npm run dev
```

**One-off run:**

```bash
npx ts-node src/index.ts
```

**Production build:**

```bash
npm run build
npm start
```

**Build for GitHub Action:**

```bash
npm run build:action
```

### What to expect on first run

```
Syncing your-username/your-repo...
Creating board "your-username/your-repo"...
Created board with standard lists.
Created card for issue #1 in your-username/your-repo.
Created card for issue #2 in your-username/your-repo.
```

On subsequent runs, existing boards and cards are reused while only changes are synced.

## Project Structure

```
src/
  index.ts    — Entry point, loads env vars and kicks off sync
  config.ts   — Repo config (env vars, Action input, or hardcoded default)
  types.ts    — TypeScript types
  github.ts   — GitHub API client (fetches issues)
  trello.ts   — Trello API client (boards, lists, cards)
  mapper.ts   — Maps issue state/labels to Trello lists
  sync.ts     — Core sync engine (board resolution + issue sync)
action.yml    — GitHub Action metadata
```
