import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { parseRepos, getRepos } from "./config";

describe("parseRepos", () => {
  it("parses a single repo", () => {
    expect(parseRepos("owner/repo")).toEqual([
      { owner: "owner", repo: "repo" },
    ]);
  });

  it("parses comma-separated repos", () => {
    expect(parseRepos("a/b,c/d")).toEqual([
      { owner: "a", repo: "b" },
      { owner: "c", repo: "d" },
    ]);
  });

  it("parses newline-separated repos", () => {
    expect(parseRepos("a/b\nc/d")).toEqual([
      { owner: "a", repo: "b" },
      { owner: "c", repo: "d" },
    ]);
  });

  it("parses mixed comma and newline separated repos", () => {
    expect(parseRepos("a/b,c/d\ne/f")).toEqual([
      { owner: "a", repo: "b" },
      { owner: "c", repo: "d" },
      { owner: "e", repo: "f" },
    ]);
  });

  it("trims whitespace", () => {
    expect(parseRepos("  a/b , c/d  ")).toEqual([
      { owner: "a", repo: "b" },
      { owner: "c", repo: "d" },
    ]);
  });

  it("returns empty array for empty string", () => {
    expect(parseRepos("")).toEqual([]);
  });

  it("returns empty array for whitespace-only string", () => {
    expect(parseRepos("   \n  ")).toEqual([]);
  });

  it('throws on invalid format (no slash)', () => {
    expect(() => parseRepos("not-a-repo")).toThrow(
      'Invalid repo format: "not-a-repo"'
    );
  });

  it('throws on invalid format (leading slash)', () => {
    expect(() => parseRepos("/repo")).toThrow(
      'Invalid repo format: "/repo"'
    );
  });

  it('throws on invalid format (trailing slash)', () => {
    expect(() => parseRepos("owner/")).toThrow(
      'Invalid repo format: "owner/"'
    );
  });

  it('throws on too many slashes', () => {
    expect(() => parseRepos("a/b/c")).toThrow(
      'Invalid repo format: "a/b/c"'
    );
  });
});

describe("getRepos", () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    savedEnv.INPUT_REPOS = process.env.INPUT_REPOS;
    savedEnv.REPOS = process.env.REPOS;
    delete process.env.INPUT_REPOS;
    delete process.env.REPOS;
  });

  afterEach(() => {
    if (savedEnv.INPUT_REPOS === undefined) {
      delete process.env.INPUT_REPOS;
    } else {
      process.env.INPUT_REPOS = savedEnv.INPUT_REPOS;
    }
    if (savedEnv.REPOS === undefined) {
      delete process.env.REPOS;
    } else {
      process.env.REPOS = savedEnv.REPOS;
    }
  });

  it("INPUT_REPOS takes priority over REPOS", () => {
    process.env.INPUT_REPOS = "input/repo";
    process.env.REPOS = "env/repo";
    expect(getRepos()).toEqual([{ owner: "input", repo: "repo" }]);
  });

  it("falls back to REPOS when INPUT_REPOS is not set", () => {
    process.env.REPOS = "env/repo";
    expect(getRepos()).toEqual([{ owner: "env", repo: "repo" }]);
  });

  it("returns DEFAULT_REPOS when neither env var is set", () => {
    const repos = getRepos();
    expect(repos).toEqual([{ owner: "4worlds4w-svg", repo: "github2trello" }]);
  });
});
