import { encodeHTML } from "../common/html.js";

const PANEL_WIDTH = 340;
const GAP = 8;
const SVG_FRAME =
  /^\s*<svg\s+width="(\d+(?:\.\d+)?)"\s+height="(\d+(?:\.\d+)?)"\s+viewBox="0 0 [^"]+"/;

export const combinedCardDefaults = {
  stats: {
    show_icons: true,
    include_all_commits: true,
    card_width: PANEL_WIDTH,
    hide_rank: true,
  },
  languages: {
    layout: "compact",
    langs_count: 8,
    card_width: PANEL_WIDTH,
  },
  streak: { card_width: PANEL_WIDTH * 2 + GAP },
} as const;

function dimensions(svg: string): { width: number; height: number } {
  const [, width, height] = SVG_FRAME.exec(svg) ?? [];
  if (!width || !height) {
    throw new Error("Card dimensions are unavailable.");
  }
  return { width: Number(width), height: Number(height) };
}

function padHeight(svg: string, width: number, height: number): string {
  // Extend the viewport and background in the card's drawing coordinates.
  return svg.replace(
    SVG_FRAME,
    `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"`,
  );
}

// The two static images keep their styles and IDs local. Place Streak in the
// outer SVG's animation timeline so the ring can play in an embedded image.
export function renderCombinedCard(
  displayName: string,
  cards: { stats: string; languages: string; streak: string },
): string {
  const stats = dimensions(cards.stats);
  const languages = dimensions(cards.languages);
  const streak = dimensions(cards.streak);
  const rowHeight = Math.max(stats.height, languages.height);
  const secondRow = rowHeight + GAP;
  const width = stats.width + GAP + languages.width;
  const height = secondRow + streak.height;
  const statsMarkup = padHeight(cards.stats, stats.width, rowHeight).replace(
    "</style>",
    ".stat[data-testid] { transform: translateX(12px); }</style>",
  );
  const languageMarkup = padHeight(cards.languages, languages.width, rowHeight);
  const streakMarkup = cards.streak.replace(
    /^\s*<svg\b/,
    `<svg data-card="streak" x="0" y="${secondRow}"`,
  );

  const image = (
    name: "stats" | "languages",
    svg: string,
    {
      x,
      y,
      width,
      height,
    }: { x: number; y: number; width: number; height: number },
  ) =>
    `<image data-card="${name}" x="${x}" y="${y}" width="${width}" height="${height}" href="data:image/svg+xml,${encodeURIComponent(svg.trim())}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="combined-title combined-desc">
    <title id="combined-title">${encodeHTML(displayName)}'s GitHub Cards</title>
    <desc id="combined-desc">GitHub Stats and Top Languages on the first row. Contribution Streak below.</desc>
    ${image("stats", statsMarkup, { x: 0, y: 0, width: stats.width, height: rowHeight })}
    ${image("languages", languageMarkup, { x: stats.width + GAP, y: 0, width: languages.width, height: rowHeight })}
    ${streakMarkup}
  </svg>`;
}
