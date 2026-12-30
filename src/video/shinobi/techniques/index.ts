import type { ComponentType } from 'react';
import type { VillageId } from '../../../lib/shinobi/villages';
import { Earth } from './Earth';
import { Fire } from './Fire';
import { Lightning } from './Lightning';
import type { TechniqueProps } from './shared';
import { Water } from './Water';
import { Wind } from './Wind';

export { TECHNIQUE_FRAMES, type TechniqueProps } from './shared';

/** Each village's signature technique, full screen, from its release to the end of the scene. */
export const TECHNIQUES: Record<VillageId, ComponentType<TechniqueProps>> = {
  leaf: Fire,
  sand: Wind,
  mist: Water,
  cloud: Lightning,
  stone: Earth,
};
