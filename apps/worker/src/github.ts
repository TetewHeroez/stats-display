import {
  calculateRank,
  getLanguageColor,
} from "@stats-organization/github-readme-stats-core/renderers";
import type {
  GistCardData,
  RepositoryData,
  StatsData,
  TopLangData,
} from "@stats-organization/github-readme-stats-core/renderers";

import { RequestError } from "./http.js";

const API_URL = "https://api.github.com";
const MAX_GIST_PAGES = 5;
const REPO_PAGE_SIZE = 30;
const LANGUAGE_BATCH_SIZE = 4;
const REPO_NAME = /^(?!\.{1,2}$)[\w.-]{1,100}$/;
const DAY = 24 * 60 * 60 * 1000;
const PUBLIC_CONTRIBUTED_REPOSITORIES = `
  query PublicContributedRepositories($login: String!) {
    user(login: $login) {
      repositoriesContributedTo(
        first: 1
        privacy: PUBLIC
        includeUserRepositories: false
        contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]
      ) {
        totalCount
      }
    }
  }
`;
const PUBLIC_LANGUAGES = `
  query PublicLanguages($login: String!) {
    user(login: $login) {
      repositories(
        first: ${REPO_PAGE_SIZE}
        ownerAffiliations: [OWNER]
        privacy: PUBLIC
        orderBy: {field: PUSHED_AT, direction: DESC}
      ) {
        nodes {
          isFork
          visibility
          owner { login }
          languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
            edges { size node { name } }
          }
        }
      }
    }
  }
`;
const PUBLIC_GIST_COUNTS = `
  query PublicGistCounts($login: String!, $id: String!) {
    user(login: $login) {
      gist(name: $id) {
        name
        isPublic
        owner { login }
        stargazerCount
        forks(first: 1) { totalCount }
      }
    }
  }
`;

interface PublicGitHubSource {
  username: string;
  token: string | undefined;
}

function githubUnavailable(): RequestError {
  return new RequestError(
    503,
    "Public GitHub data is temporarily unavailable.",
  );
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw githubUnavailable();
  }
  return value as Record<string, unknown>;
}

function count(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw githubUnavailable();
  }
  return value;
}

function publicText(value: unknown, length: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  // Upstream preserves numeric entities. Treat entity-like input from GitHub as text.
  return value
    .slice(0, length)
    .toWellFormed()
    .replace(/[\p{Cc}\uFFFE\uFFFF]/gu, " ")
    .replaceAll("&#", "＆#")
    .replaceAll("<#", "＜#")
    .replaceAll(">#", "＞#");
}

async function githubRead(
  source: PublicGitHubSource,
  path: string,
  query?: Record<string, string>,
) {
  const url = new URL(path, API_URL);
  url.search = new URLSearchParams(query).toString();
  try {
    return await fetch(url, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "stats-display",
        ...(source.token ? { Authorization: `Bearer ${source.token}` } : {}),
      },
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    console.warn("GitHub REST connection failed", {
      reason:
        error instanceof Error && error.name === "TimeoutError"
          ? "timeout"
          : "transport",
    });
    throw githubUnavailable();
  }
}

async function readJson(response: Response): Promise<unknown> {
  if (!response.ok) {
    const remainingHeader = response.headers.get("X-RateLimit-Remaining");
    const remaining =
      remainingHeader !== null && /^\d{1,8}$/.test(remainingHeader)
        ? Number(remainingHeader)
        : null;
    const retryAfter = response.headers.get("Retry-After");
    console.warn("GitHub REST request was rejected", {
      status: response.status,
      rateLimitRemaining: remaining,
      hasGitHubRequestId: response.headers.has("X-GitHub-Request-Id"),
    });
    await response.body?.cancel();
    if (
      response.status === 429 ||
      (response.status === 403 && (remaining === 0 || retryAfter !== null))
    ) {
      const reset =
        remaining === 0 ? response.headers.get("X-RateLimit-Reset") : null;
      const delay =
        retryAfter !== null && /^\d{1,8}$/.test(retryAfter)
          ? Number(retryAfter)
          : reset !== null && /^\d{1,12}$/.test(reset)
            ? Number(reset) - Math.floor(Date.now() / 1000)
            : 60;
      throw new RequestError(
        503,
        "Public GitHub API rate limit reached.",
        Math.max(1, delay),
      );
    }
    throw githubUnavailable();
  }
  try {
    return (await response.json()) as unknown;
  } catch {
    console.warn("GitHub REST returned unreadable JSON");
    throw githubUnavailable();
  }
}

