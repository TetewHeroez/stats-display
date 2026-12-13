import { useRef, useState } from "react";
import type { JSX } from "react";
import { toast } from "react-toastify";
import type { ToastOptions } from "react-toastify";

import { CARD_PROTOCOL, HOST } from "../../../constants";
import { PERSONAL_MODE, PERSONAL_USERNAME } from "../../../personal";
import { CardImage } from "../../components/Card/CardImage";
import type { CardPreviewStatus } from "../../components/Card/SvgInline";
import { downloadSvgAsPng } from "../../components/Card/downloadSvgAsPng";
import { getCardThemeBackdrop } from "../../components/Card/themeBackdrop";
import { Button } from "../../components/Generic/Button";
import type { CardUrlBuilder } from "../../models/CardUrl";
import { useIsDarkTheme } from "../../useIsDarkTheme";

const TOAST_OPTIONS: ToastOptions = {
  position: "bottom-right",
  autoClose: 1500,
  hideProgressBar: true,
  closeOnClick: false,
  pauseOnHover: true,
  draggable: false,
};

const BUTTON_CLASS = "m-4 w-60 flex justify-center";

const sourceHelp = new Map([
  [
    "/api/gist",
    `Choose a public Gist owned by ${PERSONAL_USERNAME}, or switch to Example data.`,
  ],
  [
    "/api/wakatime",
    "The project WakaTime profile needs public coding activity and language stats. You can also switch to Example data.",
  ],
]);

interface DisplayStageProps {
  filename: string;
  link: string;
  alt?: string | undefined;
  theme: string;
  card: CardUrlBuilder;
  animatePreview: boolean;
  guestHint: string | null;
  onModifyParameters?: () => void;
}

export function DisplayStage({
  filename,
  link,
  alt = "GitHub Stats",
  theme,
  card,
  animatePreview,
  guestHint,
  onModifyParameters,
}: DisplayStageProps): JSX.Element {
  const isDark = useIsDarkTheme();
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewStatus, setPreviewStatus] =
    useState<CardPreviewStatus>("loading");
  const imageUrl = card.toApiUrl(HOST, CARD_PROTOCOL);
  const help = PERSONAL_MODE
    ? sourceHelp.get(new URL(imageUrl).pathname)
    : undefined;
  const disableExport = help !== undefined && previewStatus !== "ready";
  const showRecovery =
    help !== undefined &&
    (previewStatus === "unavailable" || previewStatus === "error");

  const downloadPNG = () => {
    const svg = previewRef.current?.shadowRoot?.querySelector("svg");
    if (!svg) {
      toast.error("The card is not ready yet.", TOAST_OPTIONS);
      return;
    }
    downloadSvgAsPng(svg, `${filename}.png`).catch((error: unknown) => {
      console.error(error);
      toast.error("Could not download the card as a PNG.", TOAST_OPTIONS);
    });
  };

  const copy = (text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        toast.info("Copied to Clipboard!", TOAST_OPTIONS);
      })
      .catch((error: unknown) => {
        console.error(error);
        toast.error("Could not copy to the clipboard.", TOAST_OPTIONS);
      });
  };

  return (
    <div className="w-full flex flex-wrap">
      <div className="h-auto lg:w-2/5 md:w-1/2">
        <div className="p-10 rounded-sm bg-base-200">
          <div className="flex flex-col items-center">
            <Button
              variant="primary"
              className={BUTTON_CLASS}
              disabled={disableExport}
              onClick={() => {
                copy(`[![${alt}](${imageUrl})](${link})`);
              }}
            >
              Copy Markdown
            </Button>
            <Button
              variant="soft"
              className={BUTTON_CLASS}
              disabled={disableExport}
              onClick={() => {
                copy(imageUrl);
              }}
            >
              Copy URL
            </Button>
            <Button
              variant="soft"
              className={BUTTON_CLASS}
              disabled={disableExport}
              onClick={downloadPNG}
            >
              Download PNG
            </Button>
          </div>
          {!!guestHint && <div className="pt-10 pl-10 pr-10">{guestHint}</div>}
        </div>
      </div>
      <div className="w-full lg:w-3/5 md:w-1/2 object-center pt-5 md:pt-0 pl-0 md:pl-5 lg:pl-0">
        <div
          className="w-full lg:w-3/5 mx-auto flex flex-col justify-center sticky top-[calc(var(--sl-nav-height)+var(--wizard-progress-height,6rem)+2rem)] rounded p-4"
          style={{ background: getCardThemeBackdrop(theme, isDark) }}
        >
          <CardImage
            card={animatePreview ? card : card.disableAnimations()}
            stage={4}
            className="flex justify-center"
            onStatusChange={help === undefined ? undefined : setPreviewStatus}
            ref={previewRef}
          />
          {showRecovery && (
            <div className="rounded-sm bg-base-200 p-5" role="status">
              <p className="font-semibold">
                {previewStatus === "error"
                  ? "Card temporarily unavailable"
                  : "Public data unavailable"}
              </p>
              <p className="mt-2">
                {previewStatus === "error"
                  ? "Try opening Display Card again in a moment."
                  : help}
              </p>
              {onModifyParameters && (
                <Button
                  variant="soft"
                  className="mt-4"
                  onClick={onModifyParameters}
                >
                  Change data source
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
