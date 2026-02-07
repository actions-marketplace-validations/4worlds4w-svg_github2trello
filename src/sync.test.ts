import { describe, it, expect, vi, beforeEach } from "vitest";
import { SyncEngine } from "./sync";
import type { GitHubClient } from "./github";
import type { TrelloClient } from "./trello";
import type { GitHubIssue, TrelloCard, RepoConfig } from "./types";

// Helpers

function makeIssue(overrides: Partial<GitHubIssue> = {}): GitHubIssue {
  return {
    id: 100,
    number: 1,
    title: "Test issue",
    htmlUrl: "https://github.com/owner/repo/issues/1",
    state: "open",
    labels: [],
    ...overrides,
  };
}

function makeCard(overrides: Partial<TrelloCard> = {}): TrelloCard {
  return {
    id: "card-1",
    idList: "list-inbox",
    name: "Test issue",
    desc: "GitHub Issue ID: 100\nRepo: owner/repo\nURL: https://github.com/owner/repo/issues/1",
    ...overrides,
  };
}

const STANDARD_LISTS = [
  { id: "list-inbox", name: "Inbox" },
  { id: "list-backlog", name: "Backlog" },
  { id: "list-active", name: "Active" },
  { id: "list-blocked", name: "Blocked" },
  { id: "list-done", name: "Done" },
];

const REPO: RepoConfig = { owner: "owner", repo: "repo" };

function createMocks() {
  const gitHub = {
    fetchIssues: vi.fn<GitHubClient["fetchIssues"]>().mockResolvedValue([]),
  } as unknown as GitHubClient;

  const trello = {
    getMyBoards: vi.fn<TrelloClient["getMyBoards"]>().mockResolvedValue([]),
    createBoard: vi.fn<TrelloClient["createBoard"]>().mockResolvedValue({ id: "board-1", name: "owner/repo" }),
    getBoardLists: vi.fn<TrelloClient["getBoardLists"]>().mockResolvedValue(STANDARD_LISTS),
    getBoardCards: vi.fn<TrelloClient["getBoardCards"]>().mockResolvedValue([]),
    createList: vi.fn<TrelloClient["createList"]>().mockResolvedValue({ id: "new-list", name: "List" }),
    createCard: vi.fn<TrelloClient["createCard"]>().mockImplementation(async (params) => ({
      id: "new-card",
      idList: params.listId,
      name: params.name,
      desc: params.desc,
    })),
    updateCard: vi.fn<TrelloClient["updateCard"]>().mockImplementation(async (cardId, updates) => ({
      id: cardId,
      idList: updates.listId ?? "list-inbox",
      name: updates.name ?? "card",
      desc: updates.desc ?? "",
    })),
  } as unknown as TrelloClient;

  return { gitHub, trello };
}

