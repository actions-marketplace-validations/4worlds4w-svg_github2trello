import { describe, it, expect } from "vitest";
import { mapIssueToList } from "./mapper";
import { GitHubIssue, TrelloListIds } from "./types";

const LISTS: TrelloListIds = {
  inbox: "list-inbox",
  backlog: "list-backlog",
  active: "list-active",
  blocked: "list-blocked",
  done: "list-done",
};

function makeIssue(overrides: Partial<GitHubIssue> = {}): GitHubIssue {
  return {
    id: 1,
    number: 1,
    title: "Test issue",
    htmlUrl: "https://github.com/owner/repo/issues/1",
    state: "open",
    labels: [],
    ...overrides,
  };
}

describe("mapIssueToList", () => {
  it("returns Done for closed issue", () => {
    const issue = makeIssue({ state: "closed" });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.done);
  });

  it("closed wins over any label", () => {
    const issue = makeIssue({
      state: "closed",
      labels: [{ name: "status:active" }],
    });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.done);
  });

  it("returns Active for open issue with status:active label", () => {
    const issue = makeIssue({ labels: [{ name: "status:active" }] });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.active);
  });

  it("returns Blocked for open issue with status:blocked label", () => {
    const issue = makeIssue({ labels: [{ name: "status:blocked" }] });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.blocked);
  });

  it("returns Backlog for open issue with status:backlog label", () => {
    const issue = makeIssue({ labels: [{ name: "status:backlog" }] });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.backlog);
  });

  it("returns Inbox for open issue with no labels", () => {
    const issue = makeIssue();
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.inbox);
  });

  it("returns Inbox for open issue with unrelated label", () => {
    const issue = makeIssue({ labels: [{ name: "bug" }] });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.inbox);
  });

  it("is case-insensitive for labels", () => {
    const issue = makeIssue({ labels: [{ name: "Status:Active" }] });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.active);
  });

  it("active has priority over blocked and backlog", () => {
    const issue = makeIssue({
      labels: [
        { name: "status:backlog" },
        { name: "status:blocked" },
        { name: "status:active" },
      ],
    });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.active);
  });

  it("blocked has priority over backlog", () => {
    const issue = makeIssue({
      labels: [{ name: "status:backlog" }, { name: "status:blocked" }],
    });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.blocked);
  });

  it("safely ignores null label names", () => {
    const issue = makeIssue({
      labels: [{ name: null }, { name: "status:active" }],
    });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.active);
  });

  it("safely ignores undefined label names", () => {
    const issue = makeIssue({
      labels: [{ name: undefined }, { name: "status:blocked" }],
    });
    expect(mapIssueToList(issue, LISTS)).toBe(LISTS.blocked);
  });
});
