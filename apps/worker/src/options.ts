import {
  findInvalidColorParam,
  isLocaleAvailable,
  pickColorParams,
  themes,
} from "@stats-organization/github-readme-stats-core/renderers";

import project from "../project.json" with { type: "json" };

import { earliestContributionYear } from "./contributions.js";
import { isGistId } from "./github.js";
import { RequestError } from "./http.js";
import { isWakaTimeUsername } from "./wakatime.js";

const statNames = [
  "stars",
  "commits",
  "prs",
  "issues",
  "contribs",
  "contributions",
  "prs_merged",
  "prs_merged_percentage",
  "reviews",
  "discussions_started",
  "discussions_answered",
  "prs_authored",
  "prs_commented",
  "prs_reviewed",
  "issues_authored",
  "issues_commented",
  "all_time_contribs",
];

function invalid(): never {
  throw new RequestError(400, "Invalid card options.");
}

function booleanOption(value: string): boolean {
  if (value === "true" || value === "false") {
    return value === "true";
  }
  return invalid();
}

function numberOption(min: number, max: number, integer = true) {
  return (value: string): number => {
    const num = Number(value);
    if (
      !/^\d+(?:\.\d+)?$/.test(value) ||
      num < min ||
      num > max ||
      (integer && !Number.isInteger(num))
    ) {
      return invalid();
    }
    return num;
  };
}

function oneOf<T extends string>(...values: Array<T>) {
  return (value: string): T =>
    values.find((option) => option === value) ?? invalid();
}

function titleOption(value: string): string {
  if (value.length > 80 || /[<>\p{Cc}\uFFFE\uFFFF]|&#/u.test(value)) {
    return invalid();
  }
  return value;
}

