import { AppConfig, RepoConfig } from "./types";

const DEFAULT_REPOS: RepoConfig[] = [
  { owner: "4worlds4w-svg", repo: "github2trello" }
];

export function parseRepos(input: string): RepoConfig[] {
  return input
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .flatMap((entry) => entry.split(",").map((s) => s.trim()).filter((s) => s.length > 0))
    .map((slug) => {
      const parts = slug.split("/");
      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        throw new Error(`Invalid repo format: "${slug}". Expected "owner/repo".`);
      }
      return { owner: parts[0], repo: parts[1] };
    });
}

export function getRepos(): RepoConfig[] {
  const inputRepos = process.env.INPUT_REPOS;  // Set by GitHub Actions from `with: repos:`
  if (inputRepos) return parseRepos(inputRepos);

  const envRepos = process.env.REPOS;  // For CLI usage: REPOS="owner/repo" node dist/index.js
  if (envRepos) return parseRepos(envRepos);

  return DEFAULT_REPOS;
}

export const config: AppConfig = { repos: getRepos() };
