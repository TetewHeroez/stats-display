import { describe, expect, it } from "vitest";

import { DEFAULT_OPTION as LANGUAGES_DEFAULT_LAYOUT } from "../components/Home/LanguagesLayoutSection";
import { DEFAULT_OPTION as STATS_DEFAULT_RANK } from "../components/Home/StatsRankSection";
import { DEFAULT_OPTION as WAKATIME_DEFAULT_LAYOUT } from "../components/Home/WakatimeLayoutSection";
import { CardType } from "../models/CardType";

import { buildCardUrl } from "./buildCardUrl";
import type { CardOptions } from "./cardOptions";

const USER_ID = "john-github";

// Built inline instead of via `getDefaultCardOptions`, which imports
// `constants.ts` and needs a `window` global these node-based tests lack.
const baseOptions: CardOptions = {
  selectedUserId: "john",
  repo: "repo1",
  gist: "gist1",
  gistSource: "example",
  wakatimeUser: "wakaUser",
  wakatimeSource: "example",
  selectedStatsRank: STATS_DEFAULT_RANK,
  selectedLanguagesLayout: LANGUAGES_DEFAULT_LAYOUT,
  selectedWakatimeLayout: WAKATIME_DEFAULT_LAYOUT,
  showTitle: true,
  showOwner: false,
  descriptionLines: undefined,
  customTitle: "",
  langsCount: undefined,
  hideValues: false,
  showAllStats: false,
  showIcons: false,
  includeAllCommits: false,
  enableAnimations: true,
  usePercent: false,
};

