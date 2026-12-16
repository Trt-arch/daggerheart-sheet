import type { Cost } from './Forms';

/**
 * How each Beastform feature is used at the table. Every SRD feature is read once and given a place in the turn:
 *  - move:     something you do on its own (spend a Hope to dash, retract into a shell, ask the GM a question)
 *  - variant:  a different way to attack (Trample, Takedown, Demolish), chosen in the attack window
 *  - before:   an add-on you decide before the attack roll (Rampage)
 *  - hit:      an add-on you decide once the attack hits, before damage (Hobbling Strike, Vicious Maul)
 *  - reaction: something you do in response to being attacked (Elusive Prey, Unyielding)
 *  - drop:     what makes you drop out of the form (Fragile)
 *  - passive:  always on; the numbers it changes (thresholds, flying) are applied or shown for you
 */
export type FlowPhase = 'passive' | 'move' | 'variant' | 'before' | 'hit' | 'reaction' | 'drop';
export type Flow = {
  phase: FlowPhase; label: string; cost?: Cost; prof?: number; note?: string;
  /** A die this feature rolls: added to damage, added to Evasion against one attack, or just shown. */
  dice?: { sides: number; target: 'damage' | 'evasion' | 'free'; label: string; successAt?: number };
  /** Opens a trait roll (Webslinger: a Finesse Roll). */
  roll?: 'Finesse';
  once?: boolean;
  /** An ongoing state you switch on (Armored Shell). */
  state?: string;
  /** Replaces the damage of the attack (Demolish). */
  damage?: string;
  rerollBelowProf?: boolean;
  /** A second, optional step with its own cost (Cannonball's second target). */
  extra?: { label: string; cost: Cost; note: string };
};

export const FLOW: Record<string, Flow> = {
  Agile: { phase: 'move', label: 'Silent dash', cost: { hope: 1 }, note: 'Move up to Far range without rolling.' },
  Fragile: { phase: 'drop', label: 'I took Major or greater damage', note: 'You drop out of Beastform.' },
  Companion: { phase: 'move', label: 'Help an Ally', dice: { sides: 8, target: 'free', label: 'advantage die' }, note: 'Use the d8 as your advantage die when you Help an Ally.' },
  'Elusive Prey': { phase: 'reaction', label: 'Dodge', cost: { stress: 1 }, dice: { sides: 4, target: 'evasion', label: 'Evasion' }, note: 'When an attack roll against you would succeed.' },
  'Hobbling Strike': { phase: 'hit', label: 'Hobble the target', cost: { stress: 1 }, note: 'The target is temporarily Vulnerable.' },
  'Pack Hunting': { phase: 'hit', label: 'Pack attack (an ally acted just before you)', dice: { sides: 8, target: 'damage', label: 'Pack Hunting' }, note: 'Adds a d8 to your damage.' },
  Aquatic: { phase: 'passive', label: 'Aquatic' },
  'Venomous Bite': { phase: 'hit', label: 'Poison the target', note: 'The target is temporarily Poisoned: 1d10 direct physical damage each time they act.' },
  Webslinger: { phase: 'move', label: 'Spin a web', roll: 'Finesse', note: 'On a Finesse success, temporarily Restrain a target within Close range.' },
  'Armored Shell': { phase: 'move', label: 'Retract into your shell', cost: { armor: 1 }, state: 'shell', note: 'Physical damage is reduced by your Armor Score (after resistance). You cannot act without leaving the shell.' },
  Cannonball: { phase: 'move', label: 'Be launched', cost: { stress: 1 }, note: 'An ally attacks with Agility or Strength against a target within Close range. On a success the target takes d12+2 physical damage using the ally’s Proficiency.',
    extra: { label: 'Hit a second target', cost: { hope: 1 }, note: 'A second target within Very Close range of the first takes half the damage.' } },
  Rampage: { phase: 'before', label: 'Add Proficiency', cost: { stress: 1 }, prof: 1 },
  'Thick Hide': { phase: 'passive', label: 'Thick Hide' },
  Carrier: { phase: 'passive', label: 'Carrier' },
  Trample: { phase: 'variant', label: 'Trample', cost: { stress: 1 }, note: 'Move up to Close range in a straight line and attack every target within Melee range of the line. Hits are temporarily Vulnerable.' },
  'Venomous Strike': { phase: 'variant', label: 'Venomous Strike', note: 'Attack any number of targets within Very Close range. A hit makes the target temporarily Poisoned: 1d10 direct physical damage each time they act.' },
  'Warning Hiss': { phase: 'move', label: 'Hiss', cost: { stress: 1 }, note: 'Any number of targets within Melee range must move back to Very Close range.' },
  Fleet: { phase: 'move', label: 'Sprint', cost: { hope: 1 }, note: 'Move up to Far range without rolling.' },
  Takedown: { phase: 'variant', label: 'Takedown', cost: { stress: 1 }, prof: 2, note: 'Move into Melee range of the target and attack. On a success the target must mark a Stress.' },
  'Bird’s-Eye View': { phase: 'move', label: 'Look from above', once: true, note: 'Ask the GM a question about the scene below you, no roll. The first character to act on it has advantage.' },
  'Hollow Bones': { phase: 'passive', label: 'Hollow Bones' },
  'Vicious Maul': { phase: 'hit', label: 'Add Proficiency', cost: { hope: 1 }, prof: 1, note: 'The target is made Vulnerable.' },
  'Physical Defense': { phase: 'passive', label: 'Physical Defense' },
  'Snapping Strike': { phase: 'hit', label: 'Clamp in your jaws', cost: { hope: 1 }, note: 'The target is temporarily Restrained and Vulnerable.' },
  Demolish: { phase: 'variant', label: 'Demolish', cost: { hope: 1 }, damage: 'd8+10 phy', note: 'Move up to Far range in a straight line and attack every target within Melee range of the line. Hits are temporarily Vulnerable.' },
  Undaunted: { phase: 'passive', label: 'Undaunted' },
  'Devastating Strikes': { phase: 'hit', label: 'Devastating Strike (Severe damage)', cost: { stress: 1 }, note: 'If you deal Severe damage to a target within Melee range, they mark an additional Hit Point.' },
  'Massive Stride': { phase: 'passive', label: 'Massive Stride' },
  'Deadly Raptor': { phase: 'hit', label: 'Dive attack (moved in a straight line from Close range)', rerollBelowProf: true, note: 'Reroll every damage die that rolled lower than your Proficiency.' },
  'Ocean Master': { phase: 'hit', label: 'Restrain the target', note: 'The target within Melee range is temporarily Restrained.' },
  Unyielding: { phase: 'reaction', label: 'Roll to resist', dice: { sides: 6, target: 'free', label: 'Armor Slot save', successAt: 5 }, note: 'When you would mark an Armor Slot: on 5 or higher, reduce the severity by one threshold without marking it.' },
};

export const flowOf = (name: string): Flow => FLOW[name] ?? { phase: 'passive', label: name };

export const PHASE_TITLE: Record<FlowPhase, string> = {
  move: 'Moves', reaction: 'Reactions', variant: 'Attack moves', before: 'Before the attack roll', hit: 'When your attack hits', drop: 'Dropping out', passive: 'Always on',
};
