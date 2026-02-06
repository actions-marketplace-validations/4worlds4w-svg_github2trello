import { GitHubClient } from "./github";
import { TrelloClient } from "./trello";
import { AppConfig, GitHubIssue, TrelloCard } from "./types";
import { mapIssueToList } from "./mapper";

const ISSUE_ID_REGEX = /GitHub Issue ID:\s*(\d+)/i;

type CardIndex = Map<number, TrelloCard>;

export class SyncEngine {
  private gitHub: GitHubClient;
  private trello: TrelloClient;
  private config: AppConfig;

  constructor(params: { gitHub: GitHubClient; trello: TrelloClient; config: AppConfig }) {
    this.gitHub = params.gitHub;
    this.trello = params.trello;
    this.config = params.config;
  }

  async run(): Promise<void> {
    const cards = await this.trello.getBoardCards(this.config.trello.boardId);
    const cardIndex = this.buildCardIndex(cards);

    for (const repo of this.config.repos) {
      console.log(`Syncing ${repo.owner}/${repo.repo}...`);
      const issues = await this.gitHub.fetchIssues(repo);
      for (const issue of issues) {
        await this.syncIssue(issue, repo.owner, repo.repo, cardIndex);
      }
    }
  }

  private buildCardIndex(cards: TrelloCard[]): CardIndex {
    const index = new Map<number, TrelloCard>();
    for (const card of cards) {
      const issueId = this.extractIssueId(card.desc);
      if (issueId) {
        if (!index.has(issueId)) {
          index.set(issueId, card);
        } else {
          console.warn(`Duplicate Trello card detected for issue ${issueId}: ${card.id}`);
        }
      }
    }
    return index;
  }

  private extractIssueId(desc: string): number | null {
    const match = ISSUE_ID_REGEX.exec(desc);
    if (!match) {
      return null;
    }
    const id = Number(match[1]);
    return Number.isNaN(id) ? null : id;
  }

  private buildDescription(issue: GitHubIssue, repoFullName: string): string {
    return [
      `GitHub Issue ID: ${issue.id}`,
      `Repo: ${repoFullName}`,
      `URL: ${issue.htmlUrl}`
    ].join("\n");
  }

  private async syncIssue(
    issue: GitHubIssue,
    owner: string,
    repo: string,
    cardIndex: CardIndex
  ): Promise<void> {
    const repoFullName = `${owner}/${repo}`;
    const listId = mapIssueToList(issue, this.config.trello.lists);
    const description = this.buildDescription(issue, repoFullName);
    const existing = cardIndex.get(issue.id);

    if (!existing) {
      const created = await this.trello.createCard({
        listId,
        name: issue.title,
        desc: description
      });
      cardIndex.set(issue.id, created);
      console.log(`Created card for issue #${issue.number} in ${repoFullName}.`);
      return;
    }

    const updates: { name?: string; desc?: string; listId?: string } = {};
    if (existing.name !== issue.title) {
      updates.name = issue.title;
    }
    if (existing.desc !== description) {
      updates.desc = description;
    }
    if (existing.idList !== listId) {
      updates.listId = listId;
    }

    if (Object.keys(updates).length > 0) {
      await this.trello.updateCard(existing.id, updates);
      console.log(`Updated card for issue #${issue.number} in ${repoFullName}.`);
    }
  }
}
