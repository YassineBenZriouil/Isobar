import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string | number> {
  /** Accessible name of the group (the setting row label). */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Options share the full width and one pill slides between them (modes of a view). */
  fullWidth?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * 2 to 5 mutually exclusive options on a recessed track. Radio-group semantics: one tab
 * stop, arrow keys (and Home / End) move the selection.
 */
export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  onChange,
  fullWidth = false,
  disabled = false,
  className,
}: SegmentedControlProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = options.findIndex((option) => option.value === value);

  const select = (index: number) => {
    const count = options.length;
    if (count === 0) return;
    const wrapped = ((index % count) + count) % count;
    const option = options[wrapped];
    if (!option) return;
    refs.current[wrapped]?.focus();
    if (option.value !== value) onChange(option.value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        select(index + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        select(index - 1);
        break;
      case "Home":
        select(0);
        break;
      case "End":
        select(options.length - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cn(
        "relative bg-surface-chrome border border-border-subtle rounded-control p-[3px]",
        "isolate",
        fullWidth ? "flex w-full" : "inline-flex max-w-full",
        disabled && "opacity-40",
        className,
      )}
    >
      {fullWidth && selectedIndex >= 0 && (
        <div
          aria-hidden="true"
          className="absolute top-[3px] bottom-[3px] left-[3px] rounded-tab bg-state-active pointer-events-none transition-transform duration-(--ybz-motion-duration-tab) ease-enter"
          style={{
            width: `calc((100% - 6px) / ${options.length})`,
            transform: `translateX(${selectedIndex * 100}%)`,
          }}
        />
      )}
      {options.map((option, index) => {
        const checked = index === selectedIndex;
        // With nothing selected, the first option takes the tab stop.
        const tabbable = checked || (selectedIndex === -1 && index === 0);
        return (
          <button
            key={String(option.value)}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={tabbable ? 0 : -1}
            disabled={disabled}
            onClick={() => {
              if (!checked) onChange(option.value);
            }}
            onKeyDown={(event) => {
              onKeyDown(event, index);
            }}
            className={cn(
              "relative z-10 text-tab rounded-tab px-3 py-[0.45rem] min-h-touch-target md:min-h-0",
              "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
              "disabled:cursor-default",
              fullWidth ? "flex-1 min-w-0" : "min-w-16 whitespace-nowrap",
              checked
                ? cn("text-text-primary", !fullWidth && "bg-state-active")
                : "text-text-muted enabled:hover:text-text-secondary enabled:active:bg-state-active",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export interface ToggleProps {
  /** Accessible name (the setting row label). */
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  onLabel?: string;
  offLabel?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * On / off setting. YBZ has no iOS-style switch: a toggle is a two-option segmented
 * control (On then Off) with radio-group semantics, so both states are visible in words.
 */
export function Toggle({ label, checked, onChange, onLabel = "On", offLabel = "Off", disabled, className }: ToggleProps) {
  return (
    <SegmentedControl
      label={label}
      options={[
        { value: "on", label: onLabel },
        { value: "off", label: offLabel },
      ]}
      value={checked ? "on" : "off"}
      onChange={(next) => {
        onChange(next === "on");
      }}
      disabled={disabled}
      className={className}
    />
  );
}
