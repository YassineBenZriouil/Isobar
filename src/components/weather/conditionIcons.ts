import {
  CircleQuestionMark,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudMoonRain,
  CloudRain,
  CloudSnow,
  CloudSun,
  CloudSunRain,
  Cloudy,
  Moon,
  Snowflake,
  Sun,
  type LucideIcon,
} from "lucide-react";
import type { ConditionFamily } from "@/services/weather/models";

/** Lucide outline icon per condition family, by day and by night. */
export const CONDITION_ICONS: Record<ConditionFamily, { day: LucideIcon; night: LucideIcon }> = {
  clear: { day: Sun, night: Moon },
  "partly-cloudy": { day: CloudSun, night: CloudMoon },
  cloudy: { day: Cloudy, night: Cloudy },
  fog: { day: CloudFog, night: CloudFog },
  drizzle: { day: CloudDrizzle, night: CloudDrizzle },
  rain: { day: CloudRain, night: CloudRain },
  "freezing-rain": { day: CloudHail, night: CloudHail },
  snow: { day: CloudSnow, night: CloudSnow },
  showers: { day: CloudSunRain, night: CloudMoonRain },
  "snow-showers": { day: Snowflake, night: Snowflake },
  thunderstorm: { day: CloudLightning, night: CloudLightning },
  unknown: { day: CircleQuestionMark, night: CircleQuestionMark },
};

export function conditionIcon(family: ConditionFamily, isDay: boolean): LucideIcon {
  const entry = CONDITION_ICONS[family];
  return isDay ? entry.day : entry.night;
}

/** sm 14 · md 16 · lg 18 (YBZ icon tokens) · xl 24 (empty states) · hero 32 (headline height). */
export const ICON_SIZES = { sm: 14, md: 16, lg: 18, xl: 24, hero: 32 } as const;
export type IconSize = keyof typeof ICON_SIZES;
