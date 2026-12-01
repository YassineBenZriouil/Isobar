import { LocateFixed, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GhostButton, IconButton } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { GeoLocation } from "@/services/weather/models";
import { useLocations } from "@/stores";
import {
  GEOLOCATION_MESSAGES,
  geolocationErrorKind,
  requestDeviceLocation,
  type GeolocationErrorKind,
} from "./geolocation";

export interface UseMyLocationButtonProps {
  /** Called after the device location has been made active. */
  onLocated?: (location: GeoLocation) => void;
  /** `icon`: icon-only everywhere. `button` (default): ghost button with a label from 768px, icon-only 44px square below. */
  variant?: "button" | "icon";
  /** Which edge the error panel lines up with. */
  align?: "start" | "end";
  className?: string;
}

const ICON = { size: 16, strokeWidth: 1.75, "aria-hidden": true, focusable: "false" } as const;

/**
 * Asks for the device position only when pressed, then makes it the active place.
 * Failures explain what happened and how to fix it, next to the button.
 */
export function UseMyLocationButton({
  onLocated,
  variant = "button",
  align = "end",
  className,
}: UseMyLocationButtonProps) {
  const locations = useLocations();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<GeolocationErrorKind | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const locate = () => {
    if (pending) return;
    setPending(true);
    setError(null);
    requestDeviceLocation()
      .then((location) => {
        if (!mounted.current) return;
        locations.setActive(location);
        onLocated?.(location);
      })
      .catch((reason: unknown) => {
        if (mounted.current) setError(geolocationErrorKind(reason));
      })
      .finally(() => {
        if (mounted.current) setPending(false);
      });
  };

  const label = pending ? "Finding your location…" : "Use my location";
  const message = error === null ? null : GEOLOCATION_MESSAGES[error];

  return (
    <div className={cn("relative inline-flex", className)}>
      {variant === "icon" ? (
        <IconButton
          label={label}
          icon={<LocateFixed {...ICON} />}
          onClick={locate}
          disabled={pending}
          aria-busy={pending || undefined}
        />
      ) : (
        <GhostButton
          icon={<LocateFixed {...ICON} />}
          onClick={locate}
          disabled={pending}
          aria-busy={pending || undefined}
          title={label}
          className="max-md:size-touch-target max-md:px-0 max-md:gap-0"
        >
          <span className="max-md:sr-only">{label}</span>
        </GhostButton>
      )}
      {variant === "icon" && (
        <span className="sr-only" aria-live="polite">
          {pending ? "Finding your location…" : ""}
        </span>
      )}
      {message !== null && (
        <div
          role="alert"
          className={cn(
            "absolute top-full mt-2",
            align === "end" ? "right-0" : "left-0",
            "z-50 w-[min(20rem,calc(100vw-2.5rem))]",
            "bg-surface-chrome border border-border-input rounded-control p-3",
            "flex items-start gap-2",
          )}
        >
          <div className="min-w-0 flex-1">
            <p className="text-value text-error-text">{message.title}</p>
            <p className="mt-1 text-body text-text-muted">{message.body}</p>
          </div>
          <IconButton
            label="Dismiss"
            icon={<X {...ICON} />}
            onClick={() => {
              setError(null);
            }}
            className="-mr-1 -mt-1"
          />
        </div>
      )}
    </div>
  );
}
