// The eight ninjas people can fight as. All of them are our own: names, looks, weapons and moves.
import type { VillageId } from '../shinobi/villages';

export type FighterId = 'ember' | 'gale' | 'tide' | 'volt' | 'slate' | 'cinder' | 'wisp' | 'dusk';
export type Weapon = 'twin-blades' | 'war-fan' | 'glaive' | 'spear' | 'hammer' | 'greatsword' | 'chain-sickle' | 'claws';
export type Headgear = 'topknot' | 'straw-hat' | 'ponytail' | 'horns' | 'wrap' | 'long-hair' | 'veil' | 'ears';

export type Fighter = {
  id: FighterId;
  name: string;
  /** Said under the name. */
  title: string;
  /** Whose element, and so whose full-screen technique, they command. */
  village: VillageId;
  weapon: Weapon;
  weaponName: string;
  headgear: Headgear;
  /** The strongest move, kept for a crushing lead. */
  ultimate: string;
  colors: { cloth: string; trim: string; glow: string };
};

export const FIGHTERS: Record<FighterId, Fighter> = {
  ember: { id: 'ember', name: 'Ember', title: 'the Hotfix', village: 'leaf', weapon: 'twin-blades', weaponName: 'Twin blades', headgear: 'topknot', ultimate: 'Hundred Hotfixes', colors: { cloth: '#c33a14', trim: '#ffb347', glow: '#ffc247' } },
  gale: { id: 'gale', name: 'Gale', title: 'the Refactor', village: 'sand', weapon: 'war-fan', weaponName: 'War fan', headgear: 'straw-hat', ultimate: 'Clean Sweep', colors: { cloth: '#17805a', trim: '#b8ffd9', glow: '#7df0bb' } },
  tide: { id: 'tide', name: 'Tide', title: 'the Deep Merge', village: 'mist', weapon: 'glaive', weaponName: 'Moon glaive', headgear: 'ponytail', ultimate: 'Merge of the Deep', colors: { cloth: '#1c5fc0', trim: '#8fe3ff', glow: '#8fe3ff' } },
  volt: { id: 'volt', name: 'Volt', title: 'the Force Push', village: 'cloud', weapon: 'spear', weaponName: 'Storm spear', headgear: 'horns', ultimate: 'Force Push', colors: { cloth: '#6a35c9', trim: '#e6d4ff', glow: '#d2b1ff' } },
  slate: { id: 'slate', name: 'Slate', title: 'the Monolith', village: 'stone', weapon: 'hammer', weaponName: 'Stone hammer', headgear: 'wrap', ultimate: 'Legacy Crusher', colors: { cloth: '#8a5a1e', trim: '#ffe3a3', glow: '#ffd77f' } },
  cinder: { id: 'cinder', name: 'Cinder', title: 'the Red Build', village: 'leaf', weapon: 'greatsword', weaponName: 'Greatsword', headgear: 'long-hair', ultimate: 'Break the Build', colors: { cloth: '#8e1430', trim: '#ff8f70', glow: '#ff7f5c' } },
  wisp: { id: 'wisp', name: 'Wisp', title: 'the Silent Commit', village: 'mist', weapon: 'chain-sickle', weaponName: 'Chain sickle', headgear: 'veil', ultimate: 'No Commit Message', colors: { cloth: '#157f8c', trim: '#c6fbff', glow: '#7ff0f5' } },
  dusk: { id: 'dusk', name: 'Dusk', title: 'the Night Deploy', village: 'cloud', weapon: 'claws', weaponName: 'Steel claws', headgear: 'ears', ultimate: 'Friday Deploy', colors: { cloth: '#8c2f86', trim: '#ffc4f2', glow: '#ff9fe9' } },
};

export const FIGHTER_IDS = Object.keys(FIGHTERS) as FighterId[];

export function isFighterId(value: unknown): value is FighterId {
  return typeof value === 'string' && Object.hasOwn(FIGHTERS, value);
}

/** The ninja whose element is a village's, leaving out one that is taken. */
export function fighterFor(village: VillageId, taken?: FighterId): FighterId {
  const free = FIGHTER_IDS.filter((id) => id !== taken);
  return free.find((id) => FIGHTERS[id].village === village) ?? free[0];
}

/** Two fighters that are never the same: what was asked for where it can be, else one that fits. */
export function pairFighters(asked: { a?: unknown; b?: unknown }, villages: { a: VillageId; b: VillageId }): { a: FighterId; b: FighterId } {
  const b = isFighterId(asked.b) && asked.b !== asked.a ? asked.b : undefined;
  const a = isFighterId(asked.a) ? asked.a : fighterFor(villages.a, b);
  return { a, b: b ?? fighterFor(villages.b, a) };
}
