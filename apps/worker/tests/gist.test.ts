import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import worker, { calendarYear } from "../src/index.js";

const gistId = "a81bcde30cdd786907a04d2c3facf129";
const owner = { login: "TetewHeroez" };
const ownerGist = {
  id: gistId,
  owner,
  public: true,
  description: "A public notebook <script>ignored</script>",
  files: {
    "notes.md": {
      filename: "notes.md",
      language: "Markdown",
      size: 20,
      content: "FILE_CONTENT_FIXTURE",
      raw_url: "https://gist.githubusercontent.com/example/never-fetch",
    },
    "test.ts": {
      filename: "test.ts",
      language: "TypeScript",
      size: 100,
    },
  },
};
const upstreamFetch = vi.fn<typeof fetch>();

function request(query = "", token?: string) {
  return worker.fetch(
    new Request(`https://stats.example.test/api/gist${query}`),
    {
      GITHUB_USERNAME: "tetewheroez",
      ...(token === undefined ? {} : { GITHUB_PUBLIC_READ_TOKEN: token }),
      ASSETS: { fetch: () => Promise.resolve(new Response(null)) },
    },
    {
      waitUntil: vi.fn(),
      exports: { calendarYear, default: { fetch: vi.fn() } },
    },
  );
}

function counts(overrides: Record<string, unknown> = {}) {
  return Response.json({
    data: {
      user: {
        gist: {
          name: gistId,
          owner,
          isPublic: true,
          stargazerCount: 23,
          forks: { totalCount: 4 },
          ...overrides,
        },
      },
    },
  });
}

beforeEach(() => {
  upstreamFetch.mockReset();
  vi.stubGlobal("fetch", upstreamFetch);
  vi.stubGlobal("caches", undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GitHub Gist Pin", () => {
  it("renders a labeled example without contacting GitHub", async () => {
    const response = await request(
      "?demo=true&theme=dark&show_owner=true&browser_rendering=true",
      "github_pat_test",
    );
    const svg = await response.text();

    expect(response.status).toBe(200);
    expect(svg).toContain("Example demo/notes.md");
    expect(svg).toContain("Example data for a public GitHub gist.");
    expect(svg).toContain("<foreignObject");
    expect(upstreamFetch).not.toHaveBeenCalled();
  });

  it("rejects a Gist ID alongside the example flag", async () => {
    const response = await request(`?demo=true&id=${gistId}`);

    expect(response.status).toBe(400);
    expect(await response.text()).toContain("Choose an example or a Gist ID.");
    expect(upstreamFetch).not.toHaveBeenCalled();
  });

  it("renders only the verified public gist metadata with upstream options", async () => {
    upstreamFetch
      .mockResolvedValueOnce(Response.json([ownerGist]))
      .mockResolvedValueOnce(counts());

    const response = await request(
      `?id=${gistId.toUpperCase()}&show_owner=true&browser_rendering=true&theme=dark`,
      "github_pat_test",
    );
    const svg = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("image/svg+xml");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(svg).toContain("TetewHeroez/notes.md");
    expect(svg).toContain("TypeScript");
    expect(svg).toContain("<foreignObject");
    expect(svg).toContain(">23<");
    expect(svg).toContain(">4<");
    expect(svg).not.toContain("<script>");
    expect(svg).not.toContain("FILE_CONTENT_FIXTURE");
    expect(svg).not.toContain("gist.githubusercontent.com");
    expect(upstreamFetch).toHaveBeenCalledTimes(2);
    expect(upstreamFetch).toHaveBeenNthCalledWith(
      1,
      new URL(
        "https://api.github.com/users/tetewheroez/gists?per_page=100&page=1",
      ),
      expect.objectContaining({ redirect: "manual" }),
    );
    const [graphqlUrl, graphqlRequest] = upstreamFetch.mock.calls[1] ?? [];
    expect(graphqlUrl).toBe("https://api.github.com/graphql");
    const graphql = graphqlRequest?.body;
    expect(graphql).toContain(
      `"variables":{"id":"${gistId}","login":"tetewheroez"}`,
    );
    expect(graphql).not.toContain("files");
    expect(graphql).not.toContain("content");
  });

  it("returns a clean empty state when the account has no public gists", async () => {
    upstreamFetch.mockResolvedValueOnce(Response.json([]));

    const response = await request();

    expect(response.status).toBe(404);
    expect(await response.text()).toContain(
      "No public GitHub gists are available.",
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(upstreamFetch).toHaveBeenCalledOnce();
    const [url, options] = upstreamFetch.mock.calls[0] ?? [];
    expect(url).toEqual(
      new URL(
        "https://api.github.com/users/tetewheroez/gists?per_page=1&page=1",
      ),
    );
    expect(new Headers(options?.headers).has("Authorization")).toBe(false);
  });

  it.each([
    { ...ownerGist, public: false },
    { ...ownerGist, owner: { login: "someone-else" } },
    { ...ownerGist, public: "true" },
    { ...ownerGist, id: "deadbeef" },
  ])(
    "hides gists that fail public ownership and ID validation",
    async (gist) => {
      upstreamFetch.mockResolvedValueOnce(Response.json([gist]));

      const response = await request(`?id=${gistId}`, "github_pat_test");
      const svg = await response.text();

      expect(response.status).toBe(404);
      expect(svg).toContain("Gist unavailable.");
      expect(svg).not.toContain("notes.md");
      expect(svg).not.toContain("someone-else");
      expect(upstreamFetch).toHaveBeenCalledOnce();
    },
  );

  it.each([
    "?id=https://example.test/gist",
    "?id=../users/other",
    `?id=${gistId}&username=someone-else`,
    `?id=${gistId}&id=${gistId}`,
    `?id=${gistId}&owner=someone-else`,
  ])("validates untrusted options before contacting GitHub", async (query) => {
    expect((await request(query)).status).toBe(400);
    expect(upstreamFetch).not.toHaveBeenCalled();
  });

  it("renders the first owned public gist with unavailable counts without a token", async () => {
    upstreamFetch.mockResolvedValueOnce(Response.json([ownerGist]));

    const response = await request();
    const svg = await response.text();

    expect(response.status).toBe(200);
    expect(svg).toContain("notes.md");
    expect(svg.match(/N\/A/g)).toHaveLength(2);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(upstreamFetch).toHaveBeenCalledOnce();
  });

  it("makes a new fixed-origin listing request when an additional page exists", async () => {
    upstreamFetch
      .mockResolvedValueOnce(
        Response.json([], {
          headers: { Link: '<https://example.test/injected>; rel="next"' },
        }),
      )
      .mockResolvedValueOnce(Response.json([ownerGist]));

    const response = await request(`?id=${gistId}`);

    expect(response.status).toBe(200);
    expect(upstreamFetch).toHaveBeenNthCalledWith(
      2,
      new URL(
        "https://api.github.com/users/tetewheroez/gists?per_page=100&page=2",
      ),
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  it("fails closed when GitHub no longer reports a public gist", async () => {
    upstreamFetch
      .mockResolvedValueOnce(Response.json([ownerGist]))
      .mockResolvedValueOnce(counts({ isPublic: false }));

    const response = await request(`?id=${gistId}`, "github_pat_test");

    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("notes.md");
  });
});
