import type { CharPose } from './sprites';

/** Arm positions through each action (radians, see CharPose): a wind-up, the blow, the follow-through. */
export const POSES: Record<string, CharPose[]> = {
  swing: [{ armF: 2.5, armB: -0.7, stance: 2.5 }, { armF: 1.9, armB: -0.5, stance: 3 }, { armF: 0.6, armB: 0, stance: 3 }, { armF: -1, armB: 0.4, stance: 3 }, { armF: -1.7, armB: 0.6, stance: 3 }, { armF: -1.45, armB: 0.4, stance: 2 }],
  thrust: [{ armF: 1.1, armB: -0.4, stance: 3 }, { armF: 0.3, armB: 0, stance: 3.5 }, { armF: -1.2, armB: 0.5, stance: 4 }, { armF: -1.55, armB: 0.6, stance: 4 }, { armF: -1.55, armB: 0.6, stance: 4 }, { armF: -1.1, armB: 0.3, stance: 3 }],
  smash: [{ armF: 3.0, armB: 2.6, stance: 2 }, { armF: 2.9, armB: 2.4, stance: 2.5 }, { armF: 1.7, armB: 1.4, crouch: 1, stance: 3 }, { armF: -0.2, armB: -0.2, crouch: 3, stance: 4 }, { armF: -1.1, armB: -0.9, crouch: 4, stance: 4 }, { armF: -0.9, armB: -0.7, crouch: 2, stance: 3 }],
  cast: [{ armF: -1.1, armB: 1.1, stance: 1 }, { armF: -2.1, armB: 2.1, stance: 1.5 }, { armF: -2.8, armB: 2.8, stance: 2 }, { armF: -2.8, armB: 2.8, stance: 2 }, { armF: -2.2, armB: 2.2, stance: 1.5 }],
  guard: [{ armF: -1.95, armB: -1.4, stance: 3, crouch: 1 }],
  hurt: [{ armF: 0.7, armB: 0.7, stance: 1, crouch: 1 }],
};
// Work reuses the strokes: chopping swings, mining and digging smash, picking crouches.
POSES.chop = POSES.swing;
POSES.mine = POSES.smash;
POSES.dig = POSES.smash;
POSES.pick = POSES.hurt;
