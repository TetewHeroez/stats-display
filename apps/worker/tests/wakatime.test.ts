import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import worker, { calendarYear } from "../src/index.js";

const profile = "project-member";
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

function request(path: string, configuredUsername = profile) {
  return worker.fetch(
    new Request(`https://stats.example.test/api/wakatime${path}`),
    {
      GITHUB_USERNAME: "tetewheroez",
      GITHUB_PUBLIC_READ_TOKEN: "github_pat_FIXTURE_NOT_FOR_WAKATIME",
      WAKATIME_USERNAME: configuredUsername,
      ASSETS: { fetch: vi.fn() },
    },
    {
      waitUntil: vi.fn(),
      exports: { calendarYear, default: { fetch: vi.fn() } },
    },
  );
}

beforeEach(() => {
  upstream.mockReset();
  upstream.mockImplementation((input, init) => {
    expect(input instanceof Request ? input.url : input.toString()).toBe(
      `https://wakatime.com/api/v1/users/${profile}/stats?is_including_today=true`,
    );
    expect(new Headers(init?.headers).has("Authorization")).toBe(false);
    expect(init?.redirect).toBe("manual");
    return Promise.resolve(Response.json({ data: stats }));
  });
  vi.stubGlobal("fetch", upstream);
  vi.stubGlobal("caches", undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WakaTime card", () => {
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

  it.each(["?username=someone-else", "?api_domain=example.com"])(
    "rejects %s before making a request",
    async (query) => {
      expect((await request(query)).status).toBe(400);
      expect(upstream).not.toHaveBeenCalled();
    },
  );

  it("returns an explanatory SVG if no WakaTime profile is configured", async () => {
    const response = await request("", "");
    expect(response.status).toBe(404);
    expect(await response.text()).toContain(
      "No public WakaTime profile is configured.",
    );
    expect(upstream).not.toHaveBeenCalled();
  });

  it("omits language data and avoids caching when WakaTime marks it private", async () => {
    upstream.mockResolvedValueOnce(
      Response.json({ data: { ...stats, is_language_usage_visible: false } }),
    );
    const response = await request("");
    const svg = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(svg).not.toContain("TypeScript");
    expect(svg).toContain("WakaTime Stats");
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
