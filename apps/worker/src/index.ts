import {
  combinedCardDefaults,
  renderCombinedCard,
  renderContributionStreak,
  renderError,
  renderGistCard,
  renderRepoCard,
  renderStatsCard,
  renderTopLanguages,
  renderWakatimeCard,
} from "@stats-organization/github-readme-stats-core/renderers";

import project from "../project.json" with { type: "json" };

import { calendarYear, publicContributionStreak } from "./contributions.js";
import { gistExample, wakatimeExample } from "./examples.js";
import {
  publicGist,
  publicLanguages,
  publicRepo,
  publicStats,
} from "./github.js";
import { RequestError } from "./http.js";
import { parseOptions } from "./options.js";
import type { CardRoute } from "./options.js";
import { publicWakaTimeStats } from "./wakatime.js";

export { calendarYear };

interface Env {
  GITHUB_USERNAME: string;
  GITHUB_PUBLIC_READ_TOKEN?: string;
  WAKATIME_USERNAME?: string;
  STATS_CACHE_SECONDS?: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  exports: {
    default: { fetch(request: Request): Promise<Response> };
    calendarYear: typeof calendarYear;
  };
}

function svgResponse(
  body: string,
  status: number,
  cacheSeconds = 0,
  containsImages = false,
): Response {
  const headers = new Headers({
    "Cache-Control": cacheSeconds
      ? `public, max-age=${cacheSeconds}`
      : "no-store",
    "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; sandbox; base-uri 'none'${
      containsImages ? "; img-src data:" : ""
    }`,
    "Content-Type": "image/svg+xml; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  if (status === 503) {
    headers.set("Retry-After", "60");
  }
  return new Response(body, { status, headers });
}

function getRoute(pathname: string): CardRoute | undefined {
  switch (pathname) {
    case "/api":
    case "/api/stats":
      return "stats";
    case "/api/top-langs":
      return "top-langs";
    case "/api/wakatime":
      return "wakatime";
    case "/api/pin":
      return "pin";
    case "/api/gist":
      return "gist";
    case "/api/streak":
    case "/api/contributions":
      return "streak";
    case "/api/combined":
      return "combined";
    default:
      return undefined;
  }
}

function cacheDuration(value: string | undefined): number {
  const seconds = Number(value ?? "3600");
  return Number.isSafeInteger(seconds) && seconds >= 0 && seconds <= 36000
    ? seconds
    : 3600;
}

const cacheVersions: Partial<Record<CardRoute, string>> = {
  stats: "public-v2",
  wakatime: "public-v2",
  streak: "public-v4",
  combined: "public-v5",
};

async function combinedSvg(
  ctx: ExecutionContext,
  origin: string,
  options: Extract<
    ReturnType<typeof parseOptions>,
    { route: "combined" }
  >["options"],
): Promise<{ body: string; cacheable: boolean }> {
  const { year, langs_count, rank_icon, hide_rank, ...style } = options;
  async function load(
    path: string,
    params: Record<string, string | number | boolean | undefined>,
  ) {
    const url = new URL(path, origin);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    // Use the same Worker with separate invocations and the usual SVG cache.
    const response = await ctx.exports.default.fetch(new Request(url));
    if (!response.ok) {
      await response.body?.cancel();
      throw new RequestError(
        503,
        "One or more GitHub cards are temporarily unavailable.",
      );
    }
    return {
      body: await response.text(),
      cacheable: response.headers.get("Cache-Control") !== "no-store",
    };
  }
  const [stats, languages, streak] = await Promise.all([
    // Nested SVG images can be rendered with their animations paused at frame zero.
    load("/api/stats", {
      ...style,
      ...combinedCardDefaults.stats,
      rank_icon,
      hide_rank,
      disable_animations: true,
    }),
    load("/api/top-langs", {
      ...style,
      ...combinedCardDefaults.languages,
      langs_count: langs_count ?? combinedCardDefaults.languages.langs_count,
      disable_animations: true,
    }),
    load("/api/streak", {
      ...style,
      ...combinedCardDefaults.streak,
      year,
    }),
  ]);
  return {
    body: renderCombinedCard(project.displayName, {
      stats: stats.body,
      languages: languages.body,
      streak: streak.body,
    }),
    cacheable: stats.cacheable && languages.cacheable && streak.cacheable,
  };
}

async function publicSvg(
  route: CardRoute,
  url: URL,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const username = env.GITHUB_USERNAME;
  if (username !== project.username) {
    throw new RequestError(503, "This card is temporarily unavailable.");
  }

  const wakatimeUsername = env.WAKATIME_USERNAME?.trim();
  const card = parseOptions(route, url.searchParams, username);
  const token = env.GITHUB_PUBLIC_READ_TOKEN?.trim();
  const github = {
    username,
    token: token?.startsWith("github_pat_") ? token : undefined,
  };
  const ttl = cacheDuration(env.STATS_CACHE_SECONDS);
  const storage = globalThis.caches as
    (CacheStorage & { default?: Cache }) | undefined;
  const cache = ttl > 0 ? storage?.default : undefined;
  const cacheVersion = cacheVersions[route] ?? "public-v1";
  const key = new URL(
    `/api/cache/${cacheVersion}/${username}/${route}`,
    url.origin,
  );
  if (card.route === "stats") {
    key.searchParams.set("display_name", project.displayName);
    key.searchParams.set(
      "repositories_contributed_to",
      github.token ? "public" : "unavailable",
    );
  }
  for (const [name, value] of Object.entries(card.options)) {
    key.searchParams.set(name, JSON.stringify(value));
  }
  if (card.route === "wakatime" && !card.options.demo) {
    const profile = card.options.username ?? wakatimeUsername;
    if (profile) {
      key.searchParams.set("username", JSON.stringify(profile));
    }
  }
  key.searchParams.sort();
  const cacheRequest = new Request(key);
  const hit = await cache?.match(cacheRequest).catch(() => undefined);
  if (hit) {
    return hit;
  }

  if (token && github.token === undefined) {
    console.warn("GitHub public read credentials must be fine-grained");
  }

  let body: string;
  let cacheable = true;
  switch (card.route) {
    case "stats": {
      const statsOptions = card.options;
      const includeRank = !statsOptions.hide_rank;
      const showReviewed = statsOptions.show?.includes("prs_reviewed") ?? false;
      const { stats, unavailable } = await publicStats(github, {
        displayName: project.displayName,
        allCommits: statsOptions.include_all_commits ?? false,
        year: statsOptions.commits_year,
        showContributedRepositories: !statsOptions.hide?.includes("contribs"),
        showMerged:
          statsOptions.show?.some(
            (name) => name === "prs_merged" || name === "prs_merged_percentage",
          ) ?? false,
        showReviewed,
        includeRank,
      });
      const rankUnavailable = includeRank && unavailable.has("rank");
      cacheable =
        !rankUnavailable && !(showReviewed && unavailable.has("prs_reviewed"));
      body = renderStatsCard(
        stats,
        {
          ...statsOptions,
          hide_rank: !includeRank || rankUnavailable,
          unavailable_stats: unavailable,
        },
        username,
      );
      break;
    }
    case "top-langs": {
      const languageOptions = card.options;
      const languages = await publicLanguages(
        github,
        languageOptions.size_weight ?? 1,
        languageOptions.count_weight ?? 0,
      );
      body = renderTopLanguages(languages, languageOptions);
      break;
    }
    case "wakatime": {
      const { demo, username: requestedUsername, ...style } = card.options;
      const stats = demo
        ? wakatimeExample()
        : await publicWakaTimeStats(requestedUsername ?? wakatimeUsername);
      const exampleTitle = style.custom_title
        ? `Example · ${style.custom_title}`
        : "WakaTime Stats (example)";
      body = renderWakatimeCard(stats, {
        langs_count: 20,
        ...style,
        ...(demo
          ? {
              hide_title: false,
              custom_title: style.hide_title ? "Example" : exampleTitle,
            }
          : {}),
      });
      break;
    }
    case "pin": {
      const { repo, card_width: width, ...pinOptions } = card.options;
      body = renderRepoCard(await publicRepo(github, repo), {
        ...pinOptions,
        ...(width === undefined ? {} : { card_width_input: width }),
      });
      break;
    }
    case "gist": {
      const { demo, id, ...style } = card.options;
      const gist = demo ? gistExample : await publicGist(github, id);
      cacheable = gist.starsCount !== null && gist.forksCount !== null;
      body = renderGistCard(gist, style);
      break;
    }
    case "streak": {
      const { year, ...style } = card.options;
      body = renderContributionStreak(
        await publicContributionStreak(
          ctx.exports.calendarYear,
          year,
          Date.now(),
        ),
        style,
      );
      break;
    }
    case "combined": {
      ({ body, cacheable } = await combinedSvg(ctx, url.origin, card.options));
      break;
    }
  }

  const response = svgResponse(
    body,
    200,
    cacheable ? ttl : 0,
    card.route === "combined",
  );
  if (cache && cacheable) {
    ctx.waitUntil(
      cache.put(cacheRequest, response.clone()).catch(() => undefined),
    );
  }
  return response;
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== "GET") {
      return new Response(null, {
        status: 405,
        headers: { Allow: "GET", "Cache-Control": "no-store" },
      });
    }

    const pathname = url.pathname.replace(/\/$/, "");
    if (pathname === "") {
      return Response.redirect(new URL("/frontend/", url.origin));
    }
    if (pathname === "/health") {
      return url.search
        ? new Response(null, { status: 400 })
        : Response.json(
            { ok: true },
            { headers: { "Cache-Control": "no-store" } },
          );
    }
    if (pathname === "/frontend" || pathname.startsWith("/frontend/")) {
      return env.ASSETS.fetch(request);
    }

    const route = getRoute(pathname);
    try {
      if (route === undefined) {
        throw new RequestError(404, "Card unavailable.");
      }
      return await publicSvg(route, url, env, ctx);
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 503;
      const message =
        error instanceof RequestError
          ? error.message
          : "This card is temporarily unavailable.";
      const response = svgResponse(
        renderError({ message, renderOptions: { show_repo_link: false } }),
        status,
      );
      if (
        error instanceof RequestError &&
        error.retryAfterSeconds !== undefined
      ) {
        response.headers.set("Retry-After", String(error.retryAfterSeconds));
      }
      return response;
    }
  },
};
