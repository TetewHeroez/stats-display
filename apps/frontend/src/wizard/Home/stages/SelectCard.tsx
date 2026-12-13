import { useMemo } from "react";
import type { JSX } from "react";

import {
  DEMO_GIST,
  DEMO_REPO,
  DEMO_USER,
  DEMO_WAKATIME_USER,
} from "../../../constants";
import {
  PERSONAL_MODE,
  PERSONAL_USERNAME,
  PUBLIC_PIN_REPOSITORIES,
} from "../../../personal";
import { useUserId } from "../../../redux/selectors/userSelectors";
import { Card } from "../../components/Card/Card";
import { CardCategory, CardType } from "../../models/CardType";
import { cardUrl } from "../../models/CardUrl";
import type { CardUrlBuilder } from "../../models/CardUrl";
import { getCardThemeDefault } from "../../models/cardThemeDefault";
import { useIsDarkTheme } from "../../useIsDarkTheme";

interface SelectCardStageProps {
  selectedCardType: CardType;
  onCardTypeChange: (cardType: CardType) => void;
}

export function SelectCardStage({
  selectedCardType,
  onCardTypeChange,
}: SelectCardStageProps): JSX.Element {
  const upstreamUserId = useUserId(DEMO_USER);
  const userId = PERSONAL_MODE ? PERSONAL_USERNAME : upstreamUserId;
  const isDark = useIsDarkTheme();

  const options = useMemo<
    Array<{
      title: string;
      description: string;
      demoCard: CardUrlBuilder;
      cardType: CardType;
    }>
  >(
    () => [
      {
        title: "GitHub Stats Card",
        description: "your overall GitHub statistics",
        demoCard: cardUrl(CardType.STATS).username(userId).includeAllCommits(),
        cardType: CardType.STATS,
      },
      {
        title: "Top Languages Card",
        description: "your most frequently used languages",
        demoCard: cardUrl(CardType.TOP_LANGS).username(userId).langsCount(4),
        cardType: CardType.TOP_LANGS,
      },
      ...(PERSONAL_MODE
        ? [
            {
              title: "Contribution Streak",
              description: "your total contributions and GitHub streaks",
              demoCard: cardUrl(CardType.STREAK),
              cardType: CardType.STREAK,
            },
            {
              title: "Combined GitHub Cards",
              description: "Stats, Top Languages, and Streak in one SVG",
              demoCard: cardUrl(CardType.COMBINED),
              cardType: CardType.COMBINED,
            },
          ]
        : []),
      {
        title: "GitHub Extra Pin",
        description:
          "pin more than 6 repositories in your profile using a GitHub profile readme",
        demoCard: cardUrl(CardType.PIN).repo(
          PERSONAL_MODE ? (PUBLIC_PIN_REPOSITORIES[0] ?? "") : DEMO_REPO,
        ),
        cardType: CardType.PIN,
      },
      {
        title: "GitHub Gist Pin",
        description: PERSONAL_MODE
          ? `Public Gists from ${PERSONAL_USERNAME}`
          : "pin gists in your GitHub profile using a GitHub profile readme",
        demoCard: PERSONAL_MODE
          ? cardUrl(CardType.GIST)
          : cardUrl(CardType.GIST).gistId(DEMO_GIST),
        cardType: CardType.GIST,
      },
      {
        title: "WakaTime Card",
        description: PERSONAL_MODE
          ? "Public coding activity from the project WakaTime profile"
          : "your coding activity from WakaTime",
        demoCard: (PERSONAL_MODE
          ? cardUrl(CardType.WAKATIME)
          : cardUrl(CardType.WAKATIME).username(DEMO_WAKATIME_USER)
        )
          .langsCount(6)
          .cardWidth(450),
        cardType: CardType.WAKATIME,
      },
    ],
    [userId],
  );

  return (
    <div className="w-full flex flex-wrap">
      {options.map((card) => {
        // Show dark-themed demo cards in dark mode so they fit the surroundings.
        const hasStreak =
          card.cardType === CardType.STREAK ||
          card.cardType === CardType.COMBINED;
        const demoCard = hasStreak
          ? card.demoCard.theme(getCardThemeDefault(isDark, CardCategory.USER))
          : isDark
            ? card.demoCard.theme("github_dark")
            : card.demoCard;
        return (
          <button
            className="max-w-full p-2 lg:p-4"
            key={card.cardType}
            type="button"
            onClick={() => {
              onCardTypeChange(card.cardType);
            }}
          >
            <Card
              title={card.title}
              description={card.description}
              card={demoCard}
              selected={selectedCardType === card.cardType}
              fixedSize
              stage={1}
            />
          </button>
        );
      })}
    </div>
  );
}
