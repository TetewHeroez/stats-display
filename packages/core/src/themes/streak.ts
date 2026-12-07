import { getCardColors, isBareHexColor } from "../common/color.js";
import type { CardColors } from "../common/color.js";

import { isThemeName, themes } from "./index.js";
import type { ThemeName } from "./index.js";

interface StreakTextColors {
  sideNumber: string;
  sideLabel: string;
  currentNumber: string;
  currentLabel: string;
  date: string;
}

interface StreakColors extends CardColors, StreakTextColors {
  fire: string;
  divider: string;
}

type StreakPalette = Partial<
  StreakTextColors & {
    background: string;
    border: string;
    divider: string;
    ring: string;
    fire: string;
  }
>;

const githubDark = {
  border: "39d353",
  divider: "39d353",
  ring: "39d353",
  fire: "1f6feb",
  sideNumber: "ffffff",
  sideLabel: "ffffff",
  currentNumber: "ffffff",
  currentLabel: "ffffff",
  date: "39d353",
};

// Streak Stats palettes by Jonah Lawrence and contributors (MIT, see LICENSE).
// Roles with the same color as Extended inherit it from the shared themes.
// https://github.com/DenverCoder1/github-readme-streak-stats/blob/f7d79a7afc4ed21c0911460494045536d61ee58a/src/themes.php
const streakPalettes: Partial<Record<ThemeName, StreakPalette>> = {
  default: {
    ring: "fb8c00",
    fire: "fb8c00",
    sideNumber: "151515",
    sideLabel: "151515",
    currentNumber: "151515",
    currentLabel: "fb8c00",
    date: "464646",
  },
  dark: {
    ring: "fb8c00",
    fire: "fb8c00",
    sideNumber: "fefefe",
    sideLabel: "fefefe",
    currentNumber: "fefefe",
    currentLabel: "fb8c00",
    date: "9e9e9e",
  },
  light_github: {
    border: "39d353",
    divider: "39d353",
    ring: "39d353",
    fire: "39d353",
    sideNumber: "39d353",
    sideLabel: "24292f",
    currentNumber: "39d353",
    currentLabel: "24292f",
    date: "1f6feb",
  },
  dark_github: githubDark,
  github_dark: githubDark,
  github_dark_dimmed: {
    divider: "539bf5",
    sideNumber: "adbac7",
    currentNumber: "adbac7",
  },
  highcontrast: {
    border: "bebebe",
    divider: "bebebe",
    ring: "fb8c00",
    fire: "fb8c00",
    sideNumber: "ffffff",
    sideLabel: "ffffff",
    currentNumber: "ffffff",
    currentLabel: "fb8c00",
    date: "c5c5c5",
  },
  transparent: { background: "0000" },
  cobalt: { background: "0000" },
  shadow_red: {
    ring: "4f0000",
    sideNumber: "747474",
    currentNumber: "b94242",
    currentLabel: "9a0000",
    date: "747474",
  },
  shadow_green: {
    ring: "003d00",
    sideNumber: "747474",
    currentNumber: "4db942",
    currentLabel: "007a00",
    date: "747474",
  },
  shadow_blue: {
    divider: "004450",
    ring: "004450",
    sideNumber: "747474",
    currentNumber: "3e6bff",
    currentLabel: "00779a",
    date: "747474",
  },
  vue: { border: "a8a8a8", divider: "a8a8a8" },
  buefy: { border: "a8a8a8", divider: "a8a8a8" },
  "solarized-light": { border: "ababab", divider: "ababab" },
  graywhite: { border: "ababab", divider: "ababab" },
  city_lights: {
    border: "1d252c",
    divider: "536676",
    ring: "718ca1",
    fire: "718ca1",
    sideNumber: "61788a",
    currentNumber: "5d8cb3",
    currentLabel: "5d8cb3",
    date: "5d8cb3",
  },
  noctis_minimus: {
    border: "f0f0f0",
    divider: "c5cdd3",
    sideNumber: "72b7c0",
  },
  codeSTACKr: { border: "e4e2e2", divider: "e4e2e2" },
  catppuccin_latte: {
    ring: "179299",
    fire: "179299",
    sideNumber: "4c4f69",
    sideLabel: "4c4f69",
    date: "5c5f77",
  },
  catppuccin_mocha: {
    sideNumber: "cdd6f4",
    sideLabel: "cdd6f4",
    date: "bac2de",
  },
  date_night: { border: "e4e2e2", divider: "e4e2e2" },
  one_dark_pro: { border: "e4e2e2", divider: "e4e2e2" },
  rose: { border: "e4e2e2", divider: "e4e2e2" },
  holi: {
    divider: "2a4555",
    ring: "d6e7ff",
    fire: "d6e7ff",
    sideLabel: "d6e7ff",
    currentLabel: "d6e7ff",
    date: "85a4c0",
  },
  neon: { currentNumber: "ff449f", currentLabel: "ff449f", date: "fff5b7" },
  blue_navy: { divider: "82aaff" },
  calm_pink: {
    divider: "e07a5f",
    sideNumber: "ebcfb2",
    currentLabel: "e07a5f",
    date: "e1bc29",
  },
  ambient_gradient: { border: "ae58a1", divider: "ffffff" },
};

function paletteColor(
  fallback: string,
  custom: string | undefined,
  preset: string | undefined,
): string {
  return preset !== undefined && !isBareHexColor(custom)
    ? `#${preset}`
    : fallback;
}

export function getStreakColors(
  input: Parameters<typeof getCardColors>[0],
): StreakColors {
  const theme =
    isThemeName(input.theme) && Object.hasOwn(themes, input.theme)
      ? input.theme
      : "default";
  const preset = streakPalettes[theme];
  const colors = getCardColors({
    ...input,
    theme,
    bg_color: input.bg_color ?? preset?.background,
    border_color: input.border_color ?? preset?.border,
  });
  const customRing = isBareHexColor(input.ring_color)
    ? input.ring_color
    : input.title_color;
  return {
    ...colors,
    ringColor: paletteColor(colors.ringColor, customRing, preset?.ring),
    fire: paletteColor(colors.ringColor, customRing, preset?.fire),
    divider: paletteColor(
      colors.borderColor,
      input.border_color,
      preset?.divider,
    ),
    sideNumber: paletteColor(
      colors.titleColor,
      input.title_color,
      preset?.sideNumber,
    ),
    sideLabel: paletteColor(
      colors.titleColor,
      input.title_color,
      preset?.sideLabel,
    ),
    currentNumber: paletteColor(
      colors.iconColor,
      input.icon_color,
      preset?.currentNumber,
    ),
    currentLabel: paletteColor(
      colors.iconColor,
      input.icon_color,
      preset?.currentLabel,
    ),
    date: paletteColor(colors.textColor, input.text_color, preset?.date),
  };
}