function listOption(value: string): Array<string> {
  const names = value
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  if (
    names.length > 20 ||
    names.some((name) => /[<>\p{Cc}\uFFFE\uFFFF]|&#/u.test(name))
  ) {
    return invalid();
  }
  return [...new Set(names)].sort();
}

function statList(value: string): Array<string> {
  const names = listOption(value);
  if (names.some((name) => !statNames.includes(name))) {
    return invalid();
  }
  return names;
}

function repoOption(value: string): string {
  const requested = value.toLowerCase();
  const name = requested.startsWith(`${project.username}/`)
    ? requested.slice(project.username.length + 1)
    : requested;
  if (!project.pinnedRepositories.includes(name)) {
    throw new RequestError(404, "Repository unavailable.");
  }
  return name;
}

const styleRules = {
  hide_border: booleanOption,
  border_radius: numberOption(0, 40, false),
  disable_animations: booleanOption,
};

const commonRules = {
  ...styleRules,
  locale: (value: string) => (isLocaleAvailable(value) ? value : invalid()),
};

const statsRules = {
  ...commonRules,
  hide: statList,
  show: statList,
  hide_title: booleanOption,
  hide_rank: booleanOption,
  rank_icon: oneOf("default", "github", "percentile"),
  show_icons: booleanOption,
  include_all_commits: booleanOption,
  commits_year: (value: string) =>
    numberOption(2008, new Date().getUTCFullYear())(value),
  custom_title: titleOption,
  card_width: numberOption(1, 900),
  line_height: numberOption(15, 50),
  number_format: oneOf("short", "long"),
  number_precision: numberOption(0, 2),
  text_bold: booleanOption,
};

const languageRules = {
  ...commonRules,
  hide: listOption,
  hide_title: booleanOption,
  card_width: numberOption(1, 900),
  layout: oneOf("compact", "normal", "donut", "donut-vertical", "pie"),
  custom_title: titleOption,
  langs_count: numberOption(1, 20),
  size_weight: numberOption(0, 3, false),
  count_weight: numberOption(0, 3, false),
  hide_progress: booleanOption,
  hide_values: booleanOption,
  stats_format: oneOf("percentages", "bytes"),
};

const wakatimeRules = {
  ...commonRules,
  demo: booleanOption,
  username: (value: string) => (isWakaTimeUsername(value) ? value : invalid()),
  hide: listOption,
  hide_title: booleanOption,
  hide_progress: booleanOption,
  custom_title: titleOption,
  card_width: numberOption(315, 900),
  line_height: numberOption(15, 50),
  layout: (value: string) =>
    value === "default" ? "normal" : oneOf("normal", "compact")(value),
  langs_count: numberOption(1, 20),
  display_format: oneOf("time", "percent"),
};

const pinRules = {
  ...commonRules,
  repo: repoOption,
  show_owner: booleanOption,
  description_lines_count: numberOption(1, 3),
  card_width: numberOption(1, 900),
  show_icons: booleanOption,
  number_format: oneOf("short", "long"),
  text_bold: booleanOption,
  line_height: numberOption(15, 50),
};

const gistRules = {
  ...styleRules,
  demo: booleanOption,
  id: (value: string) => (isGistId(value) ? value.toLowerCase() : invalid()),
  show_owner: booleanOption,
  browser_rendering: booleanOption,
};

const contributionRules = {
  ...styleRules,
  year: (value: string) => {
    const now = Date.now();
    return numberOption(
      earliestContributionYear(now),
      new Date(now).getUTCFullYear(),
    )(value);
  },
};

const rules = {
  stats: statsRules,
  "top-langs": languageRules,
  wakatime: wakatimeRules,
  pin: pinRules,
  gist: gistRules,
  streak: { ...contributionRules, card_width: numberOption(495, 900) },
  combined: {
    ...contributionRules,
    langs_count: languageRules.langs_count,
    rank_icon: statsRules.rank_icon,
    hide_rank: statsRules.hide_rank,
  },
};
export type CardRoute = keyof typeof rules;
type Rule = (value: string) => string | number | boolean | Array<string>;
type Options<R extends CardRoute> = Partial<{
  [K in keyof (typeof rules)[R]]: (typeof rules)[R][K] extends Rule
    ? ReturnType<(typeof rules)[R][K]>
    : never;
}> &
  Partial<Record<keyof ReturnType<typeof pickColorParams>, string>>;

type ParsedCard =
  | { route: "stats"; options: Options<"stats"> }
  | { route: "top-langs"; options: Options<"top-langs"> }
  | { route: "wakatime"; options: Options<"wakatime"> }
  | { route: "pin"; options: Options<"pin"> & { repo: string } }
  | { route: "gist"; options: Options<"gist"> }
  | { route: "streak"; options: Options<"streak"> }
  | { route: "combined"; options: Options<"combined"> };

export function parseOptions(
  route: CardRoute,
  params: URLSearchParams,
  username: string,
): ParsedCard {
  const seen = new Set<string>();
  if (params.size > 32) {
    return invalid();
  }

  const colors = pickColorParams(Object.fromEntries(params));
  if (findInvalidColorParam(colors)) {
    return invalid();
  }

  const options: Record<string, ReturnType<Rule>> = {};
  const routeRules: Readonly<Record<string, Rule>> = rules[route];
  for (const [key, value] of params) {
    if (seen.has(key) || value.length > 200) {
      return invalid();
    }
    seen.add(key);

    if (
      (key === "username" && route !== "wakatime" && value === username) ||
      (key === "client" && value === "wizard")
    ) {
      continue;
    }

    if (Object.hasOwn(colors, key)) {
      const kind = key.replace(/_(light|dark)$/, "");
      if (
        (kind === "theme" && !Object.hasOwn(themes, value)) ||
        (kind !== "theme" && kind !== "bg_color" && value.includes(","))
      ) {
        return invalid();
      }
      options[key] = value;
      continue;
    }

    if (!Object.hasOwn(routeRules, key)) {
      return invalid();
    }
    options[key] = (routeRules[key] ?? invalid)(value);
  }

  if (route === "pin" && options["repo"] === undefined) {
    throw new RequestError(400, "A repository is required.");
  }
  if (options["demo"] === true) {
    if (route === "gist" && options["id"] !== undefined) {
      throw new RequestError(400, "Choose an example or a Gist ID.");
    }
    if (route === "wakatime" && options["username"] !== undefined) {
      throw new RequestError(400, "Choose an example or a WakaTime username.");
    }
  }
  return { route, options } as ParsedCard;
}
