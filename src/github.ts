import { Octokit } from "@octokit/rest";
import { GitHubIssue, RepoConfig } from "./types";

export class GitHubClient {
  private client: Octokit;

  constructor(token: string) {
    this.client = new Octokit({ auth: token });
  }

  async fetchIssues(repo: RepoConfig): Promise<GitHubIssue[]> {
    const issues = await this.client.paginate(this.client.issues.listForRepo, {
      owner: repo.owner,
      repo: repo.repo,
      state: "all",
      per_page: 100
    });

    return issues
      .filter((issue) => !("pull_request" in issue))
      .map((issue) => ({
        id: issue.id,
        number: issue.number,
        title: issue.title,
        htmlUrl: issue.html_url,
        state: issue.state === "closed" ? "closed" : "open",
        labels: issue.labels.map((label) =>
          typeof label === "string" ? { name: label } : { name: label?.name }
        )
      }));
  }
}
