import axios from "axios";
import { useEffect, useMemo, useState } from "react";

import {
  CARD_PROTOCOL,
  DEMO_GIST,
  DEMO_REPO,
  DEMO_USER,
  DEMO_WAKATIME_USER,
  HOST,
} from "../../constants";
import { PERSONAL_MODE } from "../../personal";
import { CardType } from "../models/CardType";
import type { CardUrlBuilder } from "../models/CardUrl";

/** Per-card metadata for the final display stage. */
export interface CardDescriptor {
  /** Sample identity shown to guests (e.g. a sample username or repo). */
  guestHint: string;
  /** URL the card image links to when clicked. */
  link: string;
  alt?: string;
}

interface UseCardDescriptorOptions {
  selectedCard: CardType;
  /** Themed builder used to derive the stats/top-langs card link. */
  themeBuilder: CardUrlBuilder;
  repo: string;
  userId: string;
  wakatimeUser: string;
  gist: string;
}

/**
 * Resolve the per-card metadata (guest hint + link) for the display stage,
 * fetching the Gist's public URL as a side effect when needed.
 */
export function useCardDescriptor({
  selectedCard,
  themeBuilder,
  repo,
  userId,
  wakatimeUser,
  gist,
}: UseCardDescriptorOptions): CardDescriptor {
  const [gistUrl, setGistUrl] = useState("");

  useEffect(() => {
    if (PERSONAL_MODE) {
      return;
    }
    async function fetchGistURL() {
      try {
        const result = await axios.get<{ html_url: string }>(
          `https://api.github.com/gists/${gist}`,
        );
        setGistUrl(result.data.html_url);
      } catch (error) {
        console.error(error);
      }
    }
    void fetchGistURL();
  }, [gist]);

  return useMemo<CardDescriptor>(() => {
    const pinRepo = repo.includes("/") ? repo : `${userId}/${repo}`;
    const statsCardLink = themeBuilder.toApiUrl(HOST, CARD_PROTOCOL);
    const gistId = gist.trim().toLowerCase();
    const publicGistLink = /^[a-f0-9]{1,32}$/.test(gistId)
      ? `https://gist.github.com/${userId}/${gistId}`
      : statsCardLink;

    const descriptors: Record<CardType, CardDescriptor> = {
      [CardType.STATS]: {
        guestHint: `username "${DEMO_USER}"`,
        link: statsCardLink,
      },
      [CardType.TOP_LANGS]: {
        guestHint: `username "${DEMO_USER}"`,
        link: statsCardLink,
      },
      [CardType.STREAK]: {
        guestHint: "",
        link: statsCardLink,
        alt: "GitHub Contribution Streak",
      },
      [CardType.COMBINED]: {
        guestHint: "",
        link: statsCardLink,
        alt: "GitHub Stats, Top Languages, and Contribution Streak",
      },
      [CardType.PIN]: {
        guestHint: `repo "${DEMO_REPO}"`,
        link: `https://github.com/${pinRepo}`,
      },
      [CardType.GIST]: {
        guestHint: `Gist ID "${DEMO_GIST}"`,
        link: PERSONAL_MODE ? publicGistLink : gistUrl,
        alt: "GitHub Gist Pin",
      },
      [CardType.WAKATIME]: {
        guestHint: `WakaTime username "${DEMO_WAKATIME_USER}"`,
        link: PERSONAL_MODE
          ? statsCardLink
          : `https://wakatime.com/@${wakatimeUser}`,
        alt: "WakaTime Stats",
      },
    };

    return descriptors[selectedCard];
  }, [selectedCard, themeBuilder, repo, userId, gist, gistUrl, wakatimeUser]);
}
