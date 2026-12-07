import { Card } from "../common/Card.js";
import { getLightDarkColors } from "../common/color.js";
import type { CardColors } from "../common/color.js";
import { encodeHTML } from "../common/html.js";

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
  titleColor,
  textColor,
  iconColor,
  ringColor,
  borderColor,
}: CardColors) => `
  .streak-value, .streak-label { fill: ${titleColor}; }
  .streak-date { fill: ${textColor}; }
  .streak-current { fill: ${iconColor}; }
  .streak-ring { stroke: ${ringColor}; }
  .streak-flame { fill: ${ringColor}; }
  .streak-divider { stroke: ${borderColor}; }
`;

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
  const { lightColors, darkColors } = getLightDarkColors(options);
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
    light: (colors) => `
      .streak-metrics { text-anchor: middle; font-family: 'Segoe UI', Ubuntu, sans-serif; }
      .streak-value { font-size: 28px; font-weight: 700; }
      .streak-label { font-size: 14px; }
      .streak-date { font-size: 11px; }
      .streak-divider { stroke-opacity: 0.55; }
      ${palette(colors)}
      ${options.disable_animations ? "" : ringAnimation}
    `,
    dark: palette,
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
      <path class="streak-divider" d="M${column} 2v144 M${column * 2} 2v144"/>
      <g transform="translate(${column / 2},0)">
        <text class="streak-value" y="54" data-testid="total-contributions">${formatCount(streak.total)}</text>
        <text class="streak-label" y="90">Total Contributions</text>
        <text class="streak-date" y="120">${encodeHTML(range)}</text>
      </g>
      <g transform="translate(${width / 2},0)">
        <path class="streak-ring" stroke-width="4.5" stroke-linecap="round" pathLength="1" d="M13 6 A40 40 0 1 1 -13 6"/>
        <path class="streak-flame" d="M0-6c1 5-2 7-4 9-1-1-1-3-1-4-4 4-5 7-3 11 1 3 4 5 8 5s8-4 8-8c0-5-3-10-8-13Zm1 18c-3 0-4-2-3-4 1-2 3-3 4-5 0 2 3 4 2 6 0 2-1 3-3 3Z"/>
        <text class="streak-value streak-current" y="54" data-testid="current-streak">${formatCount(streak.current?.days ?? 0)}</text>
        <text class="streak-label streak-current" y="113">${currentLabel}</text>
        <text class="streak-date" y="139">${encodeHTML(current)}</text>
      </g>
      <g transform="translate(${width - column / 2},0)">
        <text class="streak-value" y="54" data-testid="longest-streak">${formatCount(streak.longest?.days ?? 0)}</text>
        <text class="streak-label" y="90">Longest Streak</text>
        <text class="streak-date" y="120">${encodeHTML(longest)}</text>
      </g>
    </g>
  `);
}