function isOwnedPublicRepo(
  repo: Record<string, unknown>,
  username: string,
): repo is Record<string, unknown> & { name: string } {
  const owner = repo["owner"];
  return (
    repo["private"] === false &&
    repo["visibility"] === "public" &&
    typeof owner === "object" &&
    owner !== null &&
    "login" in owner &&
    typeof owner.login === "string" &&
    owner.login.toLowerCase() === username &&
    typeof repo["name"] === "string" &&
    REPO_NAME.test(repo["name"])
  );
}

async function publicRepositories(source: PublicGitHubSource) {
  const { username } = source;
  const response = await githubRead(source, `/users/${username}/repos`, {
    type: "owner",
    per_page: String(REPO_PAGE_SIZE),
    sort: "pushed",
    direction: "desc",
  });
  const data = await readJson(response);
  if (!Array.isArray(data) || data.length > REPO_PAGE_SIZE) {
    throw githubUnavailable();
  }
  return {
    repos: data.map(record).filter((repo) => isOwnedPublicRepo(repo, username)),
    complete: !response.headers.get("Link")?.includes('rel="next"'),
  };
}

async function searchCount(
  source: PublicGitHubSource,
  resource: "issues" | "commits",
  query: string,
) {
  const response = await githubRead(source, `/search/${resource}`, {
    q: query,
    per_page: "1",
  });
  const data = record(await readJson(response));
  if (data["incomplete_results"] !== false) {
    throw githubUnavailable();
  }
  return count(data["total_count"]);
}

