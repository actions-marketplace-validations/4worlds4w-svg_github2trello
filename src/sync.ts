import { GitHubClient } from "./github";
import { TrelloClient } from "./trello";
import { RepoConfig, ResolvedBoard, GitHubIssue, TrelloCard, TrelloListIds } from "./types";
import { mapIssueToList } from "./mapper";

const ISSUE_ID_REGEX = /GitHub Issue ID:\s*(\d+)/i;

const STANDARD_LISTS = ["Inbox", "Backlog", "Active", "Blocked", "Done"] as const;

type CardIndex = Map<number, TrelloCard>;

export class SyncEngine {
  private gitHub: GitHubClient;
  private trello: TrelloClient;
  private repos: RepoConfig[];

  constructor(params: { gitHub: GitHubClient; trello: TrelloClient; repos: RepoConfig[] }) {
    this.gitHub = params.gitHub;
    this.trello = params.trello;
    this.repos = params.repos;
  }

  async run(): Promise<void> {
    for (const repo of this.repos) {
      const repoFullName = `${repo.owner}/${repo.repo}`;
      console.log(`Syncing ${repoFullName}...`);

      const board = await this.resolveBoard(repoFullName);
      const cards = await this.trello.getBoardCards(board.boardId);
      const cardIndex = this.buildCardIndex(cards);

      const issues = await this.gitHub.fetchIssues(repo);
      for (const issue of issues) {
        await this.syncIssue(issue, repoFullName, board.lists, cardIndex);
      }
    }
  }

  private async resolveBoard(repoFullName: string): Promise<ResolvedBoard> {
    const boards = await this.trello.getMyBoards();
    const existing = boards.find((b) => b.name === repoFullName);

    let boardId: string;

    if (existing) {
      console.log(`Found existing board "${repoFullName}".`);
      boardId = existing.id;
    } else {
      console.log(`Creating board "${repoFullName}"...`);
      const created = await this.trello.createBoard(repoFullName);
      boardId = created.id;

      for (const listName of STANDARD_LISTS) {
        await this.trello.createList(boardId, listName);
      }
      console.log("Created board with standard lists.");
    }

    const rawLists = await this.trello.getBoardLists(boardId);
    const listsByName = new Map(rawLists.map((l) => [l.name.toLowerCase(), l.id]));

    const lists: TrelloListIds = {
      inbox: listsByName.get("inbox")!,
      backlog: listsByName.get("backlog")!,
      active: listsByName.get("active")!,
      blocked: listsByName.get("blocked")!,
      done: listsByName.get("done")!,
    };

    for (const [key, value] of Object.entries(lists)) {
      if (!value) {
        throw new Error(`Board "${repoFullName}" is missing the "${key}" list.`);
      }
    }

    return { boardId, lists };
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
    repoFullName: string,
    lists: TrelloListIds,
    cardIndex: CardIndex
  ): Promise<void> {
    const listId = mapIssueToList(issue, lists);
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
