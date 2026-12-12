import {
  api,
  gist,
  pin,
  topLangs,
  wakatime,
} from "@stats-organization/github-readme-stats-core";
import type { ApiResult } from "@stats-organization/github-readme-stats-core";
import {
  combinedCardDefaults,
  pickColorParams,
  renderCombinedCard,
  renderContributionStreak,
} from "@stats-organization/github-readme-stats-core/renderers";

import { PERSONAL_DISPLAY_NAME } from "../personal";
/** Core's api handlers are still JavaScript, so every param they destructure is inferred as required. */
type CardHandler = (query: Record<string, string>) => Promise<ApiResult>;

const CARD_HANDLERS: Record<string, CardHandler | undefined> = {
  "/api": api as CardHandler,
  "/api/gist": gist,
  "/api/pin": pin as CardHandler,
  "/api/top-langs": topLangs as CardHandler,
  "/api/wakatime": wakatime as CardHandler,
};

/**
 * Renders a card in the browser from the URL the wizard built for it.
 * The wizard's PAT arrives through `loadConfigFromEnv` instead.
 *
 * @param url - Absolute card URL, e.g. `https://host/api/top-langs?username=x`.
 * @returns The rendered card, or the rendered error card when a param is rejected.
 * @throws When `url` is not one of the card endpoints.
 */
export async function renderCard(url: string): Promise<ApiResult> {
  const { pathname, searchParams } = new URL(url);
  if (pathname === "/api/streak" || pathname === "/api/combined") {
    const params = Object.fromEntries(searchParams);
    const year = Number(params["year"] ?? new Date().getUTCFullYear());
    const streak = renderContributionStreak(
      {
        total: 305,
        from: Date.UTC(year, 0, 1),
        through: Date.UTC(year, 11, 31),
        isCurrent: year === new Date().getUTCFullYear(),
        current: {
          days: 3,
          from: Date.UTC(year, 11, 29),
          to: Date.UTC(year, 11, 31),
        },
        longest: {
          days: 12,
          from: Date.UTC(year, 5, 1),
          to: Date.UTC(year, 5, 12),
        },
      },
      {
        ...pickColorParams(params),
        ...(pathname === "/api/combined" ? combinedCardDefaults.streak : {}),
        disable_animations: params["disable_animations"] === "true",
      },
    );
    if (pathname === "/api/streak") {
      return { status: "success", content: streak };
    }

    const statsParams = {
      ...params,
      show_icons: String(combinedCardDefaults.stats.show_icons),
      include_all_commits: String(
        combinedCardDefaults.stats.include_all_commits,
      ),
      card_width: String(combinedCardDefaults.stats.card_width),
      disable_animations: "true",
      hide_rank: String(combinedCardDefaults.stats.hide_rank),
      custom_title: `${PERSONAL_DISPLAY_NAME}'s GitHub Stats`,
    };
    const languageParams = {
      ...params,
      layout: combinedCardDefaults.languages.layout,
      card_width: String(combinedCardDefaults.languages.card_width),
      disable_animations: "true",
      langs_count:
        params["langs_count"] ??
        String(combinedCardDefaults.languages.langs_count),
    };
    const [stats, languages] = await Promise.all([
      (api as CardHandler)(statsParams),
      (topLangs as CardHandler)(languageParams),
    ]);
    return {
      status: "success",
      content: renderCombinedCard(PERSONAL_DISPLAY_NAME, {
        stats: stats.content,
        languages: languages.content,
        streak,
      }),
    };
  }

  const handler = CARD_HANDLERS[pathname];
  if (!handler) {
    throw new Error(`No card renderer for "${pathname}"`);
  }

  return handler(Object.fromEntries(searchParams));
}
