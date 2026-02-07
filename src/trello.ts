import { TrelloCard } from "./types";

const TRELLO_API_BASE = "https://api.trello.com/1";

export class TrelloClient {
  private key: string;
  private token: string;

  constructor(key: string, token: string) {
    this.key = key;
    this.token = token;
  }

  async getBoardCards(boardId: string): Promise<TrelloCard[]> {
    const url = new URL(`${TRELLO_API_BASE}/boards/${boardId}/cards`);
    url.searchParams.set("fields", "id,idList,name,desc");
    this.attachAuth(url);

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch Trello cards: ${response.status} ${response.statusText}`);
    }

    const cards = (await response.json()) as TrelloCard[];
    return cards;
  }

  async createCard(params: {
    listId: string;
    name: string;
    desc: string;
  }): Promise<TrelloCard> {
    const url = new URL(`${TRELLO_API_BASE}/cards`);
    url.searchParams.set("idList", params.listId);
    url.searchParams.set("name", params.name);
    url.searchParams.set("desc", params.desc);
    this.attachAuth(url);

    const response = await fetch(url, { method: "POST" });
    if (!response.ok) {
      throw new Error(`Failed to create Trello card: ${response.status} ${response.statusText}`);
    }

    return (await response.json()) as TrelloCard;
  }

  async updateCard(cardId: string, updates: {
    name?: string;
    desc?: string;
    listId?: string;
  }): Promise<TrelloCard> {
    const url = new URL(`${TRELLO_API_BASE}/cards/${cardId}`);
    if (updates.name) {
      url.searchParams.set("name", updates.name);
    }
    if (updates.desc) {
      url.searchParams.set("desc", updates.desc);
    }
    if (updates.listId) {
      url.searchParams.set("idList", updates.listId);
    }
    this.attachAuth(url);

    const response = await fetch(url, { method: "PUT" });
    if (!response.ok) {
      throw new Error(`Failed to update Trello card: ${response.status} ${response.statusText}`);
    }

    return (await response.json()) as TrelloCard;
  }

  async getMyBoards(): Promise<Array<{ id: string; name: string }>> {
    const url = new URL(`${TRELLO_API_BASE}/members/me/boards`);
    url.searchParams.set("fields", "id,name");
    this.attachAuth(url);

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch boards: ${response.status} ${response.statusText}`);
    }

    return (await response.json()) as Array<{ id: string; name: string }>;
  }

  async createBoard(name: string): Promise<{ id: string; name: string }> {
    const url = new URL(`${TRELLO_API_BASE}/boards`);
    url.searchParams.set("name", name);
    url.searchParams.set("defaultLists", "false");
    this.attachAuth(url);

    const response = await fetch(url, { method: "POST" });
    if (!response.ok) {
      throw new Error(`Failed to create board: ${response.status} ${response.statusText}`);
    }

    return (await response.json()) as { id: string; name: string };
  }

  async getBoardLists(boardId: string): Promise<Array<{ id: string; name: string }>> {
    const url = new URL(`${TRELLO_API_BASE}/boards/${boardId}/lists`);
    url.searchParams.set("fields", "id,name");
    this.attachAuth(url);

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch board lists: ${response.status} ${response.statusText}`);
    }

    return (await response.json()) as Array<{ id: string; name: string }>;
  }

  async createList(boardId: string, name: string): Promise<{ id: string; name: string }> {
    const url = new URL(`${TRELLO_API_BASE}/lists`);
    url.searchParams.set("name", name);
    url.searchParams.set("idBoard", boardId);
    this.attachAuth(url);

    const response = await fetch(url, { method: "POST" });
    if (!response.ok) {
      throw new Error(`Failed to create list: ${response.status} ${response.statusText}`);
    }

    return (await response.json()) as { id: string; name: string };
  }

  private attachAuth(url: URL): void {
    url.searchParams.set("key", this.key);
    url.searchParams.set("token", this.token);
  }
}
