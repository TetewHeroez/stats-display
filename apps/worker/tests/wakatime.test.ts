import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import worker, { calendarYear } from "../src/index.js";

const profile = "project-member";
const projectUsername = "tetewheroez";
const language = {
  name: "TypeScript",
  text: "34 mins",
  hours: 0,
  minutes: 34,
  percent: 100,
};
const stats = {
  range: "last_7_days",
  is_coding_activity_visible: true,
  is_language_usage_visible: true,
  is_up_to_date: true,
  languages: [language],
};
const upstream = vi.fn<typeof fetch>();

function request(path: string, configuredUsername: string | null = profile) {
  return worker.fetch(
    new Request(`https://stats.example.test/api/wakatime${path}`),
    {
      GITHUB_USERNAME: projectUsername,
      GITHUB_PUBLIC_READ_TOKEN: "github_pat_FIXTURE_NOT_FOR_WAKATIME",
      ...(configuredUsername === null
        ? {}
        : { WAKATIME_USERNAME: configuredUsername }),
      ASSETS: { fetch: vi.fn() },
    },
    {
      waitUntil: vi.fn(),
      exports: { calendarYear, default: { fetch: vi.fn() } },
    },
  );
}

function mockProfile(username: string) {
  upstream.mockImplementation((input, init) => {
    expect(input instanceof Request ? input.url : input.toString()).toBe(
      `https://wakatime.com/api/v1/users/${username}/stats?is_including_today=true`,
    );
    expect(new Headers(init?.headers).has("Authorization")).toBe(false);
    expect(init?.redirect).toBe("manual");
    return Promise.resolve(Response.json({ data: stats }));
  });
}

