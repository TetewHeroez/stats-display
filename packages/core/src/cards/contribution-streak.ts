import { Card } from "../common/Card.js";
import { resolveColorModes } from "../common/color.js";
import { encodeHTML } from "../common/html.js";
import { getStreakColors } from "../themes/streak.js";

import type { CardOptions, CommonCardOptions } from "./options.js";

export interface StreakRange {
  days: number;
  from: number;
  to: number;
}

export interface ContributionStreak {
  total: number;
  from: number;
  through: number;
  isCurrent: boolean;
  current: StreakRange | null;
  longest: StreakRange | null;
}

const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatDate(date: Date, includeYear: boolean): string {
  const month = months[date.getUTCMonth()];
  if (month === undefined) {
    throw new RangeError("Invalid contribution date.");
  }
  const label = `${month} ${date.getUTCDate()}`;
  return includeYear ? `${label}, ${date.getUTCFullYear()}` : label;
}

function dateRange(from: number, to: number, referenceYear?: number): string {
  const last = new Date(to);
  const endYear = last.getUTCFullYear();
  const end = formatDate(last, endYear !== referenceYear);
  if (from === to) {
    return end;
  }
  const first = new Date(from);
  return `${formatDate(first, first.getUTCFullYear() !== endYear)} – ${end}`;
}

function formatCount(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

const palette = ({
  sideNumber,
  sideLabel,
  currentNumber,
  currentLabel,
  date,
  ringColor,
  fire,
  divider,
}: ReturnType<typeof getStreakColors>) => `
  .streak-value { fill: ${sideNumber}; }
  .streak-label { fill: ${sideLabel}; }
  .streak-current-value { fill: ${currentNumber}; }
  .streak-current-label { fill: ${currentLabel}; }
  .streak-date { fill: ${date}; }
  .streak-ring { stroke: ${ringColor}; }
  .streak-flame { fill: ${fire}; }
  .streak-divider { stroke: ${divider}; }
`;

// Flame silhouette from Streak Stats by Jonah Lawrence (MIT, see LICENSE).
const flamePath = `M1.5 0.67 C1.5 0.67 2.24 3.32 2.24 5.47 C2.24 7.53 0.89 9.2 -1.17 9.2
  C-3.23 9.2 -4.79 7.53 -4.79 5.47 L-4.76 5.11 C-6.78 7.51 -8 10.62 -8 13.99
  C-8 18.41 -4.42 22 0 22 C4.42 22 8 18.41 8 13.99 C8 8.6 5.41 3.79 1.5 0.67 Z
  M-0.29 19 C-2.07 19 -3.51 17.6 -3.51 15.86 C-3.51 14.24 -2.46 13.1 -0.7 12.74
  C1.07 12.38 2.9 11.53 3.92 10.16 C4.31 11.45 4.51 12.81 4.51 14.2 C4.51 16.85 2.36 19 -0.29 19 Z`;

const ringAnimation = `
  @media (prefers-reduced-motion: no-preference) {
    .streak-ring {
      stroke-dasharray: 1;
      animation: draw-streak-ring 1.1s ease-out both;
    }
    @keyframes draw-streak-ring {
      from { stroke-dashoffset: 1; }
      to { stroke-dashoffset: 0; }
    }
  }
`;

export function renderContributionStreak(
  streak: ContributionStreak,
  options: CardOptions<
    CommonCardOptions & { card_width: number; disable_animations: boolean }
  > = {},
): string {
  const { lightColors, darkColors } = resolveColorModes(
    options,
    getStreakColors,
  );
  const currentLabel = streak.isCurrent ? "Current Streak" : "Year-end Streak";
  const width = options.card_width ?? 495;
  const column = width / 3;
  const card = new Card({
    width,
    height: 225,
    border_radius: options.border_radius,
    colors: { light: lightColors, dark: darkColors },
  });
  card.setHideTitle(true);
  card.setHideBorder(options.hide_border ?? false);
  if (options.disable_animations) {
    card.disableAnimations();
  }
  card.setAccessibilityLabel({
    title: "GitHub Contribution Streak",
    desc: `${formatCount(streak.total)} contributions visible on the GitHub profile. ${currentLabel}: ${streak.current?.days ?? 0} days. Longest streak: ${streak.longest?.days ?? 0} days.`,
  });
  card.setCSS({
    light: () => `
      .streak-metrics { text-anchor: middle; font-family: 'Segoe UI', Ubuntu, sans-serif; }
      .streak-value { font-size: 28px; font-weight: 700; }
      .streak-label { font-size: 14px; }
      .streak-current-label { font-weight: 700; }
      .streak-date { font-size: 12px; }
      ${palette(lightColors)}
      ${options.disable_animations ? "" : ringAnimation}
    `,
    dark: () => (darkColors ? palette(darkColors) : ""),
  });

  const currentYear = streak.isCurrent
    ? new Date(streak.through).getUTCFullYear()
    : undefined;
  const current = streak.current
    ? dateRange(streak.current.from, streak.current.to, currentYear)
    : "";
  const longest = streak.longest
    ? dateRange(streak.longest.from, streak.longest.to, currentYear)
    : "";
  const range = streak.isCurrent
    ? `${formatDate(new Date(streak.from), true)} – Present`
    : dateRange(streak.from, streak.through);

  return card.render(`
    <g class="streak-metrics">
      <path class="streak-divider" d="M${column} 3v142 M${column * 2} 3v142"
        stroke-linecap="square" vector-effect="non-scaling-stroke"/>
      <g transform="translate(${column / 2},0)">
        <text class="streak-value" y="55" data-testid="total-contributions">${formatCount(streak.total)}</text>
        <text class="streak-label" y="91">Total Contributions</text>
        <text class="streak-date" y="121">${encodeHTML(range)}</text>
      </g>
      <g transform="translate(${width / 2},0)">
        <defs>
          <mask id="streak-flame-cutout" maskUnits="userSpaceOnUse" x="-43" y="3" width="86" height="86">
            <rect x="-43" y="3" width="86" height="86" fill="white"/>
            <ellipse cx="0" cy="7" rx="13" ry="18" fill="black"/>
          </mask>
        </defs>
        <path class="streak-ring" stroke-width="5" pathLength="1" mask="url(#streak-flame-cutout)"
          d="M0 6a40 40 0 1 1 0 80a40 40 0 1 1 0-80"/>
        <path class="streak-flame" transform="translate(0,-5.5)" d="${flamePath}"/>
        <text class="streak-value streak-current-value" y="55" data-testid="current-streak">${formatCount(streak.current?.days ?? 0)}</text>
        <text class="streak-label streak-current-label" y="115">${currentLabel}</text>
        <text class="streak-date" y="141">${encodeHTML(current)}</text>
      </g>
      <g transform="translate(${width - column / 2},0)">
        <text class="streak-value" y="55" data-testid="longest-streak">${formatCount(streak.longest?.days ?? 0)}</text>
        <text class="streak-label" y="91">Longest Streak</text>
        <text class="streak-date" y="121">${encodeHTML(longest)}</text>
      </g>
    </g>
  `);
}
