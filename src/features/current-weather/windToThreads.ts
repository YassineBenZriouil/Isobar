import type { ThreadsProps } from "@/components/reactbits/Threads";
import type { CurrentConditions } from "@/services/weather/models";

export type WindThreadsProps = Required<
  Pick<
    ThreadsProps,
    | "angle"
    | "speed"
    | "amplitude"
    | "fray"
    | "lineCount"
    | "opacity"
    | "paused"
    | "distance"
    | "thickness"
    | "fade"
    | "softness"
    | "brightness"
  >
>;

export interface WindThreadsOptions {
  /** Below the `md` breakpoint: fewer lines. */
  phone: boolean;
  /** `prefers-reduced-motion: reduce`: one still frame. */
  reducedMotion: boolean;
}

/** Below this the air is calm (Beaufort 0): the lines barely drift. */
export const CALM_KMH = 2;
/** Speed is capped here (Beaufort 7-8, near gale); stronger wind looks the same. */
export const MAX_KMH = 60;
/** Gusts this far above the mean wind read as fully ragged. */
export const MAX_GUST_SPREAD_KMH = 25;

const CALM_SPEED = 0.1;
const MAX_SPEED = 1.1;
/** The angle shown when the direction is unknown: a gentle rise to the right. */
const NEUTRAL_ANGLE = 15;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Screen angle for the Threads component. Its lines gather at their start and fan out along
 * local +x, which is rotated anticlockwise by `angle` degrees with y pointing up the screen,
 * so 0 runs left to right and 90 runs bottom to top. The wind blows TOWARDS `from + 180`
 * (a compass bearing, clockwise from north), so the screen angle is `90 - (from + 180)`.
 */
export function windAngle(fromDegrees: number): number {
  const angle = (90 - (fromDegrees + 180)) % 360;
  return angle < 0 ? angle + 360 : angle;
}

/** 0.1 when calm, rising with an eased curve to 1.1 at 60 km/h and above. */
export function windSpeedToThreadSpeed(kmh: number): number {
  if (kmh < CALM_KMH) return CALM_SPEED;
  const t = clamp((kmh - CALM_KMH) / (MAX_KMH - CALM_KMH), 0, 1);
  return CALM_SPEED + (MAX_SPEED - CALM_SPEED) * t ** 0.75;
}

/**
 * Maps the current wind (canonical km/h, degrees FROM) to the Threads background's props:
 * direction sets the angle, mean speed the drift, and the gust spread how ragged the lines are.
 */
export function windToThreads(
  current: Pick<CurrentConditions, "windSpeed" | "windDirection" | "windGusts">,
  { phone, reducedMotion }: WindThreadsOptions,
): WindThreadsProps {
  const base = {
    lineCount: phone ? 36 : 60,
    opacity: 0.3,
    distance: 0.4,
    thickness: phone ? 0.75 : 0.6,
    fade: 0.2,
    softness: 0.6,
    brightness: 1.4,
  };

  const kmh = current.windSpeed;
  if (kmh === null || !Number.isFinite(kmh)) {
    return { ...base, angle: NEUTRAL_ANGLE, speed: 0, amplitude: 0.9, fray: 0.35, paused: true };
  }

  const speedKmh = Math.max(0, kmh);
  const strength = clamp(speedKmh / MAX_KMH, 0, 1);
  const gusts = current.windGusts ?? speedKmh;
  const gustiness = clamp((gusts - speedKmh) / MAX_GUST_SPREAD_KMH, 0, 1);

  return {
    ...base,
    angle: current.windDirection === null ? NEUTRAL_ANGLE : windAngle(current.windDirection),
    speed: windSpeedToThreadSpeed(speedKmh),
    amplitude: 0.55 + 0.45 * strength + 1.1 * gustiness,
    fray: 0.2 + 0.65 * gustiness,
    paused: reducedMotion,
  };
}
