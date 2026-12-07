import type {
  ContributionStreak,
  StreakRange,
} from "@stats-organization/github-readme-stats-core/renderers";

import project from "../project.json" with { type: "json" };

import { RequestError } from "./http.js";

const DAY_MS = 86_400_000;
const FIRST_YEAR = Number(project.contributionsFrom.slice(0, 4));
const FIRST_DAY = Date.parse(project.contributionsFrom);
const MAX_CALENDAR_BYTES = 512 * 1024;

function unavailable(): RequestError {
  return new RequestError(
    503,
    "The GitHub contribution calendar is temporarily unavailable.",
  );
}

export function earliestContributionYear(now: number): number {
  return Math.max(
    FIRST_YEAR,
    new Date(now).getUTCFullYear() - project.contributionHistoryYears + 1,
  );
}

// The signed-out GitHub profile fragment pairs each dated calendar cell with
// an English tooltip. Read the count only and require coverage of every day
// in the requested period, so a partial or changed page cannot produce zeros.
function readContributionDays(
  html: string,
  year: number,
  through: number,
): Int32Array<ArrayBuffer> {
  const first = Date.UTC(year, 0, 1);
  const monthStarts = Array.from(
    { length: 13 },
    (_, month) => (Date.UTC(year, month, 1) - first) / DAY_MS,
  );
  const daysInYear = (Date.UTC(year + 1, 0, 1) - first) / DAY_MS;
  const counts = new Int32Array(daysInYear).fill(-1);
  const daysByCell = new Map<string, number>();
  for (const [, cellYear, cellMonth, cellDay, id] of html.matchAll(
    /<td\b[^>]*\bdata-date="(\d{4})-(\d\d)-(\d\d)"[^>]*\bid="contribution-day-component-(\d-\d{1,2})"/g,
  )) {
    const month = Number(cellMonth);
    const day = Number(cellDay);
    const monthStart = monthStarts[month - 1];
    const nextMonth = monthStarts[month];
    if (
      Number(cellYear) !== year ||
      !id ||
      daysByCell.has(id) ||
      monthStart === undefined ||
      nextMonth === undefined ||
      day < 1 ||
      day > nextMonth - monthStart
    ) {
      throw unavailable();
    }
    daysByCell.set(id, monthStart + day - 1);
  }
  for (const [, id, count] of html.matchAll(
    /<tool-tip\b[^>]*\bfor="contribution-day-component-(\d-\d{1,2})"[^>]*>\s*(No|[0-9][0-9,]{0,10}) contributions? on /g,
  )) {
    const index = id === undefined ? undefined : daysByCell.get(id);
    const amount = count === "No" ? 0 : Number(count?.replaceAll(",", ""));
    if (
      index === undefined ||
      counts[index] !== -1 ||
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      amount > 2_147_483_647
    ) {
      throw unavailable();
    }
    counts[index] = amount;
  }
  const lastIndex = (through - first) / DAY_MS;
  if (
    !Number.isInteger(lastIndex) ||
    lastIndex < 0 ||
    lastIndex >= daysInYear ||
    counts.subarray(0, lastIndex + 1).includes(-1)
  ) {
    throw unavailable();
  }
  return counts;
}

async function readYear(
  year: number,
  through: number,
): Promise<Int32Array<ArrayBuffer>> {
  const url = new URL(
    `https://github.com/users/${project.username}/contributions`,
  );
  url.searchParams.set("from", `${year}-01-01`);
  url.searchParams.set("to", `${year}-12-31`);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "text/html",
        "Accept-Language": "en-US",
        "User-Agent": "stats-display",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    if (
      !response.ok ||
      !response.headers.get("Content-Type")?.startsWith("text/html")
    ) {
      await response.body?.cancel();
      throw unavailable();
    }
    // Read at most a single calendar fragment, including a fixed amount of
    // markup overhead. These responses do not carry public repo credentials.
    const reader = response.body?.getReader();
    if (!reader) {
      throw unavailable();
    }
    const decoder = new TextDecoder();
    const chunks: Array<string> = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      bytes += value.byteLength;
      if (bytes > MAX_CALENDAR_BYTES) {
        await reader.cancel();
        throw unavailable();
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return readContributionDays(chunks.join(""), year, through);
  } catch {
    throw unavailable();
  }
}