beforeEach(() => {
  upstream.mockReset();
  mockProfile(profile);
  vi.stubGlobal("fetch", upstream);
  vi.stubGlobal("caches", undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WakaTime card", () => {
  it("renders a labeled example without contacting WakaTime", async () => {
    const response = await request(
      "?demo=true&custom_title=Coding%20Activity&theme=dark&layout=compact",
      "",
    );
    const svg = await response.text();

    expect(response.status).toBe(200);
    expect(svg).toContain("Example &#183; Coding Activity");
    expect(svg).toContain("TypeScript");
    expect(svg).toContain("Python");
    expect(upstream).not.toHaveBeenCalled();
  });

  it("keeps the example label visible with the card title hidden", async () => {
    const response = await request(
      "?demo=true&hide_title=true&custom_title=Coding%20Activity",
    );
    const svg = await response.text();

    expect(response.status).toBe(200);
    expect(svg).toContain(">Example</text>");
    expect(svg).not.toContain("Coding Activity");
    expect(upstream).not.toHaveBeenCalled();
  });

  it("preserves example percentages after limiting a previous response", async () => {
    const preview = "?demo=true&display_format=percent&layout=compact";
    const limited = await request(`${preview}&langs_count=1`);
    expect(await limited.text()).toContain("TypeScript - 100.00 %");

    const complete = await request(preview);
    const svg = await complete.text();
    expect(svg).toContain("TypeScript - 50.00 %");
    expect(svg).toContain("Python - 30.00 %");
    expect(svg).toContain("CSS - 20.00 %");
    expect(upstream).not.toHaveBeenCalled();
  });

  it("rejects a WakaTime username alongside the example flag", async () => {
    const response = await request(`?demo=true&username=${profile}`);

    expect(response.status).toBe(400);
    expect(await response.text()).toContain(
      "Choose an example or a WakaTime username.",
    );
    expect(upstream).not.toHaveBeenCalled();
  });

  it("renders the configured public profile with the upstream theme and layout options", async () => {
    const response = await request(
      `?username=${profile}&theme=dark&layout=compact&display_format=percent&disable_animations=true`,
    );
    const svg = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toMatch(/^image\/svg\+xml/);
    expect(svg).toContain("WakaTime Stats (last 7 days)");
    expect(svg).toContain("TypeScript - 100.00 %");
    expect(svg).toContain('data-testid="lang-progress"');
    expect(upstream).toHaveBeenCalledOnce();
  });

  it.each([null, "", "   "])(
    "uses the project username when the operator override is absent or blank",
    async (configuredUsername) => {
      mockProfile(projectUsername);

      expect((await request("", configuredUsername)).status).toBe(200);
      const explicit = await request(
        `?username=${projectUsername}`,
        configuredUsername,
      );
      expect(explicit.status).toBe(200);
      expect(await explicit.text()).toContain("TypeScript");
      expect(upstream).toHaveBeenCalledTimes(2);
    },
  );

  it("scopes cached results to the project profile configured by the operator", async () => {
    const entries = new Map<string, Response>();
    vi.stubGlobal("caches", {
      default: {
        match: (key: Request) => Promise.resolve(entries.get(key.url)?.clone()),
        put: (key: Request, value: Response) => {
          entries.set(key.url, value);
          return Promise.resolve();
        },
      },
    });
    upstream.mockImplementation((input) => {
      const pathname = new URL(input instanceof Request ? input.url : input)
        .pathname;
      const name = pathname.includes(profile) ? "TypeScript" : "Python";
      return Promise.resolve(
        Response.json({
          data: { ...stats, languages: [{ ...language, name }] },
        }),
      );
    });

    expect(await (await request("")).text()).toContain("TypeScript");
    expect(await (await request(`?username=${profile}`)).text()).toContain(
      "TypeScript",
    );
    expect(await (await request("", " public-member ")).text()).toContain(
      "Python",
    );
    expect((await request("?username=public-member")).status).toBe(400);
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it.each([
    "?username=another-public-profile",
    `?username=${projectUsername}`,
    "?username=..",
    "?username=Current",
    "?username=%40someone",
    "?username=someone%2Fstats",
    "?username=https%3A%2F%2Fexample.com",
    "?username=public-member&username=other",
    "?api_domain=example.com",
  ])("rejects %s before making a request", async (query) => {
    expect((await request(query)).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("rejects alternate usernames when the operator override is absent", async () => {
    const response = await request(`?username=${profile}`, null);

    expect(response.status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("returns an explanatory SVG if the operator configures an invalid profile", async () => {
    const response = await request("", "current");
    expect(response.status).toBe(404);
    expect(await response.text()).toContain(
      "No public WakaTime profile is configured.",
    );
    expect(upstream).not.toHaveBeenCalled();
  });

  it.each([
    { is_coding_activity_visible: false },
    { is_language_usage_visible: false, is_other_usage_visible: true },
  ])(
    "returns an uncached error when WakaTime marks stats private",
    async (privacy) => {
      upstream.mockResolvedValueOnce(
        Response.json({ data: { ...stats, ...privacy } }),
      );
      const response = await request("");
      const svg = await response.text();
      expect(response.status).toBe(404);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(svg).not.toContain("TypeScript");
      expect(svg).toContain(
        "Public WakaTime stats are unavailable for this profile.",
      );
    },
  );

  it("renders a no-activity card for a public profile with no language stats", async () => {
    upstream.mockResolvedValueOnce(
      Response.json({ data: { ...stats, languages: [] } }),
    );
    const response = await request("");
    const svg = await response.text();
    expect(response.status).toBe(200);
    expect(svg).toContain("WakaTime Stats");
    expect(svg).not.toContain("TypeScript");
  });

  it("uses only valid language data and escapes text for the SVG", async () => {
    upstream.mockResolvedValueOnce(
      Response.json({
        data: {
          ...stats,
          languages: [
            { ...language, name: "A & B / F#", percent: 0 },
            { ...language, name: 'bad"# attribute=' },
            { ...language, name: "Invalid Percent", percent: -1 },
          ],
          editors: [{ name: "IGNORE_OUTSIDE_LANGUAGE_DATA" }],
        },
      }),
    );
    const response = await request("?layout=normal&display_format=percent");
    const svg = await response.text();
    expect(response.status).toBe(200);
    expect(svg).toContain("A &#38; B / F#");
    expect(svg).toContain("0.00 %");
    expect(svg).not.toMatch(
      /bad|Invalid Percent|IGNORE_OUTSIDE_LANGUAGE_DATA|NaN/,
    );
  });

  it("avoids caching stale WakaTime results", async () => {
    upstream.mockResolvedValueOnce(
      Response.json({ data: { ...stats, is_up_to_date: false } }),
    );
    const response = await request("");
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).not.toContain("TypeScript");
  });
});
