import { DEFAULT_OPTION as LANGUAGES_DEFAULT_LAYOUT } from "../components/Home/LanguagesLayoutSection";
import { DEFAULT_OPTION as STATS_DEFAULT_RANK } from "../components/Home/StatsRankSection";
import { DEFAULT_OPTION as WAKATIME_DEFAULT_LAYOUT } from "../components/Home/WakatimeLayoutSection";
import { CardType } from "../models/CardType";
import { cardUrl } from "../models/CardUrl";
import type { CardUrlBuilder } from "../models/CardUrl";

import type { CardOptions } from "./cardOptions";

export const PUBLIC_GIST_ID = /^[a-f0-9]{1,32}$/;
export const PUBLIC_WAKATIME_USERNAME = /^(?!current$)\w[\w.-]{0,63}$/i;

export function publicGistId(value: string): string {
  const input = value.trim();
  const gistUrl =
    /^https:\/\/gist\.github\.com\/([^/?#]+)(?:\/([^/?#]+))?/i.exec(input);
  return (gistUrl?.[2] ?? gistUrl?.[1] ?? input).toLowerCase();
}

export function publicWakatimeUsername(value: string): string {
  const input = value.trim();
  const profileUrl =
    /^https:\/\/(?:www\.)?wakatime\.com\/@([^/?#]+)\/?(?:[?#].*)?$/i.exec(
      input,
    );
  return profileUrl?.[1] ?? input.replace(/^@(?=.)/, "");
}

export function buildCardUrl(
  userId: string,
  selectedCard: CardType,
  options: CardOptions,
  personalMode = false,
): CardUrlBuilder {
  const {
    selectedUserId,
    repo,
    gist,
    gistSource,
    wakatimeUser,
    wakatimeSource,
    selectedStatsRank,
    selectedLanguagesLayout,
    selectedWakatimeLayout,
    showTitle,
    showOwner,
    descriptionLines,
    customTitle,
    langsCount,
    contributionYear,
    hideValues,
    showAllStats,
    showIcons,
    includeAllCommits,
    enableAnimations,
    usePercent,
  } = options;

  switch (selectedCard) {
    case CardType.STATS: {
      let url = cardUrl(CardType.STATS);
      if (selectedUserId) {
        url = url.username(selectedUserId);
      }
      if (selectedStatsRank !== STATS_DEFAULT_RANK) {
        if (selectedStatsRank.value === "hide_rank") {
          url = url.hideRank();
        } else {
          url = url.rankIcon(selectedStatsRank.value);
        }
      }
      if (!showTitle) {
        url = url.hideTitle();
      }
      if (customTitle) {
        url = url.customTitle(customTitle);
      }
      if (showAllStats) {
        url = url.show(
          personalMode
            ? "prs_merged,prs_merged_percentage,prs_reviewed"
            : "reviews,discussions_started,discussions_answered,prs_merged,prs_merged_percentage,prs_commented,prs_reviewed,issues_commented,contributions,all_time_contribs",
        );
      }
      if (showIcons) {
        url = url.showIcons();
      }
      if (includeAllCommits) {
        url = url.includeAllCommits();
      }
      if (!enableAnimations) {
        url = url.disableAnimations();
      }
      return url;
    }

    case CardType.TOP_LANGS: {
      let url = cardUrl(CardType.TOP_LANGS);
      if (selectedUserId) {
        url = url.username(selectedUserId);
      }
      if (selectedLanguagesLayout !== LANGUAGES_DEFAULT_LAYOUT) {
        if (selectedLanguagesLayout.value === "hide_progress") {
          url = url.hideProgress();
        } else {
          url = url.layout(selectedLanguagesLayout.value);
        }
      }
      if (!showTitle) {
        url = url.hideTitle();
      }
      if (langsCount) {
        url = url.langsCount(langsCount);
      }
      if (hideValues) {
        url = url.hideValues();
      }
      if (!enableAnimations) {
        url = url.disableAnimations();
      }
      return url;
    }

    case CardType.STREAK:
    case CardType.COMBINED: {
      let url = cardUrl(selectedCard);
      if (contributionYear !== undefined) {
        url = url.year(contributionYear);
      }
      if (selectedCard === CardType.COMBINED) {
        if (langsCount) {
          url = url.langsCount(langsCount);
        }
        if (selectedStatsRank !== STATS_DEFAULT_RANK) {
          url =
            selectedStatsRank.value === "hide_rank"
              ? url.hideRank()
              : url.rankIcon(selectedStatsRank.value);
        }
      }
      return enableAnimations ? url : url.disableAnimations();
    }

    case CardType.PIN: {
      /**
       * We should use the name of the logged-in user, not the value entered in the
       * username field in step 3.
       *
       * This input is not shown when the PIN card type is selected,
       * but it may still contain a different value if the user previously chose another card type.
       *
       * For example,
       * 1. the user could select the STATS card
       * 2. enter a username
       * 3. then go back and switch to the PIN card, leaving the old value behind.
       *
       * @see https://github.com/stats-organization/github-stats-extended/pull/73#discussion_r2792177515
       */
      let url = cardUrl(CardType.PIN);
      if (userId) {
        url = url.username(userId);
      }
      if (repo) {
        url = url.repo(repo);
      }
      if (showOwner) {
        url = url.showOwner();
      }
      if (descriptionLines) {
        url = url.descriptionLines(descriptionLines);
      }
      if (enableAnimations) {
        url = url.disableAnimations(false);
      }
      return url;
    }

    case CardType.GIST: {
      let url = cardUrl(CardType.GIST);
      const id = personalMode ? publicGistId(gist) : gist;
      if (personalMode && gistSource === "example") {
        url = url.demo();
      } else if (id) {
        url = url.gistId(id);
      }
      if (showOwner) {
        url = url.showOwner();
      }
      if (!enableAnimations) {
        url = url.disableAnimations();
      }
      return url;
    }

    case CardType.WAKATIME: {
      let url = cardUrl(CardType.WAKATIME);
      const username = personalMode
        ? publicWakatimeUsername(wakatimeUser)
        : wakatimeUser;
      if (personalMode && wakatimeSource === "example") {
        url = url.demo();
      } else if (username) {
        url = url.username(username);
      }
      if (selectedWakatimeLayout !== WAKATIME_DEFAULT_LAYOUT) {
        if (selectedWakatimeLayout.value === "hide_progress") {
          url = url.hideProgress().cardWidth(315);
        } else {
          url = url.layout(selectedWakatimeLayout.value);
        }
      }
      if (!showTitle) {
        url = url.hideTitle();
      }
      if (customTitle) {
        url = url.customTitle(customTitle);
      }
      if (langsCount) {
        url = url.langsCount(langsCount);
      }
      if (!enableAnimations) {
        url = url.disableAnimations();
      }
      if (usePercent) {
        url = url.displayFormat("percent");
      }
      return url;
    }

    default:
      selectedCard satisfies never;
      throw new Error(`unknown card type: ${selectedCard as string}`);
  }
}