describe("buildCardUrl", () => {
  it("builds stats suffix with defaults", () => {
    const result = buildCardUrl(USER_ID, CardType.STATS, baseOptions);

    expect(result.toString()).toBe("?username=john");
  });

  it("adds stats options", () => {
    const result = buildCardUrl(USER_ID, CardType.STATS, {
      ...baseOptions,
      showIcons: true,
      includeAllCommits: true,
      showAllStats: true,
      showTitle: false,
    });

    expect(result.toString()).toBe(
      "?username=john" +
        "&hide_title=true" +
        // commas are percent-encoded (%2C) now that params go through URLSearchParams
        "&show=reviews%2Cdiscussions_started%2Cdiscussions_answered%2Cprs_merged%2Cprs_merged_percentage%2Cprs_commented%2Cprs_reviewed%2Cissues_commented%2Ccontributions%2Call_time_contribs" +
        "&show_icons=true" +
        "&include_all_commits=true",
    );
  });

  it("requests the public additional stats from the personal Worker", () => {
    const result = buildCardUrl(
      USER_ID,
      CardType.STATS,
      { ...baseOptions, showAllStats: true },
      true,
    );

    expect(new URLSearchParams(result.toString()).get("show")).toBe(
      "prs_merged,prs_merged_percentage,prs_reviewed",
    );
  });

  it.each([
    ["Percentile", "percentile", "rank_icon=percentile"],
    ["GitHub", "github", "rank_icon=github"],
    ["None", "hide_rank", "hide_rank=true"],
  ])("includes the personal %s progress style", (label, value, query) => {
    const options = {
      ...baseOptions,
      selectedStatsRank: { id: 2, value, label },
    };
    const stats = buildCardUrl(USER_ID, CardType.STATS, options, true);
    const combined = buildCardUrl(USER_ID, CardType.COMBINED, options, true);

    expect(stats.toString()).toBe(`?username=john&${query}`);
    expect(combined.toString()).toBe(`/combined?${query}`);
  });

  it("builds top-langs suffix", () => {
    const result = buildCardUrl(USER_ID, CardType.TOP_LANGS, {
      ...baseOptions,
      langsCount: 5,
      showTitle: false,
    });

    expect(result.toString()).toBe(
      "/top-langs?username=john&hide_title=true&langs_count=5",
    );
  });

  it.each([CardType.STREAK, CardType.COMBINED])(
    "writes the animation preference for %s",
    (card) => {
      const result = buildCardUrl(USER_ID, card, {
        ...baseOptions,
        contributionYear: 2025,
        enableAnimations: false,
      });
      expect(result.toString()).toBe(
        `/${card}?year=2025&disable_animations=true`,
      );
    },
  );

  it("builds pin suffix using userId not selectedUserId", () => {
    const result = buildCardUrl(USER_ID, CardType.PIN, {
      ...baseOptions,
      enableAnimations: false,
      showOwner: true,
      descriptionLines: 3,
    });

    expect(result.toString()).toBe(
      "/pin?username=john-github&repo=repo1&show_owner=true&description_lines_count=3",
    );
  });

  it("adds disable_animations to the pin card", () => {
    const result = buildCardUrl(USER_ID, CardType.PIN, {
      ...baseOptions,
      enableAnimations: true,
    });

    expect(result.toString()).toBe(
      "/pin?username=john-github&repo=repo1&disable_animations=false",
    );
  });

  it("builds gist suffix", () => {
    const result = buildCardUrl(USER_ID, CardType.GIST, {
      ...baseOptions,
      showOwner: true,
    });

    expect(result.toString()).toBe("/gist?id=gist1&show_owner=true");
  });

  it("adds disable_animations to the gist card", () => {
    const result = buildCardUrl(USER_ID, CardType.GIST, {
      ...baseOptions,
      enableAnimations: false,
    });

    expect(result.toString()).toBe("/gist?id=gist1&disable_animations=true");
  });

  it.each([
    [CardType.GIST, "/gist", "gist_card"],
    [CardType.WAKATIME, "/wakatime", "wakatime_card"],
  ])(
    "uses a hosted example for %s in personal mode",
    (card, path, filename) => {
      const result = buildCardUrl(USER_ID, card, baseOptions, true);

      expect(result.toString()).toBe(`${path}?demo=true`);
      expect(result.filename()).toBe(filename);
    },
  );

  it("uses the first public Gist when the public source has no ID", () => {
    const result = buildCardUrl(
      USER_ID,
      CardType.GIST,
      { ...baseOptions, gist: "", gistSource: "public" },
      true,
    );

    expect(result.toString()).toBe("/gist");
  });

  it("includes a selected personal Gist ID and display options", () => {
    const result = buildCardUrl(
      USER_ID,
      CardType.GIST,
      {
        ...baseOptions,
        gist: "https://gist.github.com/tetewheroez/ABC123/revision#example",
        gistSource: "public",
        enableAnimations: false,
        showOwner: true,
      },
      true,
    );

    expect(result.toString()).toBe(
      "/gist?id=abc123&show_owner=true&disable_animations=true",
    );
  });

  it("builds wakatime suffix with percent and custom title", () => {
    const result = buildCardUrl(USER_ID, CardType.WAKATIME, {
      ...baseOptions,
      wakatimeUser: "waka",
      usePercent: true,
      customTitle: "My Stats",
      showTitle: false,
    });

    expect(result.toString()).toBe(
      "/wakatime?username=waka&hide_title=true&custom_title=My%20Stats&display_format=percent",
    );
  });

  it("lets the personal WakaTime endpoint set the profile", () => {
    const result = buildCardUrl(
      USER_ID,
      CardType.WAKATIME,
      {
        ...baseOptions,
        wakatimeUser: "",
        wakatimeSource: "public",
        selectedWakatimeLayout: {
          id: 3,
          value: "hide_progress",
          label: "Text Only",
        },
        langsCount: 4,
        usePercent: true,
      },
      true,
    );

    expect(result.toString()).toBe(
      "/wakatime?hide_progress=true&card_width=315&langs_count=4&display_format=percent",
    );
  });

  it.each([
    "@actual-profile",
    "https://wakatime.com/@actual-profile/?ref=wizard",
  ])("uses the requested public WakaTime profile from %s", (input) => {
    const result = buildCardUrl(
      USER_ID,
      CardType.WAKATIME,
      { ...baseOptions, wakatimeUser: input, wakatimeSource: "public" },
      true,
    );

    expect(result.toString()).toBe("/wakatime?username=actual-profile");
  });

  it("keeps a malformed WakaTime profile separate from the configured default", () => {
    const result = buildCardUrl(
      USER_ID,
      CardType.WAKATIME,
      { ...baseOptions, wakatimeUser: "@", wakatimeSource: "public" },
      true,
    );

    expect(result.toString()).toBe("/wakatime?username=%40");
  });

  it("adds non-default layouts", () => {
    const result = buildCardUrl(USER_ID, CardType.TOP_LANGS, {
      ...baseOptions,
      selectedLanguagesLayout: { id: 2, value: "compact", label: "Compact" },
    });

    expect(result.toString()).toBe("/top-langs?username=john&layout=compact");
  });
});