describe("SyncEngine", () => {
  let gitHub: GitHubClient;
  let trello: TrelloClient;

  beforeEach(() => {
    const mocks = createMocks();
    gitHub = mocks.gitHub;
    trello = mocks.trello;
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  describe("board resolution", () => {
    it("creates a new board with 5 standard lists when none exists", async () => {
      vi.mocked(trello.getMyBoards).mockResolvedValue([]);
      vi.mocked(gitHub.fetchIssues).mockResolvedValue([]);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await engine.run();

      expect(trello.createBoard).toHaveBeenCalledWith("owner/repo");
      expect(trello.createList).toHaveBeenCalledTimes(5);
      expect(trello.createList).toHaveBeenCalledWith("board-1", "Inbox");
      expect(trello.createList).toHaveBeenCalledWith("board-1", "Backlog");
      expect(trello.createList).toHaveBeenCalledWith("board-1", "Active");
      expect(trello.createList).toHaveBeenCalledWith("board-1", "Blocked");
      expect(trello.createList).toHaveBeenCalledWith("board-1", "Done");
    });

    it("reuses an existing board without creating lists", async () => {
      vi.mocked(trello.getMyBoards).mockResolvedValue([
        { id: "existing-board", name: "owner/repo" },
      ]);
      vi.mocked(trello.getBoardLists).mockResolvedValue(STANDARD_LISTS);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await engine.run();

      expect(trello.createBoard).not.toHaveBeenCalled();
      expect(trello.createList).not.toHaveBeenCalled();
    });

    it("throws when board is missing a required list", async () => {
      vi.mocked(trello.getMyBoards).mockResolvedValue([
        { id: "existing-board", name: "owner/repo" },
      ]);
      vi.mocked(trello.getBoardLists).mockResolvedValue([
        { id: "list-inbox", name: "Inbox" },
        // Missing Backlog, Active, Blocked, Done
      ]);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await expect(engine.run()).rejects.toThrow('missing the "backlog" list');
    });
  });

  describe("card syncing", () => {
    beforeEach(() => {
      vi.mocked(trello.getMyBoards).mockResolvedValue([
        { id: "board-1", name: "owner/repo" },
      ]);
      vi.mocked(trello.getBoardLists).mockResolvedValue(STANDARD_LISTS);
    });

    it("creates a new card for an unseen issue", async () => {
      const issue = makeIssue();
      vi.mocked(gitHub.fetchIssues).mockResolvedValue([issue]);
      vi.mocked(trello.getBoardCards).mockResolvedValue([]);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await engine.run();

      expect(trello.createCard).toHaveBeenCalledWith({
        listId: "list-inbox",
        name: "Test issue",
        desc: expect.stringContaining("GitHub Issue ID: 100"),
      });
    });

    it("updates card when title changed", async () => {
      const issue = makeIssue({ title: "Updated title" });
      const card = makeCard();
      vi.mocked(gitHub.fetchIssues).mockResolvedValue([issue]);
      vi.mocked(trello.getBoardCards).mockResolvedValue([card]);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await engine.run();

      expect(trello.updateCard).toHaveBeenCalledWith("card-1", expect.objectContaining({
        name: "Updated title",
      }));
    });

    it("updates card when list changed (issue closed)", async () => {
      const issue = makeIssue({ state: "closed" });
      const card = makeCard({ idList: "list-inbox" });
      vi.mocked(gitHub.fetchIssues).mockResolvedValue([issue]);
      vi.mocked(trello.getBoardCards).mockResolvedValue([card]);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await engine.run();

      expect(trello.updateCard).toHaveBeenCalledWith("card-1", expect.objectContaining({
        listId: "list-done",
      }));
    });

    it("skips update when nothing changed", async () => {
      const issue = makeIssue();
      const card = makeCard();
      vi.mocked(gitHub.fetchIssues).mockResolvedValue([issue]);
      vi.mocked(trello.getBoardCards).mockResolvedValue([card]);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await engine.run();

      expect(trello.createCard).not.toHaveBeenCalled();
      expect(trello.updateCard).not.toHaveBeenCalled();
    });

    it("handles duplicate cards (warns and uses first)", async () => {
      const issue = makeIssue();
      const card1 = makeCard({ id: "card-first" });
      const card2 = makeCard({ id: "card-dupe", name: "Different name" });
      vi.mocked(gitHub.fetchIssues).mockResolvedValue([issue]);
      vi.mocked(trello.getBoardCards).mockResolvedValue([card1, card2]);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await engine.run();

      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining("Duplicate Trello card detected for issue 100")
      );
      // Should not create a new card (the first card matches)
      expect(trello.createCard).not.toHaveBeenCalled();
    });
  });

  describe("card index", () => {
    beforeEach(() => {
      vi.mocked(trello.getMyBoards).mockResolvedValue([
        { id: "board-1", name: "owner/repo" },
      ]);
      vi.mocked(trello.getBoardLists).mockResolvedValue(STANDARD_LISTS);
    });

    it("correctly extracts issue IDs from descriptions", async () => {
      const issue = makeIssue({ id: 42 });
      const card = makeCard({
        desc: "GitHub Issue ID: 42\nRepo: owner/repo\nURL: https://github.com/owner/repo/issues/1",
      });
      vi.mocked(gitHub.fetchIssues).mockResolvedValue([issue]);
      vi.mocked(trello.getBoardCards).mockResolvedValue([card]);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await engine.run();

      // Card matches issue, so no create should happen
      expect(trello.createCard).not.toHaveBeenCalled();
    });

    it("ignores cards without issue IDs", async () => {
      const issue = makeIssue({ id: 99 });
      const card = makeCard({ desc: "Some random card with no ID" });
      vi.mocked(gitHub.fetchIssues).mockResolvedValue([issue]);
      vi.mocked(trello.getBoardCards).mockResolvedValue([card]);

      const engine = new SyncEngine({ gitHub, trello, repos: [REPO] });
      await engine.run();

      // Issue 99 has no matching card, so a new one should be created
      expect(trello.createCard).toHaveBeenCalledWith(
        expect.objectContaining({
          desc: expect.stringContaining("GitHub Issue ID: 99"),
        })
      );
    });
  });
});
