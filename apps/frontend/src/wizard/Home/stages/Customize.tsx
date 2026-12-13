import { useId, useState } from "react";
import type { JSX } from "react";

import {
  DEMO_GIST,
  DEMO_REPO,
  DEMO_USER,
  DEMO_WAKATIME_USER,
} from "../../../constants";
import {
  PERSONAL_CONTRIBUTIONS_FROM,
  PERSONAL_CONTRIBUTION_HISTORY_YEARS,
  PERSONAL_MODE,
  PUBLIC_PIN_REPOSITORIES,
} from "../../../personal";
import { useIsAuthenticated } from "../../../redux/selectors/userSelectors";
import { LinkExternal } from "../../../shared/LinkExternal";
import { CardImage } from "../../components/Card/CardImage";
import { CheckboxSection } from "../../components/Home/CheckboxSection";
import { LanguagesLayoutSection } from "../../components/Home/LanguagesLayoutSection";
import { NumericSection } from "../../components/Home/NumericSection";
import { Section } from "../../components/Home/Section";
import { StatsRankSection } from "../../components/Home/StatsRankSection";
import { TextSection } from "../../components/Home/TextSection";
import { WakatimeLayoutSection } from "../../components/Home/WakatimeLayoutSection";
import { docsUrl } from "../../docsUrl";
import {
  CATEGORY_BY_CARD_TYPE,
  CardCategory,
  CardType,
} from "../../models/CardType";
import type { CardUrlBuilder } from "../../models/CardUrl";
import type { StageIndex } from "../../models/Stage";
import {
  PUBLIC_GIST_ID,
  PUBLIC_WAKATIME_USERNAME,
  publicGistId,
  publicWakatimeUsername,
} from "../buildCardUrl";
import type { CardOptions } from "../cardOptions";

/**
 * Extract the trailing path segments from pasted text, so pasting a full
 * GitHub URL yields just the username (1 segment), owner/repo (2), or Gist id (1).
 */
function pastedPathTail(text: string, segments: number): string {
  let value = text;
  if (value.endsWith("/")) {
    value = value.slice(0, -1);
  }
  const parts = value.split("/");
  if (parts.length > segments) {
    value = parts.slice(-segments).join("/");
  }
  return value;
}

interface CustomizeStageProps {
  selectedCard: CardType;
  options: CardOptions;
  onOptionChange: <K extends keyof CardOptions>(
    key: K,
    value: CardOptions[K],
  ) => void;
  card: CardUrlBuilder;
  setStage: (stageIndex: StageIndex) => void;
}

