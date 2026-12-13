import type {
  GistCardData,
  WakaTimeCardData,
} from "@stats-organization/github-readme-stats-core/renderers";

export const gistExample: GistCardData = {
  name: "Example notes.md",
  nameWithOwner: "Example demo/notes.md",
  description: "Example data for a public GitHub gist.",
  language: "Markdown",
  starsCount: 12,
  forksCount: 3,
};

export function wakatimeExample(): WakaTimeCardData {
  // The renderer recalculates language percentages for each card.
  return {
    range: "last_7_days",
    is_coding_activity_visible: true,
    is_other_usage_visible: true,
    languages: [
      {
        name: "TypeScript",
        text: "2 hrs 30 mins",
        hours: 2,
        minutes: 30,
        percent: 50,
      },
      {
        name: "Python",
        text: "1 hr 30 mins",
        hours: 1,
        minutes: 30,
        percent: 30,
      },
      { name: "CSS", text: "1 hr", hours: 1, minutes: 0, percent: 20 },
    ],
  };
}
