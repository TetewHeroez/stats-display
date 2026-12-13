import { loadConfigFromEnv } from "@stats-organization/github-readme-stats-core";
import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import type { JSX, Ref, RefCallback } from "react";

import { setShouldMock } from "../../../axios-override.js";
import {
  DEMO_GIST,
  DEMO_REPO,
  DEMO_USER,
  DEMO_WAKATIME_USER,
} from "../../../constants.js";
import { PERSONAL_MODE, PERSONAL_USERNAME } from "../../../personal.js";
import {
  useIsAuthenticated,
  useUserToken,
} from "../../../redux/selectors/userSelectors.js";
import { renderCard } from "../../renderCard.js";

export type CardPreviewStatus = "loading" | "ready" | "unavailable" | "error";

const unavailableProjectSources = new Map([
  ["/api/gist", `No public Gists found for ${PERSONAL_USERNAME}.`],
  [
    "/api/wakatime",
    "The project WakaTime profile has no public stats available.",
  ],
]);

interface SvgInlineProps {
  url: string;
  stage: number;
  compact?: boolean;
  className?: string;
  forceLoading?: boolean;
  onStatusChange?: ((status: CardPreviewStatus) => void) | undefined;
  /** Receives the shadow-root host, so a caller can reach the rendered `<svg>`. */
  ref?: Ref<HTMLDivElement> | undefined;
}

export function SvgInline(props: SvgInlineProps): JSX.Element | null {
  const {
    url,
    stage,
    className,
    compact = false,
    forceLoading = false,
    onStatusChange,
    ref,
  } = props;

  const [svg, setSvg] = useState<string | null>(null);
  const [status, setStatus] = useState<CardPreviewStatus>("loading");
  const containerRef = useRef<HTMLDivElement>(null);
  const sourceNotice = PERSONAL_MODE
    ? unavailableProjectSources.get(new URL(url).pathname)
    : undefined;

  const setContainer = useCallback<RefCallback<HTMLDivElement>>(
    (node) => {
      containerRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ref],
  );
  const userToken = useUserToken();
  const isAuthenticated = useIsAuthenticated();

  // provide shouldMock to non-react code in axios-override.js
  useEffect(() => {
    setShouldMock(PERSONAL_MODE || stage === 0 || !isAuthenticated);
  }, [isAuthenticated, stage]);

  useEffect(() => {
    let isCurrent = true;

    const reportStatus = (nextStatus: CardPreviewStatus) => {
      setStatus(nextStatus);
      onStatusChange?.(nextStatus);
    };

    const loadSvg = async () => {
      const config: Record<string, string | undefined> = {
        FETCH_MULTI_PAGE_STARS: "10",
        PAT_1: PERSONAL_MODE ? "sample-data" : (userToken as string),
      };

      loadConfigFromEnv(config);

      reportStatus("loading");

      let body: string;

      if (
        !PERSONAL_MODE &&
        isAuthenticated &&
        (!userToken || userToken === "placeholderPAT")
      ) {
        // waiting for backend call to private-access
        return;
      }

      const preview = new URL(url);
      const hasStreak =
        preview.pathname === "/api/streak" ||
        preview.pathname === "/api/combined";
      if (
        PERSONAL_MODE &&
        (stage === 1 || stage === 4 || (stage === 2 && hasStreak))
      ) {
        const response = await fetch(url, {
          // Load the current SVG after a deploy even if the browser cached an older preview.
          cache: "no-store",
          redirect: "error",
          credentials: "omit",
        });
        if (!response.ok && (onStatusChange || sourceNotice)) {
          await response.body?.cancel();
          if (isCurrent) {
            setSvg(null);
            reportStatus(response.status < 500 ? "unavailable" : "error");
          }
          return;
        }
        if (
          !response.headers.get("Content-Type")?.startsWith("image/svg+xml")
        ) {
          throw new Error("The card did not return an SVG.");
        }
        body = await response.text();
      } else if (PERSONAL_MODE) {
        preview.searchParams.set(
          "username",
          preview.pathname === "/api/wakatime" ? DEMO_WAKATIME_USER : DEMO_USER,
        );
        if (preview.pathname === "/api/pin") {
          preview.searchParams.set("repo", DEMO_REPO);
        }
        if (preview.pathname === "/api/gist") {
          preview.searchParams.set("id", DEMO_GIST);
        }
        body = (await renderCard(preview.href)).content;
      } else if (stage === 4 && !isAuthenticated) {
        const res = await axios.get<string>(url);
        if (res.status >= 300) {
          console.error("failed to fetch SVG");
          return;
        }
        body = res.data;
      } else {
        body = (await renderCard(url)).content;
      }

      if (!isCurrent) {
        return;
      }
      setSvg(body);
      reportStatus("ready");
    };
    void loadSvg().catch((error: unknown) => {
      if (isCurrent) {
        setSvg(null);
        reportStatus("error");
      }
      if (!PERSONAL_MODE) {
        console.error(error);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [userToken, isAuthenticated, url, stage, onStatusChange, sourceNotice]);

  useEffect(() => {
    if (status === "ready" && svg && containerRef.current) {
      // Attach shadow root if not already present
      let shadow = containerRef.current.shadowRoot;
      if (!shadow) {
        shadow = containerRef.current.attachShadow({ mode: "open" });
      }
      // Clear previous content
      shadow.innerHTML = "";
      // Insert SVG
      const wrapper = document.createElement("div");
      wrapper.innerHTML = svg;
      const image = wrapper.querySelector("svg");
      if (image) {
        image.style.maxWidth = "100%";
        image.style.height = "auto";
      }
      shadow.appendChild(wrapper);
    }
  }, [status, svg]);

  if (forceLoading || status === "loading") {
    if (compact) {
      return (
        <div
          key="compact-skeleton"
          className="skeleton w-full"
          style={{ paddingBottom: "58%" }}
        />
      );
    }
    // maximum dimensions of cards in SelectCard stage
    return (
      <div className="w-[450px] max-w-full">
        <div key="skeleton" className="skeleton h-[245px] w-full" />
      </div>
    );
  }

  if (svg === null) {
    return onStatusChange ? null : (
      <p role="status">
        {status === "unavailable" && sourceNotice
          ? sourceNotice
          : "Card preview unavailable."}
      </p>
    );
  }

  // Render a container div for the shadow DOM
  // Using a different key than the skeletons above to ensure react doesn't reuse the node, which would keep its old shadow DOM content visible.
  return (
    <div
      key="svg-wrapper"
      ref={setContainer}
      id="svg-wrapper"
      className={className}
    />
  );
}
