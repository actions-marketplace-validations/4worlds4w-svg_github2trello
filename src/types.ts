export type RepoConfig = {
  owner: string;
  repo: string;
};

export type TrelloListIds = {
  inbox: string;
  backlog: string;
  active: string;
  blocked: string;
  done: string;
};

export type AppConfig = {
  repos: RepoConfig[];
};

export type ResolvedBoard = {
  boardId: string;
  lists: TrelloListIds;
};

export type GitHubIssue = {
  id: number;
  number: number;
  title: string;
  htmlUrl: string;
  state: "open" | "closed";
  labels: Array<{ name?: string | null }>;
};

export type TrelloCard = {
  id: string;
  idList: string;
  name: string;
  desc: string;
};
