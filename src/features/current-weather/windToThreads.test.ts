import { windAngle, windSpeedToThreadSpeed, windToThreads } from "./windToThreads";

const desktop = { phone: false, reducedMotion: false };
const wind = (windSpeed: number | null, windDirection: number | null = 270, windGusts: number | null = null) => ({
  windSpeed,
  windDirection,
  windGusts,
});

describe("windAngle", () => {
  it.each([
    // [from, screen angle, what the lines do]
    [180, 90, "a southerly flows up the screen (north)"],
    [270, 0, "a westerly flows left to right (east)"],
    [0, 270, "a northerly flows down the screen (south)"],
    [90, 180, "an easterly flows right to left (west)"],
    [225, 45, "a south-westerly flows up and to the right (north-east)"],
    [315, 315, "a north-westerly flows down and to the right (south-east)"],
    [45, 225, "a north-easterly flows down and to the left (south-west)"],
    [135, 135, "a south-easterly flows up and to the left (north-west)"],
    [360, 270, "360 is the same as 0"],
  ])("from %i° gives %i°: %s", (from, expected) => {
    expect(windAngle(from)).toBeCloseTo(expected);
  });

  it("always lands in [0, 360)", () => {
    for (let from = -720; from <= 720; from += 15) {
      const angle = windAngle(from);
      expect(angle).toBeGreaterThanOrEqual(0);
      expect(angle).toBeLessThan(360);
    }
  });
});

describe("windSpeedToThreadSpeed", () => {
  it("drifts at 0.1 when calm", () => {
    expect(windSpeedToThreadSpeed(0)).toBe(0.1);
    expect(windSpeedToThreadSpeed(1.9)).toBe(0.1);
  });

  it("rises monotonically and is capped near gale force", () => {
    let previous = 0;
    for (let kmh = 2; kmh <= 60; kmh += 2) {
      const speed = windSpeedToThreadSpeed(kmh);
      expect(speed).toBeGreaterThanOrEqual(previous);
      previous = speed;
    }
    expect(windSpeedToThreadSpeed(60)).toBeCloseTo(1.1);
    expect(windSpeedToThreadSpeed(120)).toBeCloseTo(1.1);
  });
});

describe("windToThreads", () => {
  it("calm air: slow and smooth", () => {
    const props = windToThreads(wind(1, 200, 2), desktop);
    expect(props.speed).toBe(0.1);
    expect(props.amplitude).toBeLessThan(0.9);
    expect(props.fray).toBeLessThan(0.3);
    expect(props.paused).toBe(false);
  });

  it("a breeze moves faster than calm and slower than a gale", () => {
    const calm = windToThreads(wind(1), desktop);
    const breeze = windToThreads(wind(15), desktop);
    const gale = windToThreads(wind(65), desktop);
    expect(breeze.speed).toBeGreaterThan(calm.speed);
    expect(gale.speed).toBeGreaterThan(breeze.speed);
    expect(gale.speed).toBeCloseTo(1.1);
    expect(gale.amplitude).toBeGreaterThan(breeze.amplitude);
  });

  it("gusty air looks ragged, steady air smooth", () => {
    const steady = windToThreads(wind(20, 270, 22), desktop);
    const gusty = windToThreads(wind(20, 270, 55), desktop);
    expect(gusty.amplitude).toBeGreaterThan(steady.amplitude + 0.8);
    expect(gusty.fray).toBeGreaterThan(steady.fray + 0.5);
    expect(gusty.speed).toBe(steady.speed);
  });

  it("caps the gust effect and ignores gusts below the mean", () => {
    expect(windToThreads(wind(10, 0, 200), desktop).fray).toBeCloseTo(0.85);
    expect(windToThreads(wind(10, 0, 5), desktop)).toEqual(windToThreads(wind(10, 0, null), desktop));
  });

  it("takes its angle from the wind direction", () => {
    expect(windToThreads(wind(10, 180), desktop).angle).toBeCloseTo(90);
    expect(windToThreads(wind(10, 270), desktop).angle).toBeCloseTo(0);
  });

  it("null wind: neutral and paused", () => {
    const props = windToThreads(wind(null, null, null), desktop);
    expect(props.paused).toBe(true);
    expect(props.speed).toBe(0);
    expect(Number.isFinite(props.angle)).toBe(true);
  });

  it("speed without a direction still moves, at a neutral angle", () => {
    const props = windToThreads(wind(12, null), desktop);
    expect(props.paused).toBe(false);
    expect(props.angle).toBe(windToThreads(wind(null), desktop).angle);
  });

  it("reduced motion pauses on a still frame", () => {
    expect(windToThreads(wind(30, 90, 50), { phone: false, reducedMotion: true }).paused).toBe(true);
  });

  it("draws fewer lines on phones", () => {
    expect(windToThreads(wind(10), desktop).lineCount).toBe(60);
    expect(windToThreads(wind(10), { phone: true, reducedMotion: false }).lineCount).toBe(36);
  });

  it("stays faint so the hero text keeps its contrast", () => {
    const { opacity } = windToThreads(wind(60, 0, 100), desktop);
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThanOrEqual(0.3);
  });
});