export function CustomizeStage({
  selectedCard,
  options,
  onOptionChange,
  card,
  setStage,
}: CustomizeStageProps): JSX.Element {
  const cardType = selectedCard;
  const isAuthenticated = useIsAuthenticated();
  const yearId = useId();
  const dataSourceId = useId();
  const publicProfileId = useId();
  const publicProfileHintId = useId();
  const hasStreak =
    cardType === CardType.STREAK || cardType === CardType.COMBINED;
  const [currentYear] = useState(() => new Date().getUTCFullYear());
  const firstYear = Math.max(
    Number(PERSONAL_CONTRIBUTIONS_FROM.slice(0, 4)),
    currentYear - PERSONAL_CONTRIBUTION_HISTORY_YEARS + 1,
  );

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

  const isGist = cardType === CardType.GIST;
  const dataSource = isGist ? gistSource : wakatimeSource;
  const publicProfile = isGist ? gist : wakatimeUser;
  const profileValue = isGist
    ? publicGistId(publicProfile)
    : publicWakatimeUsername(publicProfile);
  const profilePattern = isGist ? PUBLIC_GIST_ID : PUBLIC_WAKATIME_USERNAME;
  const invalidPublicProfile =
    profileValue !== "" && !profilePattern.test(profileValue);

  return (
    <div className="w-full flex flex-wrap">
      <div className="h-auto lg:w-2/5 md:w-1/2 p-10 rounded-sm bg-base-200">
        {hasStreak && (
          <Section title="Contribution Period" titleId={yearId}>
            <p>
              Counts and streaks from the calendar visible on your GitHub
              profile.
            </p>
            <select
              aria-labelledby={yearId}
              className="text-base select select-sm w-40 mt-4"
              value={contributionYear ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                onOptionChange(
                  "contributionYear",
                  value ? Number(value) : undefined,
                );
              }}
            >
              <option value="">Full history</option>
              {Array.from(
                { length: currentYear - firstYear + 1 },
                (_, index) => {
                  const year = currentYear - index;
                  return (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  );
                },
              )}
            </select>
          </Section>
        )}
        {!PERSONAL_MODE &&
          (cardType === CardType.STATS || cardType === CardType.TOP_LANGS) && (
            <TextSection
              title="Username"
              description={
                <>
                  Enter a GitHub username.
                  <br />
                  {!isAuthenticated && (
                    <>
                      Please{" "}
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          setStage(0);
                        }}
                        className="underline text-primary"
                      >
                        log in
                      </a>{" "}
                      to change the username.
                    </>
                  )}
                </>
              }
              placeholder={`e.g. "${DEMO_USER}"`}
              value={selectedUserId}
              onValueChange={(value) => {
                onOptionChange("selectedUserId", value);
              }}
              onPaste={(e) => {
                e.preventDefault();
                // if the user pasted a full GitHub URL, extract username
                onOptionChange(
                  "selectedUserId",
                  pastedPathTail(e.clipboardData.getData("text"), 1),
                );
              }}
              disabled={!isAuthenticated}
            />
          )}
        {PERSONAL_MODE && cardType === CardType.PIN && (
          <label className="block mb-4 font-semibold">
            Repository
            <select
              className="select mt-2 block"
              value={repo}
              onChange={(event) => {
                onOptionChange("repo", event.target.value);
              }}
            >
              {PUBLIC_PIN_REPOSITORIES.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!PERSONAL_MODE && cardType === CardType.PIN && (
          <TextSection
            title="Repository"
            description={
              <>
                Enter a repository in <code>owner/repo</code> format.
                <br />
                {!isAuthenticated && (
                  <>
                    Please{" "}
                    <a
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        setStage(0);
                      }}
                      className="underline text-primary"
                    >
                      log in
                    </a>{" "}
                    to change the repo.
                  </>
                )}
              </>
            }
            placeholder={`e.g. "${DEMO_REPO}"`}
            value={repo}
            onValueChange={(value) => {
              onOptionChange("repo", value);
            }}
            onPaste={(e) => {
              e.preventDefault();
              // if the user pasted a full GitHub URL, extract owner/repo
              onOptionChange(
                "repo",
                pastedPathTail(e.clipboardData.getData("text"), 2),
              );
            }}
            disabled={!isAuthenticated}
          />
        )}
        {PERSONAL_MODE && (isGist || cardType === CardType.WAKATIME) && (
          <Section title="Data Source" titleId={dataSourceId}>
            <select
              aria-labelledby={dataSourceId}
              className="text-base select select-sm w-52 mt-2"
              value={dataSource}
              onChange={(event) => {
                onOptionChange(
                  isGist ? "gistSource" : "wakatimeSource",
                  event.target.value === "public" ? "public" : "example",
                );
              }}
            >
              <option value="example">Example data</option>
              <option value="public">
                {isGist ? "Public GitHub Gist" : "Public WakaTime profile"}
              </option>
            </select>
          </Section>
        )}
        {PERSONAL_MODE &&
          (isGist || cardType === CardType.WAKATIME) &&
          dataSource === "public" && (
            <Section
              title={isGist ? "Gist ID" : "WakaTime Username"}
              titleId={publicProfileId}
            >
              <p>
                {isGist
                  ? "Enter a public Gist ID or paste a Gist URL owned by this GitHub account. Leave blank to use the first public Gist."
                  : "Enter a public WakaTime username or paste its profile URL. Leave blank to use the configured profile."}
              </p>
              <input
                aria-labelledby={publicProfileId}
                aria-invalid={invalidPublicProfile || undefined}
                aria-describedby={
                  invalidPublicProfile ? publicProfileHintId : undefined
                }
                className="input mt-2 w-3/4 min-w-48 max-w-xl"
                type="text"
                value={publicProfile}
                placeholder={isGist ? "Use first public Gist" : "@username"}
                onChange={(event) => {
                  onOptionChange(
                    isGist ? "gist" : "wakatimeUser",
                    event.target.value,
                  );
                }}
              />
              {invalidPublicProfile && (
                <p id={publicProfileHintId} className="mt-2 text-error">
                  {isGist
                    ? "Use a hexadecimal Gist ID or a gist.github.com URL."
                    : "Use a WakaTime username other than current. Enter up to 64 letters, numbers, underscores, dots, or hyphens, starting with a letter, number, or underscore."}
                </p>
              )}
            </Section>
          )}
        {!PERSONAL_MODE && cardType === CardType.GIST && (
          <TextSection
            title="Repository"
            description={
              <>
                Enter a Gist id.
                <br />
                {!isAuthenticated && (
                  <>
                    Please{" "}
                    <a
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        setStage(0);
                      }}
                      className="underline text-primary"
                    >
                      log in
                    </a>{" "}
                    to change the gist id.
                  </>
                )}
              </>
            }
            placeholder={`e.g. "${DEMO_GIST}"`}
            value={gist}
            onValueChange={(value) => {
              onOptionChange("gist", value);
            }}
            onPaste={(e) => {
              e.preventDefault();
              // if the user pasted a full GitHub URL, extract Gist ID
              onOptionChange(
                "gist",
                pastedPathTail(e.clipboardData.getData("text"), 1),
              );
            }}
            disabled={!isAuthenticated}
          />
        )}
        {!PERSONAL_MODE && cardType === CardType.WAKATIME && (
          <TextSection
            title="WakaTime Username"
            description={
              <>
                Set your{" "}
                <LinkExternal
                  href="https://wakatime.com/"
                  className="underline text-primary"
                >
                  WakaTime
                </LinkExternal>{" "}
                username to fetch your stats.
              </>
            }
            placeholder={`e.g. "${DEMO_WAKATIME_USER}"`}
            value={wakatimeUser}
            onValueChange={(value) => {
              onOptionChange("wakatimeUser", value);
            }}
          />
        )}
        {cardType === CardType.STATS && (
          <CheckboxSection
            title={PERSONAL_MODE ? "Show Additional Stats?" : "Show All Stats?"}
            text={
              PERSONAL_MODE
                ? "Show merged pull requests, merge percentage, and pull requests reviewed."
                : "Show all available statistics."
            }
            question={
              PERSONAL_MODE ? "Show additional stats?" : "Show all stats?"
            }
            checked={showAllStats}
            onCheckedChange={(checked) => {
              onOptionChange("showAllStats", checked);
            }}
          />
        )}
        {(cardType === CardType.STATS || cardType === CardType.COMBINED) && (
          <StatsRankSection
            selectedOption={selectedStatsRank}
            onOptionChange={(option) => {
              onOptionChange("selectedStatsRank", option);
            }}
          />
        )}
        {cardType === CardType.STATS && (
          <CheckboxSection
            title="Show Icons?"
            text="Show icons next to all stats."
            question="Show icons?"
            checked={showIcons}
            onCheckedChange={(checked) => {
              onOptionChange("showIcons", checked);
            }}
          />
        )}
        {cardType === CardType.STATS && (
          <CheckboxSection
            title="Include All Commits?"
            text="Count total commits or just commits of the last 365 days."
            question="Include all commits?"
            checked={includeAllCommits}
            onCheckedChange={(checked) => {
              onOptionChange("includeAllCommits", checked);
            }}
          />
        )}
        {cardType === CardType.TOP_LANGS && (
          <LanguagesLayoutSection
            selectedLanguageLayoutOption={selectedLanguagesLayout}
            onLanguageLayoutOptionChange={(option) => {
              onOptionChange("selectedLanguagesLayout", option);
            }}
          />
        )}
        {cardType === CardType.WAKATIME && (
          <WakatimeLayoutSection
            selectedOption={selectedWakatimeLayout}
            onOptionChange={(option) => {
              onOptionChange("selectedWakatimeLayout", option);
            }}
          />
        )}
        {(cardType === CardType.TOP_LANGS ||
          cardType === CardType.COMBINED ||
          cardType === CardType.WAKATIME) && (
          <NumericSection
            title="Language Count"
            description={
              <>
                Set the number of languages to be shown.
                <br />
                Leave empty for default count.
              </>
            }
            value={langsCount}
            onValueChange={(value) => {
              onOptionChange(
                "langsCount",
                value !== undefined &&
                  (cardType === CardType.COMBINED ||
                    (PERSONAL_MODE && cardType === CardType.WAKATIME))
                  ? Math.max(1, Math.min(value, 20))
                  : value,
              );
            }}
            min={1}
            max={20}
          />
        )}
        {cardType === CardType.TOP_LANGS && (
          <CheckboxSection
            title="Hide Values?"
            text="Hide language percentages or bytes while keeping the selected layout visible."
            question="Hide values?"
            checked={hideValues}
            onCheckedChange={(checked) => {
              onOptionChange("hideValues", checked);
            }}
          />
        )}
        {cardType === CardType.WAKATIME && (
          <CheckboxSection
            title="Show Percentages?"
            text="Show time spent in hours or percentages."
            question="Show percentages?"
            checked={usePercent}
            onCheckedChange={(checked) => {
              onOptionChange("usePercent", checked);
            }}
          />
        )}
        {(cardType === CardType.STATS ||
          cardType === CardType.TOP_LANGS ||
          cardType === CardType.WAKATIME) && (
          <CheckboxSection
            title="Show Title?"
            text="Shows a title at the top of the card."
            question="Show title?"
            checked={showTitle}
            onCheckedChange={(checked) => {
              onOptionChange("showTitle", checked);
            }}
          />
        )}
        {(cardType === CardType.STATS || cardType === CardType.WAKATIME) && (
          <TextSection
            title="Custom Title"
            description={
              <>
                Set a custom title for the card.
                <br />
                Leave empty for default title.
              </>
            }
            placeholder='e.g. "My GitHub Stats"'
            maxLength={PERSONAL_MODE ? 80 : undefined}
            value={customTitle}
            onValueChange={(value) => {
              onOptionChange("customTitle", value);
            }}
          />
        )}
        {CATEGORY_BY_CARD_TYPE[cardType] === CardCategory.REPO && (
          <CheckboxSection
            title="Show Owner?"
            text={
              PERSONAL_MODE && cardType === CardType.GIST
                ? "Shows the owner name next to the Gist filename."
                : "Shows the repo owner's name next to the repo name."
            }
            question="Show owner?"
            checked={showOwner}
            onCheckedChange={(checked) => {
              onOptionChange("showOwner", checked);
            }}
          />
        )}
        {cardType === CardType.PIN && (
          <NumericSection
            title="Description Lines Count"
            description={
              <>
                Set the number of lines for the description. Will be clamped
                between 1 and 3.
                <br />
                Leave empty for automatic adjustment.
              </>
            }
            value={descriptionLines}
            onValueChange={(value) => {
              onOptionChange("descriptionLines", value);
            }}
            min={1}
            max={3}
          />
        )}
        <CheckboxSection
          title="Enable Animations?"
          question="Enable animations?"
          checked={enableAnimations}
          onCheckedChange={(checked) => {
            onOptionChange("enableAnimations", checked);
          }}
        />
        <div className="pl-10 pr-10">
          For more customization options check the{" "}
          <LinkExternal
            href={docsUrl("customization/common-options")}
            className="underline text-primary"
          >
            customization documentation
          </LinkExternal>{" "}
          after copying your card URL.
        </div>
      </div>
      <div className="w-full lg:w-3/5 md:w-1/2 object-center pt-5 md:pt-0 pl-0 md:pl-5 lg:pl-0">
        <div className="w-full lg:w-3/5 mx-auto flex flex-col justify-center sticky top-[calc(var(--sl-nav-height)+var(--wizard-progress-height,6rem)+2rem)]">
          <CardImage card={card} stage={2} />
        </div>
      </div>
    </div>
  );
}
