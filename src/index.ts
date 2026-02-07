import "dotenv/config";
import { config } from "./config";
import { GitHubClient } from "./github";
import { TrelloClient } from "./trello";
import { SyncEngine } from "./sync";

const isGitHubActions = !!process.env.GITHUB_ACTIONS;

function setFailed(message: string): void {
  if (isGitHubActions) {
    console.log(`::error::${message}`);
  }
  console.error("Sync failed:", message);
  process.exitCode = 1;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function main(): Promise<void> {
  const gitHubToken = requireEnv("GITHUB_TOKEN");
  const trelloKey = requireEnv("TRELLO_KEY");
  const trelloToken = requireEnv("TRELLO_TOKEN");

  const gitHub = new GitHubClient(gitHubToken);
  const trello = new TrelloClient(trelloKey, trelloToken);

  const syncEngine = new SyncEngine({ gitHub, trello, repos: config.repos });
  await syncEngine.run();
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  setFailed(message);
});