async function githubGraphqlUser(
  source: PublicGitHubSource,
  query: string,
  variables: Record<string, string> = {},
): Promise<Record<string, unknown> | undefined> {
  if (!source.token) {
    return undefined;
  }
  try {
    const response = await fetch(`${API_URL}/graphql`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${source.token}`,
        "Content-Type": "application/json",
        "User-Agent": "stats-display",
      },
      body: JSON.stringify({
        query,
        variables: { ...variables, login: source.username },
      }),
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return undefined;
    }
    const result = record(await response.json());
    if (Object.hasOwn(result, "errors")) {
      return undefined;
    }
    return record(record(result["data"])["user"]);
  } catch {
    return undefined;
  }
}

async function publicContributedRepositories(source: PublicGitHubSource) {
  const user = await githubGraphqlUser(source, PUBLIC_CONTRIBUTED_REPOSITORIES);
  try {
    return (
      user && count(record(user["repositoriesContributedTo"])["totalCount"])
    );
  } catch {
    return undefined;
  }
}

async function publicFollowers(source: PublicGitHubSource): Promise<number> {
  const response = await githubRead(source, `/users/${source.username}`);
  return count(record(await readJson(response))["followers"]);
}

export async function publicStats(
  source: PublicGitHubSource,
  options: {
    displayName: string;
    allCommits: boolean;
    year: number | undefined;
    showMerged: boolean;
    showContributedRepositories: boolean;
    showReviewed: boolean;
    includeRank: boolean;
  },
): Promise<{ stats: StatsData; unavailable: Set<string> }> {
  const { username } = source;
  const author = `author:${username} is:public`;
  const date =
    options.year === undefined
      ? `>=${new Date(Date.now() - 365 * DAY).toISOString().slice(0, 10)}`
      : `${options.year}-01-01..${options.year}-12-31`;
  const [
    repos,
    commits,
    prs,
    issues,
    merged,
    contributedTo,
    reviewed,
    followers,
  ] = await Promise.all([
    publicRepositories(source),
    searchCount(
      source,
      "commits",
      options.allCommits ? author : `${author} author-date:${date}`,
    ),
    searchCount(source, "issues", `${author} is:pr`),
    searchCount(source, "issues", `${author} is:issue`),
    options.showMerged
      ? searchCount(source, "issues", `${author} is:pr is:merged`)
      : 0,
    options.showContributedRepositories
      ? publicContributedRepositories(source)
      : undefined,
    options.includeRank || options.showReviewed
      ? searchCount(
          source,
          "issues",
          `reviewed-by:${username} -author:${username} is:pr is:public`,
        ).catch(() => undefined)
      : undefined,
    options.includeRank
      ? publicFollowers(source).catch(() => undefined)
      : undefined,
  ]);

  const totalStars = repos.repos.reduce(
    (sum, repo) => sum + count(repo["stargazers_count"]),
    0,
  );
  const rank =
    repos.complete && reviewed !== undefined && followers !== undefined
      ? calculateRank({
          all_commits: options.allCommits,
          commits,
          prs,
          issues,
          // Public search counts distinct PRs reviewed, rather than review events.
          reviews: reviewed,
          repos: repos.repos.length,
          stars: totalStars,
          followers,
        })
      : undefined;
  const unavailable = new Set([
    "contributions",
    "all_time_contribs",
    "reviews",
    "discussions_started",
    "discussions_answered",
    "prs_commented",
    "issues_commented",
  ]);
  if (rank === undefined) {
    unavailable.add("rank");
  }
  if (reviewed === undefined) {
    unavailable.add("prs_reviewed");
  }
  if (contributedTo === undefined) {
    unavailable.add("contribs");
  }
  if (!repos.complete) {
    unavailable.add("stars");
  }
  if (merged > prs) {
    unavailable.add("prs_merged_percentage");
  }
  return {
    unavailable,
    stats: {
      name: options.displayName,
      totalStars,
      totalCommits: commits,
      totalPRs: prs,
      totalIssues: issues,
      totalPRsAuthored: prs,
      totalIssuesAuthored: issues,
      totalPRsMerged: merged,
      mergedPRsPercentage: prs ? (merged / prs) * 100 : 0,
      contributedTo: contributedTo ?? 0,
      // These fields are unavailable from the selected public REST sources.
      totalReviews: 0,
      totalDiscussionsStarted: 0,
      totalDiscussionsAnswered: 0,
      allTimeContributedTo: 0,
      totalPRsCommented: 0,
      totalPRsReviewed: reviewed ?? 0,
      totalIssuesCommented: 0,
      totalContributions: 0,
      rank: rank ?? { level: "", percentile: 100 },
    },
  };
}

async function repoLanguages(source: PublicGitHubSource, name: string) {
  const response = await githubRead(
    source,
    `/repos/${source.username}/${name}/languages`,
  );
  const languages = record(await readJson(response));
  return Object.entries(languages)
    .map(
      ([language, bytes]) =>
        [publicText(language, 64) ?? "", count(bytes)] as const,
    )
    .filter(([language, bytes]) => language.length > 0 && bytes > 0)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10);
}

async function graphqlLanguages(source: PublicGitHubSource) {
  const user = await githubGraphqlUser(source, PUBLIC_LANGUAGES);
  if (!user) {
    return undefined;
  }
  try {
    const nodes: unknown = record(user["repositories"])["nodes"];
    if (!Array.isArray(nodes) || nodes.length > REPO_PAGE_SIZE) {
      return undefined;
    }
    return nodes.map((node: unknown) => {
      const repo = record(node);
      const login = record(repo["owner"])["login"];
      if (
        repo["isFork"] !== false ||
        repo["visibility"] !== "PUBLIC" ||
        typeof login !== "string" ||
        login.toLowerCase() !== source.username ||
        repo["languages"] === null
      ) {
        return [];
      }
      const edges: unknown = record(repo["languages"])["edges"];
      if (!Array.isArray(edges) || edges.length > 10) {
        throw githubUnavailable();
      }
      return edges
        .map((value: unknown) => {
          const edge = record(value);
          const name = publicText(record(edge["node"])["name"], 64) ?? "";
          return [name, count(edge["size"])] as const;
        })
        .filter(([name, size]) => name.length > 0 && size > 0);
    });
  } catch {
    return undefined;
  }
}

export async function publicLanguages(
  source: PublicGitHubSource,
  sizeWeight: number,
  countWeight: number,
): Promise<TopLangData> {
  let groups = await graphqlLanguages(source);
  if (!groups) {
    const { repos } = await publicRepositories(source);
    const sources = repos.filter(
      (repo) => repo["fork"] === false && typeof repo["language"] === "string",
    );
    groups = [];
    for (
      let offset = 0;
      offset < sources.length;
      offset += LANGUAGE_BATCH_SIZE
    ) {
      const batch = sources.slice(offset, offset + LANGUAGE_BATCH_SIZE);
      groups.push(
        ...(await Promise.all(
          batch.map(({ name }) => repoLanguages(source, name)),
        )),
      );
    }
  }
  const totals: TopLangData = Object.create(null) as TopLangData;
  for (const languages of groups) {
    for (const [name, size] of languages) {
      const language = (totals[name] ??= {
        name,
        size: 0,
        count: 0,
        color: getLanguageColor(name),
      });
      language.size += size;
      language.count += 1;
    }
  }
  for (const item of Object.values(totals)) {
    item.size =
      Math.pow(item.size, sizeWeight) * Math.pow(item.count, countWeight);
  }
  return Object.fromEntries(
    Object.entries(totals).sort(([, a], [, b]) => b.size - a.size),
  );
}

export async function publicRepo(
  source: PublicGitHubSource,
  name: string,
): Promise<RepositoryData> {
  const { username } = source;
  const response = await githubRead(source, `/repos/${username}/${name}`);
  if (response.status === 404 || response.status === 410) {
    await response.body?.cancel();
    throw new RequestError(404, "Repository unavailable.");
  }
  const repo = record(await readJson(response));
  if (!isOwnedPublicRepo(repo, username) || repo.name.toLowerCase() !== name) {
    throw new RequestError(404, "Repository unavailable.");
  }

  const language = publicText(repo["language"], 64);
  return {
    name: repo.name,
    nameWithOwner: `${username}/${repo.name}`,
    description: publicText(repo["description"], 350),
    isPrivate: false,
    isArchived: repo["archived"] === true,
    isTemplate: repo["is_template"] === true,
    primaryLanguage: language
      ? { name: language, color: getLanguageColor(language) }
      : null,
    stargazerCount: count(repo["stargazers_count"]),
    forkCount: count(repo["forks_count"]),
  };
}

export function isGistId(value: string): boolean {
  return /^[0-9a-f]{1,32}$/i.test(value);
}

function hasGistOwner(
  owner: unknown,
  username: string,
): owner is { login: string } {
  return (
    typeof owner === "object" &&
    owner !== null &&
    "login" in owner &&
    typeof owner.login === "string" &&
    owner.login.toLowerCase() === username
  );
}

async function findPublicGist(source: PublicGitHubSource, id?: string) {
  const { username } = source;
  for (let page = 1; page <= MAX_GIST_PAGES; page++) {
    const response = await githubRead(source, `/users/${username}/gists`, {
      per_page: id === undefined ? "1" : "100",
      page: String(page),
    });
    const items = await readJson(response);
    if (!Array.isArray(items)) {
      throw githubUnavailable();
    }
    for (const item of items) {
      const gist = record(item);
      if (
        gist["public"] === true &&
        hasGistOwner(gist["owner"], username) &&
        typeof gist["id"] === "string" &&
        isGistId(gist["id"]) &&
        (id === undefined || gist["id"].toLowerCase() === id)
      ) {
        return {
          id: gist["id"].toLowerCase(),
          owner: gist["owner"].login,
          gist,
        };
      }
    }

    if (
      id === undefined ||
      !/;\s*rel="next"/i.test(response.headers.get("Link") ?? "")
    ) {
      throw new RequestError(
        404,
        id === undefined
          ? "No public GitHub gists are available."
          : "Gist unavailable.",
      );
    }
  }
  throw githubUnavailable();
}

async function publicGistCounts(source: PublicGitHubSource, id: string) {
  const unavailable = { starsCount: null, forksCount: null };
  const user = await githubGraphqlUser(source, PUBLIC_GIST_COUNTS, { id });
  if (user === undefined) {
    return unavailable;
  }
  if (user["gist"] === null) {
    throw new RequestError(404, "Gist unavailable.");
  }
  const gist = record(user["gist"]);
  if (
    gist["isPublic"] !== true ||
    !hasGistOwner(gist["owner"], source.username) ||
    gist["name"] !== id
  ) {
    throw new RequestError(404, "Gist unavailable.");
  }
  try {
    return {
      starsCount: count(gist["stargazerCount"]),
      forksCount: count(record(gist["forks"])["totalCount"]),
    };
  } catch {
    return unavailable;
  }
}

export async function publicGist(
  source: PublicGitHubSource,
  id?: string,
): Promise<GistCardData> {
  // The user's gist listing provides metadata without any file contents.
  const result = await findPublicGist(source, id);
  const files = Object.values(record(result.gist["files"])).map(record);
  const name = publicText(files[0]?.["filename"], 100);
  if (!name) {
    throw githubUnavailable();
  }
  const sizes = new Map<string, number>();
  for (const file of files) {
    const language = publicText(file["language"], 64);
    if (language) {
      sizes.set(language, (sizes.get(language) ?? 0) + count(file["size"]));
    }
  }
  const language = [...sizes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  return {
    name,
    nameWithOwner: `${result.owner}/${name}`,
    description: publicText(result.gist["description"], 350),
    language: language ?? null,
    ...(await publicGistCounts(source, result.id)),
  };
}
