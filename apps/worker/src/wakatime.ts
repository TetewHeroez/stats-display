import type { WakaTimeCardData } from "@stats-organization/github-readme-stats-core/renderers";

import { RequestError } from "./http.js";

const WAKATIME_USERNAME = /^[\w][\w.-]{0,63}$/;

export function isWakaTimeUsername(value: string): boolean {
  return WAKATIME_USERNAME.test(value) && value.toLowerCase() !== "current";
}

function unavailable(): RequestError {
  return new RequestError(503, "WakaTime data is temporarily unavailable.");
}

function safeText(value: unknown, maxLength: number): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxLength &&
    value.isWellFormed() &&
    !/[\p{Cc}\uFFFE\uFFFF]|[<>&"']#/u.test(value)
  );
}

function duration(value: unknown, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= max
  );
}

function publicLanguage(
  value: unknown,
): WakaTimeCardData["languages"][number] | undefined {
  if (value === null || typeof value !== "object") {
    return undefined;
  }
  const { name, text, hours, minutes, percent } = value as Record<
    string,
    unknown
  >;
  if (
    !safeText(name, 48) ||
    !safeText(text, 32) ||
    !duration(hours, Number.MAX_SAFE_INTEGER) ||
    !duration(minutes, 59) ||
    typeof percent !== "number" ||
    !Number.isFinite(percent) ||
    percent < 0 ||
    percent > 100
  ) {
    return undefined;
  }
  return { name, text, hours, minutes, percent };
}

export async function publicWakaTimeStats(
  username: string | undefined,
): Promise<WakaTimeCardData> {
  if (!username || !isWakaTimeUsername(username)) {
    throw new RequestError(404, "No public WakaTime profile is configured.");
  }
  const url = new URL(
    `/api/v1/users/${encodeURIComponent(username)}/stats?is_including_today=true`,
    "https://wakatime.com",
  );
  const response = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
  }).catch(() => {
    throw unavailable();
  });
  if (!response.ok) {
    await response.body?.cancel();
    if ([401, 403, 404].includes(response.status)) {
      throw new RequestError(
        404,
        "Public WakaTime stats are unavailable for this profile.",
      );
    }
    throw unavailable();
  }
  const payload: unknown = await response.json().catch(() => {
    throw unavailable();
  });
  const data = (payload as { data?: unknown } | null)?.data;
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    throw unavailable();
  }
  const stats = data as Record<string, unknown>;
  const codingVisible = stats["is_coding_activity_visible"] === true;
  const languageVisible =
    (stats["is_language_usage_visible"] ?? stats["is_other_usage_visible"]) ===
    true;
  const range = typeof stats["range"] === "string" ? stats["range"] : "";
  if (!codingVisible || !languageVisible) {
    throw new RequestError(
      404,
      "Public WakaTime stats are unavailable for this profile.",
    );
  }
  const languages = stats["languages"];
  if (stats["is_up_to_date"] === false || !Array.isArray(languages)) {
    throw unavailable();
  }
  return {
    range,
    is_coding_activity_visible: true,
    is_other_usage_visible: true,
    languages: languages
      .slice(0, 100)
      .flatMap((language: unknown) => publicLanguage(language) ?? []),
  };
}
