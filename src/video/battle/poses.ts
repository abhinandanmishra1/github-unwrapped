// How a fighter holds themselves. Angles are in degrees from straight down, positive forward (to the
// right); every pose is plain numbers, so any two can be blended.

export type Pose = {
  /** Hip height in the 200 x 200 box; feet of a standing pose are near 188. */
  hip: number;
  lean: number;
  /** Upper arm and forearm: the back arm, then the front one, which holds the weapon. */
  arms: readonly [readonly [number, number], readonly [number, number]];
  /** Thigh and shin: the back leg, then the front one. */
  legs: readonly [readonly [number, number], readonly [number, number]];
  /** Direction the weapon points, as the arms are measured: 90 is straight ahead, 180 up. */
  weapon: number;
};

export const POSES = {
  stance: { hip: 124, lean: 12, arms: [[-30, 60], [38, 96]], legs: [[-34, -24], [42, 2]], weapon: 128 },
  run: { hip: 120, lean: 30, arms: [[-58, -70], [-36, -20]], legs: [[-46, -84], [64, 10]], weapon: -72 },
  windup: { hip: 128, lean: -6, arms: [[64, 88], [-128, -164]], legs: [[-40, -52], [48, 0]], weapon: -152 },
  slash: { hip: 132, lean: 34, arms: [[-64, -84], [82, 72]], legs: [[-58, -62], [68, 2]], weapon: 74 },
  block: { hip: 126, lean: -8, arms: [[40, 128], [58, 138]], legs: [[-44, -34], [36, -4]], weapon: 176 },
  hit: { hip: 122, lean: -34, arms: [[70, 96], [96, 120]], legs: [[-18, -46], [52, 22]], weapon: 150 },
  launch: { hip: 104, lean: -62, arms: [[88, 118], [112, 146]], legs: [[34, -8], [72, 28]], weapon: 168 },
  kneel: { hip: 152, lean: 24, arms: [[26, 18], [44, 20]], legs: [[-14, -88], [82, -4]], weapon: 62 },
  leap: { hip: 108, lean: 14, arms: [[-96, -128], [-150, -176]], legs: [[-44, -108], [78, -28]], weapon: 188 },
  focus: { hip: 126, lean: 4, arms: [[30, 128], [44, 134]], legs: [[-36, -26], [40, 6]], weapon: 172 },
  release: { hip: 128, lean: -8, arms: [[-112, -138], [116, 142]], legs: [[-42, -26], [46, 8]], weapon: 158 },
  victory: { hip: 118, lean: -4, arms: [[-26, 24], [142, 168]], legs: [[-18, -10], [20, 2]], weapon: 176 },
} as const satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;

const between = (a: number, b: number, t: number) => a + (b - a) * t;

export function blend(from: Pose, to: Pose, t: number): Pose {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const pair = (a: readonly [number, number], b: readonly [number, number]) => [between(a[0], b[0], t), between(a[1], b[1], t)] as const;
  return {
    hip: between(from.hip, to.hip, t),
    lean: between(from.lean, to.lean, t),
    arms: [pair(from.arms[0], to.arms[0]), pair(from.arms[1], to.arms[1])],
    legs: [pair(from.legs[0], to.legs[0]), pair(from.legs[1], to.legs[1])],
    weapon: between(from.weapon, to.weapon, t),
  };
}
