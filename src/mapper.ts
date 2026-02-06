import { GitHubIssue, TrelloListIds } from "./types";

const STATUS_LABELS = {
  backlog: "status:backlog",
  active: "status:active",
  blocked: "status:blocked"
} as const;

export function mapIssueToList(issue: GitHubIssue, lists: TrelloListIds): string {
  if (issue.state === "closed") {
    return lists.done;
  }

  const labels = new Set(
    issue.labels
      .map((label) => label.name?.toLowerCase())
      .filter((name): name is string => Boolean(name))
  );

  if (labels.has(STATUS_LABELS.active)) {
    return lists.active;
  }
  if (labels.has(STATUS_LABELS.blocked)) {
    return lists.blocked;
  }
  if (labels.has(STATUS_LABELS.backlog)) {
    return lists.backlog;
  }

  return lists.inbox;
}
