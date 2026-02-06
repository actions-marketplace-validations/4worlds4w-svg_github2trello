import { AppConfig } from "./types";

export const config: AppConfig = {
  repos: [
    {
      owner: "your-org",
      repo: "your-repo"
    }
  ],
  trello: {
    boardId: "your-trello-board-id",
    lists: {
      inbox: "your-inbox-list-id",
      backlog: "your-backlog-list-id",
      active: "your-active-list-id",
      blocked: "your-blocked-list-id",
      done: "your-done-list-id"
    }
  }
};