// This binding reads one signed-out calendar fragment per invocation.
export const calendarYear = {
  async fetch(request: Request): Promise<Response> {
    const { searchParams } = new URL(request.url);
    const now = Date.now();
    const year = Number(searchParams.get("year"));
    const through = Number(searchParams.get("through"));
    if (
      request.method !== "GET" ||
      !Number.isInteger(year) ||
      year < earliestContributionYear(now) ||
      year > new Date(now).getUTCFullYear() ||
      through % DAY_MS !== 0 ||
      through < Date.UTC(year, 0, 1) ||
      through >= Date.UTC(year + 1, 0, 1) ||
      through > now
    ) {
      return new Response(null, { status: 400 });
    }
    try {
      const days = await readYear(year, through);
      return new Response(days.buffer, {
        headers: { "Cache-Control": "no-store" },
      });
    } catch {
      return new Response(null, { status: 503 });
    }
  },
};

function summarizeContributionDays(
  years: ReadonlyArray<Int32Array>,
  firstYear: number,
  through: number,
  today: number,
): ContributionStreak {
  const rangeStart = Math.max(FIRST_DAY, Date.UTC(firstYear, 0, 1));
  const earliestCurrent = through === today ? through - DAY_MS : through;
  let date = Date.UTC(firstYear, 0, 1);
  let firstActiveDay: number | undefined;
  let total = 0;
  let current: StreakRange | null = null;
  let longest: StreakRange | null = null;
  let runDays = 0;
  let runStart = date;
  for (const year of years) {
    for (const count of year) {
      if (date >= rangeStart && date <= through && count > 0) {
        firstActiveDay ??= date;
        total += count;
        if (runDays === 0) {
          runStart = date;
        }
        runDays += 1;
        if (runDays > (longest?.days ?? 0)) {
          longest = { days: runDays, from: runStart, to: date };
        }
        if (date >= earliestCurrent) {
          current = { days: runDays, from: runStart, to: date };
        }
      } else {
        runDays = 0;
      }
      date += DAY_MS;
    }
  }
  return {
    total,
    from: firstActiveDay ?? rangeStart,
    through,
    isCurrent: through === today,
    current,
    longest,
  };
}

export async function publicContributionStreak(
  calendar: typeof calendarYear,
  year: number | undefined,
  now: number,
): Promise<ContributionStreak> {
  const today = Math.floor(now / DAY_MS) * DAY_MS;
  const thisYear = new Date(today).getUTCFullYear();
  const firstYear = year ?? earliestContributionYear(now);
  const lastYear = year ?? thisYear;
  const through = Math.min(today, Date.UTC(lastYear + 1, 0, 1) - DAY_MS);
  const years: Array<Int32Array> = [];
  // Leave room for other I/O and keep old years in order across batches.
  for (let start = firstYear; start <= lastYear; start += 4) {
    const size = Math.min(4, lastYear - start + 1);
    const batch = await Promise.all(
      Array.from({ length: size }, async (_, i) => {
        const year = start + i;
        const endOfYear = Date.UTC(year + 1, 0, 1) - DAY_MS;
        const url = new URL("https://calendar.internal/");
        url.searchParams.set("year", String(year));
        url.searchParams.set("through", String(Math.min(through, endOfYear)));
        const response = await calendar.fetch(new Request(url));
        if (!response.ok) {
          await response.body?.cancel();
          throw unavailable();
        }
        const days = new Int32Array(await response.arrayBuffer());
        const daysInYear = (endOfYear - Date.UTC(year, 0, 1)) / DAY_MS + 1;
        if (days.length !== daysInYear) {
          throw unavailable();
        }
        return days;
      }),
    );
    years.push(...batch);
  }
  return summarizeContributionDays(years, firstYear, through, today);
}
