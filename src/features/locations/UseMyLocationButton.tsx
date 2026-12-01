import { LoaderCircle, Locate, LocateFixed, LocateOff, X } from "lucide-react";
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
import { LOCATION_STATUS_COPY, locationStatus, useGeolocationPermission, type LocationStatus } from "./locationStatus";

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

function StatusIcon({ status }: { status: LocationStatus }) {
  switch (status) {
    case "in-use":
      return <LocateFixed {...ICON} />;
    case "locating":
      // A progress loop (allowed by the YBZ motion rules); still under reduced motion.
      return <LoaderCircle {...ICON} className="animate-spin motion-reduce:animate-none" />;
    case "blocked":
    case "unsupported":
      return <LocateOff {...ICON} />;
    default:
      return <Locate {...ICON} />;
  }
}

/**
 * Shows the state of location access and acts on it. It asks for the device position only
 * when pressed, then makes it the active place. States: in use (pressed), locating, allowed
 * or not yet asked, blocked (from the Permissions API, kept live), failed, unsupported.
 * Failures and "blocked" explain what happened and how to fix it, next to the button.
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

  const permission = useGeolocationPermission();
  const supported = typeof navigator !== "undefined" && "geolocation" in navigator;
  const status = locationStatus({
    supported,
    permission,
    pending,
    inUse: locations.active.source === "device",
    lastError: error,
  });
  const copy = LOCATION_STATUS_COPY[status];

  const locate = () => {
    if (pending) return;
    // A request can't succeed while the browser blocks it (and won't prompt again), so explain
    // how to allow it instead. Same for a browser with no geolocation.
    if (status === "unsupported") {
      setError("unsupported");
      return;
    }
    if (permission === "denied") {
      setError("permission-denied");
      return;
    }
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

  const label = copy.label;
  const inUse = status === "in-use";
  // Tooltip says what pressing does when it isn't obvious from the label.
  const title = inUse ? "Using your location. Press to update it." : status === "blocked" ? "Location blocked. Press for how to allow it." : label;
  const message = error === null ? null : GEOLOCATION_MESSAGES[error];

  return (
    <div className={cn("relative inline-flex", className)}>
      {variant === "icon" ? (
        <IconButton
          label={label}
          title={title}
          icon={<StatusIcon status={status} />}
          onClick={locate}
          disabled={pending}
          active={inUse}
          aria-busy={pending || undefined}
          data-status={status}
        />
      ) : (
        <GhostButton
          icon={<StatusIcon status={status} />}
          onClick={locate}
          disabled={pending}
          active={inUse}
          aria-busy={pending || undefined}
          title={title}
          data-status={status}
          className="max-md:size-touch-target max-md:px-0 max-md:gap-0"
        >
          <span className="max-md:sr-only">{label}</span>
        </GhostButton>
      )}
      <span className="sr-only" aria-live="polite">
        {copy.announce}
      </span>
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
