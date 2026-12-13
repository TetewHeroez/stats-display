import { clsx } from "clsx";
import type { Ref } from "react";

import { CARD_PROTOCOL, HOST } from "../../../constants";
import type { CardUrlBuilder } from "../../models/CardUrl";

import { SvgInline } from "./SvgInline";
import type { CardPreviewStatus } from "./SvgInline";

interface CardImageProps {
  card: CardUrlBuilder;
  stage: number;
  compact?: boolean;
  className?: string;
  onStatusChange?: ((status: CardPreviewStatus) => void) | undefined;
  /** Forwarded to `SvgInline`'s shadow-root host. */
  ref?: Ref<HTMLDivElement>;
}

export const CardImage = ({
  card,
  stage,
  compact = false,
  className,
  onStatusChange,
  ref,
}: CardImageProps) => {
  // `client=wizard` marks requests coming from the wizard preview.
  const fullImageSrc = card.client("wizard").toApiUrl(HOST, CARD_PROTOCOL);

  return (
    <div className={clsx("w-full relative", className)}>
      <SvgInline
        className="max-w-full"
        url={fullImageSrc}
        compact={compact}
        stage={stage}
        onStatusChange={onStatusChange}
        ref={ref}
      />
    </div>
  );
};
