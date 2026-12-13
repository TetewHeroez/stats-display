import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import worker, { calendarYear } from "../src/index.js";

const owner = { login: "TetewHeroez" };
const publicRepo = {
  name: "stats-display",
  owner,
  private: false,
  visibility: "public",
  fork: false,
  language: "TypeScript",
  stargazers_count: 24,
  forks_count: 4,
  description: "A public repository",
};
const privateRepo = {
  ...publicRepo,
  name: "PRIVATE_REPOSITORY_FIXTURE",
  visibility: "private",
  private: true,
  stargazers_count: 900,
};
const waitUntil = vi.fn<(work: Promise<unknown>) => void>();
const assetFetch = vi.fn(() => Promise.resolve(new Response("Wizard")));
const env = { GITHUB_USERNAME: "tetewheroez", ASSETS: { fetch: assetFetch } };

const upstreamFetch = vi.fn<typeof fetch>();
let expectedAuthorization: string | null;
let contributedRepositoriesResponse: unknown;
let followers: number | undefined;

function request(path: string, method = "GET", publicToken?: string) {
  const bindings = publicToken
    ? { ...env, GITHUB_PUBLIC_READ_TOKEN: publicToken }
    : env;
  const ctx = {
    waitUntil,
    exports: {
      calendarYear,
      default: {
        fetch: (request: Request): Promise<Response> =>
          worker.fetch(request, bindings, ctx),
      },
    },
  };
  return worker.fetch(
    new Request(`https://stats.example.test${path}`, { method }),
    bindings,
    ctx,
  );
}

function search(total: number) {
  return Response.json({ total_count: total, incomplete_results: false });
}

function combinedStats(svg: string) {
  const [, encoded = ""] =
    svg.match(/data-card="stats"[^>]*href="data:image\/svg\+xml,([^"]+)"/) ??
    [];
  return decodeURIComponent(encoded);
}

