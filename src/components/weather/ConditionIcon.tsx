import type { LucideProps } from "lucide-react";
import { createElement } from "react";
import type { ConditionFamily } from "@/services/weather/models";
import { conditionIcon, ICON_SIZES, type IconSize } from "./conditionIcons";

export interface ConditionIconProps {
  family: ConditionFamily;
  isDay?: boolean;
  size?: IconSize;
  /** Accessible name. Without it the icon is decorative (the description text carries meaning). */
  title?: string;
  className?: string;
}

/** Lucide outline icon for a condition family, in `currentColor`. */
export function ConditionIcon({ family, isDay = true, size = "md", title, className }: ConditionIconProps) {
  const props: LucideProps = {
    size: ICON_SIZES[size],
    strokeWidth: 1.75,
    focusable: "false",
    className,
    ...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true }),
  };
  return createElement(conditionIcon(family, isDay), props);
}
