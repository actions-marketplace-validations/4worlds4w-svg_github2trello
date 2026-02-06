# GitHub to Trello Sync

One-way sync tool that mirrors GitHub Issues into Trello for execution tracking. GitHub remains the source of truth; Trello is the visual layer.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file:

```bash
GITHUB_TOKEN=your-github-token
TRELLO_KEY=your-trello-key
TRELLO_TOKEN=your-trello-token
```

3. Update `src/config.ts` with your GitHub repos and Trello board/list IDs.

## Run

```bash
npm run dev
```

## Behavior

- Syncs open and closed issues for each configured repo.
- Closed issues map to the Trello `done` list.
- Status labels (`status:active`, `status:blocked`, `status:backlog`) map to their respective lists.
- Issues without status labels map to `inbox`.
- Idempotent: cards are created/updated based on GitHub Issue ID in the description.