function calendar(year: string, omitDate?: string) {
  const days = new Map([
    ["2024-02-28", 1],
    ["2024-02-29", 1],
    ["2024-03-01", 1],
    ["2025-12-30", 3],
    ["2025-12-31", 2],
    ["2026-01-01", 1],
  ]);
  const start = Date.parse(`${year}-01-01`);
  const end = Date.UTC(Number(year) + 1, 0, 1);
  const cells: Array<string> = [];
  const tooltips: Array<string> = [];
  for (let day = start; day < end; day += 86_400_000) {
    const date = new Date(day).toISOString().slice(0, 10);
    const id = `contribution-day-component-${cells.length % 7}-${Math.floor(cells.length / 7)}`;
    cells.push(`<td data-date="${date}" id="${id}"></td>`);
    const value = days.get(date) ?? 0;
    if (date !== omitDate) {
      tooltips.push(
        `<tool-tip for="${id}">${value || "No"} contribution${value === 1 ? "" : "s"} on ${date}.</tool-tip>`,
      );
    }
  }
  return new Response(
    `${cells.join("")}${tooltips.join("")}PRIVATE_REPOSITORY_FIXTURE`,
    {
      headers: { "Content-Type": "text/html" },
    },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  expectedAuthorization = null;
  followers = 10;
  contributedRepositoriesResponse = {
    data: { user: { repositoriesContributedTo: { totalCount: 6 } } },
  };
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.stubGlobal("caches", undefined);
  vi.stubGlobal("fetch", upstreamFetch);
  upstreamFetch.mockImplementation((input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin === "https://github.com") {
      expect(url.pathname).toBe("/users/tetewheroez/contributions");
      expect(init?.redirect).toBe("manual");
      expect(new Headers(init?.headers).has("Authorization")).toBe(false);
      const year = url.searchParams.get("from")?.slice(0, 4) ?? "";
      expect(year).toMatch(/^20\d{2}$/);
      expect(url.searchParams.get("to")).toBe(`${year}-12-31`);
      return Promise.resolve(calendar(year));
    }
    expect(url.origin).toBe("https://api.github.com");
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      expectedAuthorization,
    );
    expect(init?.redirect).toBe("manual");

    switch (url.pathname) {
      case "/graphql": {
        expect(init?.method).toBe("POST");
        expect(expectedAuthorization).not.toBeNull();
        if (typeof init?.body !== "string") {
          throw new Error("Expected a JSON GraphQL request.");
        }
        const requestBody = JSON.parse(init.body) as {
          query: string;
          variables: { login: string };
        };
        expect(requestBody.variables.login).toBe("tetewheroez");
        expect(requestBody.query).toContain("privacy: PUBLIC");
        if (requestBody.query.includes("query PublicLanguages")) {
          expect(requestBody.query).toContain("ownerAffiliations: [OWNER]");
          const publicLanguages = {
            isFork: false,
            visibility: "PUBLIC",
            owner,
            languages: { edges: [{ size: 800, node: { name: "TypeScript" } }] },
          };
          const internalLanguages = {
            ...publicLanguages,
            visibility: "INTERNAL",
            languages: {
              edges: [{ size: 42, node: { name: "PRIVATE_LANGUAGE_FIXTURE" } }],
            },
          };
          return Promise.resolve(
            Response.json({
              data: {
                user: {
                  repositories: { nodes: [publicLanguages, internalLanguages] },
                },
              },
            }),
          );
        }
        expect(requestBody.query).toContain("includeUserRepositories: false");
        expect(requestBody.query).toContain("totalCount");
        return Promise.resolve(Response.json(contributedRepositoriesResponse));
      }
      case "/users/tetewheroez":
        return Promise.resolve(Response.json({ followers }));
      case "/users/tetewheroez/repos":
        return Promise.resolve(
          Response.json([
            publicRepo,
            privateRepo,
            {
              ...publicRepo,
              name: "public-fork",
              fork: true,
              stargazers_count: 0,
            },
          ]),
        );
      case "/repos/tetewheroez/stats-display/languages":
        return Promise.resolve(Response.json({ TypeScript: 800, CSS: 200 }));
      case "/repos/tetewheroez/stats-display":
        return Promise.resolve(Response.json(publicRepo));
      case "/search/commits":
        expect(url.searchParams.get("q")).toContain("author:tetewheroez");
        expect(url.searchParams.get("q")).toContain("is:public");
        return Promise.resolve(search(78));
      case "/search/issues": {
        const query = url.searchParams.get("q") ?? "";
        expect(query).toContain("is:public");
        if (query.includes("reviewed-by:")) {
          expect(query).toBe(
            "reviewed-by:tetewheroez -author:tetewheroez is:pr is:public",
          );
          return Promise.resolve(search(3));
        }
        expect(query).toContain("author:tetewheroez");
        return Promise.resolve(
          search(
            query.includes("is:merged") ? 12 : query.includes("is:pr") ? 17 : 9,
          ),
        );
      }
      default:
        throw new Error("Unexpected upstream request.");
    }
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("personal public Worker cards", () => {
  it.each(["default", "dark", "tokyonight"])(
    "renders the three Extended cards in %s",
    async (theme) => {
      const [stats, languages, pinned] = await Promise.all([
        request(
          `/api?theme=${theme}&show=contributions,prs_merged&show_icons=true`,
        ),
        request(`/api/top-langs?theme=${theme}&layout=compact`),
        request(`/api/pin?theme=${theme}&repo=stats-display&show_owner=true`),
      ]);
      for (const response of [stats, languages, pinned]) {
        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toBe(
          "image/svg+xml; charset=utf-8",
        );
        expect(response.headers.get("Content-Security-Policy")).toContain(
          "sandbox",
        );
        expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      }
      const statsSvg = await stats.text();
      expect(statsSvg).toMatch(/<title[^>]*>TetewHeroez/);
      expect(statsSvg).toMatch(/data-testid="stars"\s*>24</);
      expect(statsSvg).toMatch(/data-testid="commits"\s*>78</);
      expect(statsSvg).toMatch(/data-testid="prs_merged"\s*>12</);
      expect(statsSvg).toMatch(/data-testid="contribs"\s*>N\/A</);
      expect(statsSvg).toMatch(/data-testid="contributions"\s*>N\/A</);
      expect(statsSvg).toContain("Rank: B-");
      expect(statsSvg).toContain('data-testid="rank-circle"');
      const languageSvg = await languages.text();
      expect(languageSvg).toContain("TypeScript");
      expect(languageSvg).toContain("CSS");
      expect(languageSvg).not.toContain(privateRepo.name);
      const pinSvg = await pinned.text();
      expect(pinSvg).toContain("tetewheroez/stats-display");
      expect(pinSvg).toContain("A public repository");
      expect(upstreamFetch).toHaveBeenCalledTimes(10);
    },
  );

  it("renders percentile rank and the count of reviewed public PRs", async () => {
    const response = await request(
      "/api/stats?rank_icon=percentile&show=prs_reviewed",
    );
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toMatch(/data-testid="percentile-rank-value"[^>]*>\s*69\.3%/);
    expect(body).toMatch(/data-testid="prs_reviewed"\s*>3</);
    expect(upstreamFetch).toHaveBeenCalledTimes(6);
  });

  it("skips fetching rank metrics when rank is explicitly hidden", async () => {
    const response = await request("/api?hide_rank=true&rank_icon=github");
    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain('data-testid="rank-circle"');
    expect(upstreamFetch).toHaveBeenCalledTimes(4);
  });

  it("keeps the available stats and skips caching if a rank input is missing", async () => {
    followers = undefined;
    const response = await request("/api?rank_icon=github");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.text();
    expect(body).toMatch(/data-testid="commits"\s*>78</);
    expect(body).not.toContain('data-testid="rank-circle"');
  });

  it.each([
    ["/api?username=another-account", 400],
    ["/api/stats?username=tetewheroez&username=tetewheroez", 400],
    ["/api?owner=tetewheroez", 400],
    ["/api/top-langs?role=COLLABORATOR", 400],
    ["/api/top-langs?langs_count=50", 400],
    ["/api/streak?username=another-account", 400],
    ["/api/contributions?year=2022", 400],
    ["/api/combined?src=https://example.com/example.svg", 400],
    ["/api?theme=constructor", 400],
    ["/api?title_color=90,fff,000", 400],
    ["/api?custom_title=%3Cb%3Eexample%3C%2Fb%3E", 400],
    ["/api/pin?repo=other-account%2Fstats-display", 404],
    ["/api/pin?repo=PRIVATE_REPOSITORY_FIXTURE", 404],
    ["/api/pin?repo=stats-display&browser_rendering=true", 400],
    ["/api/user-access", 404],
    ["/api/authenticate", 404],
  ])("rejects %s before reaching GitHub", async (path, status) => {
    const response = await request(path);
    expect(response.status).toBe(status);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).not.toContain(privateRepo.name);
    expect(upstreamFetch).not.toHaveBeenCalled();
  });

  it("applies the public visibility check even to an allowlisted repository", async () => {
    upstreamFetch.mockResolvedValueOnce(
      Response.json({
        ...privateRepo,
        name: "stats-display",
        description: "PRIVATE_DESCRIPTION_FIXTURE",
      }),
    );
    const response = await request("/api/pin?repo=stats-display");
    expect(response.status).toBe(404);
    const body = await response.text();
    expect(body).toContain("Repository unavailable.");
    expect(body).not.toContain("stats-display");
    expect(body).not.toContain("PRIVATE_DESCRIPTION_FIXTURE");
    expect(waitUntil).not.toHaveBeenCalled();
  });

  it("keeps upstream error details out of responses and the cache", async () => {
    upstreamFetch.mockResolvedValueOnce(
      new Response("UPSTREAM_DETAIL_FIXTURE", {
        status: 429,
        headers: {
          "Retry-After": "120",
          "X-RateLimit-Remaining": "0",
          "X-GitHub-Request-Id": "UPSTREAM_ID_FIXTURE",
        },
      }),
    );
    const response = await request("/api/pin?repo=stats-display");
    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("120");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.text();
    expect(body).toContain("Public GitHub API rate limit reached.");
    expect(body).not.toContain("UPSTREAM_DETAIL_FIXTURE");
    expect(waitUntil).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(
      "GitHub REST request was rejected",
      {
        status: 429,
        rateLimitRemaining: 0,
        hasGitHubRequestId: true,
      },
    );
  });

  it("does not follow upstream redirects", async () => {
    upstreamFetch.mockResolvedValueOnce(
      new Response(null, {
        status: 301,
        headers: { Location: "https://redirect.example.test/" },
      }),
    );
    const response = await request("/api/pin?repo=stats-display");
    expect(response.status).toBe(503);
    expect(upstreamFetch).toHaveBeenCalledOnce();
    expect(waitUntil).not.toHaveBeenCalled();
  });

  it("uses the primary rate-limit reset when GitHub omits Retry-After", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    upstreamFetch.mockResolvedValueOnce(
      new Response(null, {
        status: 403,
        headers: {
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": "1800000600",
        },
      }),
    );
    const response = await request("/api/pin?repo=stats-display");
    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("600");
  });

  it("uses the optional read token only for GitHub public data requests", async () => {
    const token = "github_pat_PUBLIC_READ_FIXTURE";
    expectedAuthorization = `Bearer ${token}`;
    const [stats, languages, pinned] = await Promise.all([
      request("/api?show=contributions", "GET", token),
      request("/api/top-langs", "GET", token),
      request("/api/pin?repo=stats-display", "GET", token),
    ]);
    for (const response of [stats, languages, pinned]) {
      expect(response.status).toBe(200);
    }
    const statsSvg = await stats.text();
    expect(statsSvg).not.toContain(token);
    expect(statsSvg).toMatch(/data-testid="contribs"\s*>6</);
    expect(statsSvg).toMatch(/data-testid="contributions"\s*>N\/A</);
    const languageSvg = await languages.text();
    expect(languageSvg).toContain("TypeScript");
    expect(languageSvg).not.toContain("PRIVATE_LANGUAGE_FIXTURE");
    expect(languageSvg).not.toContain(token);
    expect(await pinned.text()).not.toContain(token);
    expect(upstreamFetch).toHaveBeenCalledTimes(9);
    const denied = await request("/api?username=another-account", "GET", token);
    expect(denied.status).toBe(400);
    expect(upstreamFetch).toHaveBeenCalledTimes(9);
  });

  it("keeps the REST stats when GitHub rejects the optional repository count", async () => {
    const token = "github_pat_PUBLIC_READ_FIXTURE";
    expectedAuthorization = `Bearer ${token}`;
    contributedRepositoriesResponse = {
      data: { user: { repositoriesContributedTo: { totalCount: 6 } } },
      errors: [{ message: "GRAPHQL_ERROR_FIXTURE" }],
    };
    const response = await request("/api", "GET", token);
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toMatch(/data-testid="commits"\s*>78</);
    expect(body).toMatch(/data-testid="contribs"\s*>N\/A</);
    expect(body).not.toContain("GRAPHQL_ERROR_FIXTURE");
  });

  it("uses the signed-out profile calendar across years and supports an annual card", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 0, 2));
    const token = "github_pat_PUBLIC_READ_FIXTURE";
    const response = await request(
      "/api/streak?theme=tokyonight",
      "GET",
      token,
    );
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain('data-testid="total-contributions">9<');
    expect(body).toContain('data-testid="current-streak">3<');
    expect(body).toContain('data-testid="longest-streak">3<');
    expect(body).toContain("@keyframes draw-streak-ring");
    expect(body).not.toContain("PRIVATE_REPOSITORY_FIXTURE");
    expect(body).not.toContain("2025-12-31");
    expect(body).not.toContain(token);
    expect(upstreamFetch).toHaveBeenCalledTimes(4);

    const annual = await request("/api/contributions?year=2024");
    expect(annual.status).toBe(200);
    const annualBody = await annual.text();
    expect(annualBody).toContain('data-testid="total-contributions">3<');
    expect(annualBody).toContain('data-testid="current-streak">0<');
    expect(annualBody).toContain('data-testid="longest-streak">3<');
    expect(annualBody).toContain("Year-end Streak");
    const empty = await request("/api/streak?year=2023");
    expect(empty.status).toBe(200);
    expect(await empty.text()).toContain(
      'data-testid="total-contributions">0<',
    );
  });

  it("fails closed when the GitHub calendar is incomplete", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 0, 2));
    upstreamFetch.mockResolvedValueOnce(calendar("2026", "2026-01-01"));
    const response = await request("/api/streak?year=2026");
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).not.toContain("PRIVATE_REPOSITORY_FIXTURE");
    expect(waitUntil).not.toHaveBeenCalled();
  });

  it.each([
    ["default", "151515", "fb8c00", "fb8c00", "fb8c00", "464646", "e4e2e2"],
    ["dark_github", "ffffff", "ffffff", "39d353", "1f6feb", "39d353", "39d353"],
    [
      "light_github",
      "39d353",
      "24292f",
      "39d353",
      "39d353",
      "1f6feb",
      "39d353",
    ],
    [
      "catppuccin_mocha",
      "cdd6f4",
      "cba6f7",
      "94e2d5",
      "94e2d5",
      "bac2de",
      "e4e2e2",
    ],
  ])(
    "matches the reference Streak palette for %s",
    async (theme, value, label, ring, fire, date, divider) => {
      const response = await request(`/api/streak?theme=${theme}&year=2025`);
      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).toContain(`.streak-value { fill: #${value}; }`);
      expect(body).toContain(`.streak-current-label { fill: #${label}; }`);
      expect(body).toContain(`.streak-ring { stroke: #${ring}; }`);
      expect(body).toContain(`.streak-flame { fill: #${fire}; }`);
      expect(body).toContain(`.streak-date { fill: #${date}; }`);
      expect(body).toContain(`.streak-divider { stroke: #${divider}; }`);
    },
  );

  it("preserves the Streak palette in Combined with an adaptive theme and custom ring", async () => {
    const response = await request(
      "/api/combined?year=2025&theme_light=light_github&theme_dark=dark_github&ring_color_dark=ff7700",
    );
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain(".streak-value { fill: #39d353; }");
    expect(body).toContain(".streak-label { fill: #24292f; }");
    expect(body).toContain(".streak-ring { stroke: #39d353; }");
    const dark = body.slice(
      body.indexOf("@media (prefers-color-scheme: dark)"),
    );
    expect(dark).toContain(".streak-value { fill: #ffffff; }");
    expect(dark).toContain(".streak-ring { stroke: #ff7700; }");
    expect(dark).toContain(".streak-flame { fill: #ff7700; }");
  });

  it("combines self-contained, themed SVGs in two rows", async () => {
    vi.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 0, 2));
    const response = await request("/api/combined?theme=tokyonight&year=2026");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Security-Policy")).toContain(
      "img-src data:",
    );
    const body = await response.text();
    const children = [
      ...body.matchAll(
        /<image data-card="(.*?)" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" href="data:image\/svg\+xml,([^"]+)"/g,
      ),
    ];
    expect(children.map((child) => child.slice(1, 6))).toEqual([
      ["stats", "0", "0", "446", "195"],
      ["languages", "454", "0", "446", "195"],
    ]);
    const svgs = children.map(([, , , , , , data]) =>
      decodeURIComponent(data ?? ""),
    );
    expect(svgs[0]).toContain("TetewHeroez");
    expect(svgs[0]).toContain('data-testid="rank-circle"');
    expect(svgs[0]).toContain('data-testid="level-rank-icon"');
    expect(svgs[1]).toContain("Most Used Languages");
    expect(svgs[1]).toContain('viewBox="0 0 446 195"');
    expect(body).toMatch(
      /<svg data-card="streak" x="0" y="203"\s+width="900"\s+height="195"/,
    );
    expect(body).toContain('data-testid="total-contributions">1<');
    expect(body).toContain('transform="translate(450,0)"');
    expect(body).toContain('mask="url(#streak-flame-cutout)"');
    expect(body).toContain("@keyframes draw-streak-ring");
    expect(body).toContain("prefers-reduced-motion: no-preference");
    expect(svgs.every((svg) => svg.includes("#1a1b27"))).toBe(true);
    expect([body, ...svgs].join("")).not.toContain(
      "PRIVATE_REPOSITORY_FIXTURE",
    );
  });

  it.each([
    ["rank_icon=percentile", 'data-testid="percentile-rank-value"'],
    ["rank_icon=github", 'data-testid="github-rank-icon"'],
    ["hide_rank=true", undefined],
  ])("passes the %s rank option to Combined Stats", async (query, marker) => {
    const response = await request(`/api/combined?${query}`);
    expect(response.status).toBe(200);
    const stats = combinedStats(await response.text());
    expect(stats).toContain('data-testid="commits"');
    if (marker) {
      expect(stats).toContain(marker);
    } else {
      expect(stats).not.toContain('data-testid="rank-circle"');
    }
  });

  it("does not cache Combined when its Stats rank is unavailable", async () => {
    followers = undefined;
    const response = await request("/api/combined");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const stats = combinedStats(await response.text());
    expect(stats).toContain('data-testid="commits"');
    expect(stats).not.toContain('data-testid="rank-circle"');
  });

  it.each(["/api/streak", "/api/combined"])(
    "renders %s with a complete ring when animation is disabled",
    async (path) => {
      vi.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 0, 2));
      const response = await request(
        `${path}?year=2026&disable_animations=true`,
      );
      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).toContain('class="streak-ring"');
      expect(body).not.toContain("draw-streak-ring");
    },
  );

  it("leaves unsupported credentials out of the upstream request and logs", async () => {
    const response = await request(
      "/api/pin?repo=stats-display",
      "GET",
      "ghp_CLASSIC_FIXTURE",
    );
    expect(response.status).toBe(200);
    expect(upstreamFetch).toHaveBeenCalledOnce();
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(
      "GitHub public read credentials must be fine-grained",
    );
  });

  it("caches only the rendered SVG and normalizes equivalent public requests", async () => {
    const entries = new Map<string, Response>();
    const cache = {
      match(key: Request) {
        return Promise.resolve(entries.get(key.url)?.clone());
      },
      put(key: Request, response: Response) {
        entries.set(key.url, response);
        return Promise.resolve();
      },
    };
    vi.stubGlobal("caches", { default: cache });
    const first = await request(
      "/api/pin?theme=dark&repo=tetewheroez%2Fstats-display",
    );
    await Promise.all(waitUntil.mock.calls.map(([work]) => work));
    const second = await request(
      "/api/pin/?repo=stats-display&client=wizard&username=tetewheroez&theme=dark",
    );
    expect(first.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(await second.text()).toBe(await first.text());
    expect(upstreamFetch).toHaveBeenCalledOnce();
    expect([...entries.keys()][0]).toContain("/public-v1/");
  });

  it("handles only GET and delegates the wizard to its static assets", async () => {
    const denied = await request("/api", "POST");
    expect(denied.status).toBe(405);
    expect(denied.headers.get("Allow")).toBe("GET");
    const health = await request("/health");
    expect(await health.json()).toEqual({ ok: true });
    const wizard = await request("/frontend/");
    expect(await wizard.text()).toBe("Wizard");
    expect(upstreamFetch).not.toHaveBeenCalled();
  });
});
