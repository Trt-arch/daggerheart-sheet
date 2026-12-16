// Beastform options from the Daggerheart SRD 2.0 (Druid). Used under the Darrington Press Community Gaming License; see the attribution in the footer.

export type BeastTrait = 'Agility' | 'Strength' | 'Finesse' | 'Instinct' | 'Presence' | 'Knowledge';
export type Beastform = {
  id: string; name: string; tier: 1 | 2 | 3 | 4; examples: string;
  /** Trait bonus, Evasion bonus and the attack the form uses (range, trait, damage such as 'd8+2 phy'). */
  trait?: BeastTrait; traitBonus?: number; evasion?: number; range?: string; attackTrait?: BeastTrait; damage?: string;
  advantages?: string[]; features?: { name: string; text: string }[];
  /** Legendary / Mythic Beast: upgrades another form. */
  upgrade?: { text: string; damage: number; trait: number; evasion: number; dieSteps: number; maxTier: 1 | 2 };
}

export const BEASTFORMS: Beastform[] = [
  {
    "id": "agile-scout",
    "name": "Agile Scout",
    "tier": 1,
    "examples": "Fox, Mouse, Weasel, etc.",
    "trait": "Agility",
    "traitBonus": 1,
    "evasion": 2,
    "range": "Melee",
    "attackTrait": "Agility",
    "damage": "d4 phy",
    "advantages": [
      "deceive",
      "locate",
      "sneak"
    ],
    "features": [
      {
        "name": "Agile",
        "text": "Your movement is silent, and you can spend a Hope to move up to Far range without rolling."
      },
      {
        "name": "Fragile",
        "text": "When you take Major or greater damage, you drop out of Beastform."
      }
    ]
  },
  {
    "id": "household-friend",
    "name": "Household Friend",
    "tier": 1,
    "examples": "Cat, Dog, Rabbit, etc.",
    "trait": "Instinct",
    "traitBonus": 1,
    "evasion": 2,
    "range": "Melee",
    "attackTrait": "Instinct",
    "damage": "d6 phy",
    "advantages": [
      "climb",
      "locate",
      "protect"
    ],
    "features": [
      {
        "name": "Companion",
        "text": "When you Help an Ally, you can roll a d8 as your advantage die."
      },
      {
        "name": "Fragile",
        "text": "When you take Major or greater damage, you drop out of Beastform."
      }
    ]
  },
  {
    "id": "nimble-grazer",
    "name": "Nimble Grazer",
    "tier": 1,
    "examples": "Deer, Gazelle, Goat, etc.",
    "trait": "Agility",
    "traitBonus": 1,
    "evasion": 3,
    "range": "Melee",
    "attackTrait": "Agility",
    "damage": "d6 phy",
    "advantages": [
      "leap",
      "sneak",
      "sprint"
    ],
    "features": [
      {
        "name": "Elusive Prey",
        "text": "When an attack roll against you would succeed, you can mark a Stress and roll a d4. Add the result to your Evasion against this attack."
      },
      {
        "name": "Fragile",
        "text": "When you take Major or greater damage, you drop out of Beastform."
      }
    ]
  },
  {
    "id": "pack-predator",
    "name": "Pack Predator",
    "tier": 1,
    "examples": "Coyote, Hyena, Wolf, etc.",
    "trait": "Strength",
    "traitBonus": 2,
    "evasion": 1,
    "range": "Melee",
    "attackTrait": "Strength",
    "damage": "d8+2 phy",
    "advantages": [
      "attack",
      "sprint",
      "track"
    ],
    "features": [
      {
        "name": "Hobbling Strike",
        "text": "When you succeed on an attack against a target within Melee range, you can mark a Stress to make the target temporarily Vulnerable."
      },
      {
        "name": "Pack Hunting",
        "text": "When you succeed on an attack against the same target as an ally who acts immediately before you, add a d8 to your damage roll."
      }
    ]
  },
  {
    "id": "aquatic-scout",
    "name": "Aquatic Scout",
    "tier": 1,
    "examples": "Eel, Fish, Octopus, etc.",
    "trait": "Agility",
    "traitBonus": 1,
    "evasion": 2,
    "range": "Melee",
    "attackTrait": "Agility",
    "damage": "d4 phy",
    "advantages": [
      "navigate",
      "sneak",
      "swim"
    ],
    "features": [
      {
        "name": "Aquatic",
        "text": "You can breathe and move naturally underwater."
      },
      {
        "name": "Fragile",
        "text": "When you take Major or greater damage, you drop out of Beastform."
      }
    ]
  },
  {
    "id": "stalking-arachnid",
    "name": "Stalking Arachnid",
    "tier": 1,
    "examples": "Tarantula, Wolf Spider, etc.",
    "trait": "Finesse",
    "traitBonus": 1,
    "evasion": 2,
    "range": "Melee",
    "attackTrait": "Finesse",
    "damage": "d6+1 phy",
    "advantages": [
      "attack",
      "climb",
      "sneak"
    ],
    "features": [
      {
        "name": "Venomous Bite",
        "text": "When you succeed on an attack against a target within Melee range, the target becomes temporarily Poisoned. A Poisoned creature takes 1d10 direct physical damage each time they act."
      },
      {
        "name": "Webslinger",
        "text": "You can create a strong web material useful for both adventuring and battle. The web is resilient enough to support one creature. You can temporarily Restrain a target within Close range by succeeding on a Finesse Roll against them."
      }
    ]
  },
  {
    "id": "armored-sentry",
    "name": "Armored Sentry",
    "tier": 2,
    "examples": "Armadillo, Pangolin, Turtle, etc.",
    "trait": "Strength",
    "traitBonus": 1,
    "evasion": 1,
    "range": "Melee",
    "attackTrait": "Strength",
    "damage": "d8+2 phy",
    "advantages": [
      "dig",
      "locate",
      "protect"
    ],
    "features": [
      {
        "name": "Armored Shell",
        "text": "Your hardened exterior gives you resistance to physical damage. Additionally, mark an Armor Slot to retract into your shell. While in your shell, physical damage is reduced by a number equal to your Armor Score (after applying resistance), but you can’t perform other actions without leaving this form."
      },
      {
        "name": "Cannonball",
        "text": "Mark a Stress to allow an ally to throw or launch you at an adversary. To do so, the ally makes an attack roll using Agility or Strength (their choice) against a target within Close range. On a success, the adversary takes d12+2 physical damage using the thrower’s Proficiency. You can spend a Hope to target an additional adversary within Very Close range of the first. The second target takes half the damage dealt to the first target."
      }
    ]
  },
  {
    "id": "powerful-beast",
    "name": "Powerful Beast",
    "tier": 2,
    "examples": "Bear, Bull, Moose, etc.",
    "trait": "Strength",
    "traitBonus": 3,
    "evasion": 1,
    "range": "Melee",
    "attackTrait": "Strength",
    "damage": "d10+4 phy",
    "advantages": [
      "navigate",
      "protect",
      "scare"
    ],
    "features": [
      {
        "name": "Rampage",
        "text": "When you roll a 1 on a damage die, you can roll a d10 and add the result to the damage roll. Additionally, before you make an attack roll, you can mark a Stress to gain a +1 bonus to your Proficiency for that attack."
      },
      {
        "name": "Thick Hide",
        "text": "You gain a +2 bonus to your damage thresholds."
      }
    ]
  },
  {
    "id": "mighty-strider",
    "name": "Mighty Strider",
    "tier": 2,
    "examples": "Camel, Horse, Zebra, etc.",
    "trait": "Agility",
    "traitBonus": 1,
    "evasion": 2,
    "range": "Melee",
    "attackTrait": "Agility",
    "damage": "d8+1 phy",
    "advantages": [
      "leap",
      "navigate",
      "sprint"
    ],
    "features": [
      {
        "name": "Carrier",
        "text": "You can carry up to two willing allies with you when you move."
      },
      {
        "name": "Trample",
        "text": "Mark a Stress to move up to Close range in a straight line and make an attack against all targets within Melee range of the line. Targets you succeed against take d8+1 physical damage using your Proficiency and are temporarily Vulnerable."
      }
    ]
  },
  {
    "id": "striking-serpent",
    "name": "Striking Serpent",
    "tier": 2,
    "examples": "Cobra, Rattlesnake, Viper, etc.",
    "trait": "Finesse",
    "traitBonus": 1,
    "evasion": 2,
    "range": "Very Close",
    "attackTrait": "Finesse",
    "damage": "d8+4 phy",
    "advantages": [
      "climb",
      "deceive",
      "sprint"
    ],
    "features": [
      {
        "name": "Venomous Strike",
        "text": "Make an attack against any number of targets within Very Close range. On a success, a target is temporarily Poisoned. A Poisoned creature takes 1d10 direct physical damage each time they act."
      },
      {
        "name": "Warning Hiss",
        "text": "Mark a Stress to force any number of targets within Melee range to move back to Very Close range."
      }
    ]
  },
  {
    "id": "pouncing-predator",
    "name": "Pouncing Predator",
    "tier": 2,
    "examples": "Cheetah, Lion, Panther, etc.",
    "trait": "Instinct",
    "traitBonus": 1,
    "evasion": 3,
    "range": "Melee",
    "attackTrait": "Instinct",
    "damage": "d8+6 phy",
    "advantages": [
      "attack",
      "climb",
      "sneak"
    ],
    "features": [
      {
        "name": "Fleet",
        "text": "Spend a Hope to move up to Far range without rolling."
      },
      {
        "name": "Takedown",
        "text": "Mark a Stress to move into Melee range of a target and make an attack roll against them. On a success, you gain a +2 bonus to your Proficiency for this attack and the target must mark a Stress."
      }
    ]
  },
  {
    "id": "winged-beast",
    "name": "Winged Beast",
    "tier": 2,
    "examples": "Hawk, Owl, Raven, etc.",
    "trait": "Finesse",
    "traitBonus": 1,
    "evasion": 3,
    "range": "Melee",
    "attackTrait": "Finesse",
    "damage": "d4+2 phy",
    "advantages": [
      "deceive",
      "locate",
      "scare"
    ],
    "features": [
      {
        "name": "Bird’s-Eye View",
        "text": "You can fly at will. Once per rest while you are airborne, you can ask the GM a question about the scene below you without needing to roll. The first time a character makes a roll to act on this information, they gain advantage on the roll."
      },
      {
        "name": "Hollow Bones",
        "text": "You gain a −2 penalty to your damage thresholds."
      }
    ]
  },
  {
    "id": "great-predator",
    "name": "Great Predator",
    "tier": 3,
    "examples": "Dire Wolf, Velociraptor, Sabertooth Tiger, etc.",
    "trait": "Strength",
    "traitBonus": 2,
    "evasion": 2,
    "range": "Melee",
    "attackTrait": "Strength",
    "damage": "d12+8 phy",
    "advantages": [
      "attack",
      "sneak",
      "sprint"
    ],
    "features": [
      {
        "name": "Carrier",
        "text": "You can carry up to two willing allies with you when you move."
      },
      {
        "name": "Vicious Maul",
        "text": "When you succeed on an attack against a target, you can spend a Hope to make them temporarily Vulnerable and gain a +1 bonus to your Proficiency for this attack."
      }
    ]
  },
  {
    "id": "mighty-lizard",
    "name": "Mighty Lizard",
    "tier": 3,
    "examples": "Alligator, Crocodile, Gila Monster, etc.",
    "trait": "Instinct",
    "traitBonus": 2,
    "evasion": 1,
    "range": "Melee",
    "attackTrait": "Instinct",
    "damage": "d10+7 phy",
    "advantages": [
      "attack",
      "sneak",
      "track"
    ],
    "features": [
      {
        "name": "Physical Defense",
        "text": "You gain a +3 bonus to your damage thresholds."
      },
      {
        "name": "Snapping Strike",
        "text": "When you succeed on an attack against a target within Melee range, you can spend a Hope to clamp that opponent in your jaws, making them temporarily Restrained and Vulnerable."
      }
    ]
  },
  {
    "id": "great-winged-beast",
    "name": "Great Winged Beast",
    "tier": 3,
    "examples": "Giant Eagle, Falcon, etc.",
    "trait": "Finesse",
    "traitBonus": 2,
    "evasion": 3,
    "range": "Melee",
    "attackTrait": "Finesse",
    "damage": "d8+6 phy",
    "advantages": [
      "deceive",
      "distract",
      "locate"
    ],
    "features": [
      {
        "name": "Bird’s-Eye View",
        "text": "You can fly at will. Once per rest while you are airborne, you can ask the GM a question about the scene below you without needing to roll. The first time a character makes a roll to act on this information, they gain advantage on the roll."
      },
      {
        "name": "Carrier",
        "text": "You can carry up to two willing allies with you when you move."
      }
    ]
  },
  {
    "id": "aquatic-predator",
    "name": "Aquatic Predator",
    "tier": 3,
    "examples": "Dolphin, Orca, Shark, etc.",
    "trait": "Agility",
    "traitBonus": 2,
    "evasion": 4,
    "range": "Melee",
    "attackTrait": "Agility",
    "damage": "d10+6 phy",
    "advantages": [
      "attack",
      "swim",
      "track"
    ],
    "features": [
      {
        "name": "Aquatic",
        "text": "You can breathe and move naturally underwater."
      },
      {
        "name": "Vicious Maul",
        "text": "When you succeed on an attack against a target, you can spend a Hope to make them Vulnerable and gain a +1 bonus to your Proficiency for this attack."
      }
    ]
  },
  {
    "id": "legendary-beast",
    "name": "Legendary Beast",
    "tier": 3,
    "examples": "Upgraded Tier 1 Options",
    "upgrade": {
      "text": "Pick a Tier 1 Beastform option and become a larger, more powerful version of that creature. You keep all traits and features of the original form and gain: +6 to damage rolls, +1 to the trait used by this form, +2 to Evasion.",
      "damage": 6,
      "trait": 1,
      "evasion": 2,
      "dieSteps": 0,
      "maxTier": 1
    }
  },
  {
    "id": "legendary-hybrid",
    "name": "Legendary Hybrid",
    "tier": 3,
    "examples": "Griffon, Sphinx, etc.",
    "trait": "Strength",
    "traitBonus": 2,
    "evasion": 3,
    "range": "Melee",
    "attackTrait": "Strength",
    "damage": "d10+8 phy",
    "features": [
      {
        "name": "Hybrid Features",
        "text": "To transform into this creature, mark an additional Stress. Choose any two Beastform options from Tiers 1–2. Choose a total of four advantages and two features from those options."
      }
    ]
  },
  {
    "id": "massive-behemoth",
    "name": "Massive Behemoth",
    "tier": 4,
    "examples": "Elephant, Mammoth, Rhinoceros, etc.",
    "trait": "Strength",
    "traitBonus": 3,
    "evasion": 1,
    "range": "Melee",
    "attackTrait": "Strength",
    "damage": "d12+12 phy",
    "advantages": [
      "locate",
      "protect",
      "scare",
      "sprint"
    ],
    "features": [
      {
        "name": "Carrier",
        "text": "You can carry up to four willing allies with you when you move."
      },
      {
        "name": "Demolish",
        "text": "Spend a Hope to move up to Far range in a straight line and make an attack against all targets within Melee range of the line. Targets you succeed against take d8+10 physical damage using your Proficiency and are temporarily Vulnerable."
      },
      {
        "name": "Undaunted",
        "text": "You gain a +2 bonus to all your damage thresholds."
      }
    ]
  },
  {
    "id": "terrible-lizard",
    "name": "Terrible Lizard",
    "tier": 4,
    "examples": "Brachiosaurus, Tyrannosaurus, etc.",
    "trait": "Strength",
    "traitBonus": 3,
    "evasion": 2,
    "range": "Melee",
    "attackTrait": "Strength",
    "damage": "d12+10 phy",
    "advantages": [
      "attack",
      "deceive",
      "scare",
      "track"
    ],
    "features": [
      {
        "name": "Devastating Strikes",
        "text": "When you deal Severe damage to a target within Melee range, you can mark a Stress to force them to mark an additional Hit Point."
      },
      {
        "name": "Massive Stride",
        "text": "You can move up to Far range without rolling. You ignore rough terain (at the GM’s discretion) due to your size."
      }
    ]
  },
  {
    "id": "mythic-aerial-hunter",
    "name": "Mythic Aerial Hunter",
    "tier": 4,
    "examples": "Dragon, Pterodactyl, Roc, Wyvern, etc.",
    "trait": "Finesse",
    "traitBonus": 3,
    "evasion": 4,
    "range": "Melee",
    "attackTrait": "Finesse",
    "damage": "d10+11 phy",
    "advantages": [
      "attack",
      "deceive",
      "locate",
      "navigate"
    ],
    "features": [
      {
        "name": "Carrier",
        "text": "You can carry up to three willing allies with you when you move."
      },
      {
        "name": "Deadly Raptor",
        "text": "You can fly at will and move up to Far range as part of your action. When you move in a straight line into Melee range of a target from at least Close range and make an attack against that target in the same action, you can reroll all damage dice that rolled a result lower than your Proficiency."
      }
    ]
  },
  {
    "id": "epic-aquatic-beast",
    "name": "Epic Aquatic Beast",
    "tier": 4,
    "examples": "Giant Squid, Whale, etc.",
    "trait": "Agility",
    "traitBonus": 3,
    "evasion": 3,
    "range": "Melee",
    "attackTrait": "Agility",
    "damage": "d10+10 phy",
    "advantages": [
      "locate",
      "protect",
      "scare",
      "track"
    ],
    "features": [
      {
        "name": "Ocean Master",
        "text": "You can breathe and move naturally underwater. When you succeed on an attack against a target within Melee range, you can temporarily Restrain them."
      },
      {
        "name": "Unyielding",
        "text": "When you would mark an Armor Slot, roll a d6. On a result of 5 or higher, reduce the severity by one threshold without marking an Armor Slot."
      }
    ]
  },
  {
    "id": "mythic-beast",
    "name": "Mythic Beast",
    "tier": 4,
    "examples": "Upgraded Tier 1 or Tier 2 Options",
    "upgrade": {
      "text": "Pick a Tier 1 or Tier 2 Beastform option and become a larger, more powerful version of that creature. You keep all traits and features of the original form and gain: +9 to damage rolls, +2 to the trait used by this form, +3 to Evasion, and your damage die increases by one size (d6 becomes d8, d8 becomes d10, etc.).",
      "damage": 9,
      "trait": 2,
      "evasion": 3,
      "dieSteps": 1,
      "maxTier": 2
    }
  },
  {
    "id": "mythic-hybrid",
    "name": "Mythic Hybrid",
    "tier": 4,
    "examples": "Chimera, Cockatrice, Manticore, etc.",
    "trait": "Strength",
    "traitBonus": 3,
    "evasion": 2,
    "range": "Melee",
    "attackTrait": "Strength",
    "damage": "d12+10 phy",
    "features": [
      {
        "name": "Hybrid Features",
        "text": "To transform into this creature, mark 2 additional Stress. Choose any three Beastform options from Tiers 1-3. Choose a total of five advantages and three features from those options."
      }
    ]
  }
];

export const beastformById = (id: string | undefined) => BEASTFORMS.find((form) => form.id === id);
const DIE_STEPS = [4, 6, 8, 10, 12, 20];
/** Steps a die up (d6 -> d8). Damage text such as "d8+2 phy" keeps its flat bonus and type. */
export function stepDamage(damage: string, steps: number, flat: number): string {
  const m = /^(\d*)d(\d+)\s*([+-]\s*\d+)?\s*(.*)$/i.exec(damage.trim());
  if (!m) return damage;
  const sides = DIE_STEPS[Math.min(DIE_STEPS.length - 1, Math.max(0, DIE_STEPS.indexOf(Number(m[2])) + steps))] ?? Number(m[2]);
  const bonus = (m[3] ? Number(m[3].replace(/\s/g, '')) : 0) + flat;
  return `${m[1] || ''}d${sides}${bonus ? (bonus > 0 ? '+' : '') + bonus : ''} ${m[4]}`.trim();
}

const plainText = (t: string) => t.replace(/\*\*/g, '');
const count = (w: string) => (/^\d+$/.test(w) ? Number(w) : 1);
/** Features that roll a die when used ("roll a d4 and add it to your Evasion"). */
const FEATURE_DICE: Record<string, number> = { 'Elusive Prey': 4, 'Pack Hunting': 8, Rampage: 10, Unyielding: 6, Companion: 8 };

/** What using a feature costs and does, read from its text, so the sheet can pay for it. */
export type BeastAction = { name: string; text: string; hope: number; stress: number; armor: number; dice?: number; prof: number };
export function featureAction(feature: { name: string; text: string }): BeastAction | null {
  const text = plainText(feature.text);
  const hope = /\bspend (a|an|one|\d+) hope\b/i.exec(text);
  const stress = /\bmark (a|an|one|\d+) stress\b/i.exec(text);
  const armor = /\bmark an armor slot to\b/i.test(text);
  const prof = /([+]\d+) bonus to your proficiency/i.exec(text);
  const dice = FEATURE_DICE[feature.name];
  if (!hope && !stress && !armor && !dice && !prof) return null;
  // "Fragile" and the like only say what drops you out; a cost has to be on something you choose to do
  // only the first cost is the price of using it; later ones ("you can spend a Hope to target another") are optional extras
  const first = Math.min(hope?.index ?? 1e9, stress?.index ?? 1e9);
  return {
    name: feature.name, text, hope: hope && hope.index === first ? count(hope[1]) : 0, stress: stress && stress.index === first ? count(stress[1]) : 0,
    armor: armor ? 1 : 0, dice, prof: prof ? Number(prof[1]) : 0,
  };
}
/** Net change to your damage thresholds from a form's features ("+2 bonus to your damage thresholds", "−2 penalty ..."). */
export function thresholdMod(features: { text: string }[]): number {
  return features.reduce((sum, f) => {
    const m = /([+\u2212-])\s?(\d+)\s*(?:bonus|penalty)[^.]*damage thresholds/i.exec(plainText(f.text));
    return m ? sum + (m[1] === '+' ? 1 : -1) * Number(m[2]) : sum;
  }, 0);
}
/** Extra Stress some forms ask for on top of the one for transforming ("mark an additional Stress", "mark 2 additional Stress"). */
export function extraStress(features: { text: string }[]): number {
  for (const f of features) { const m = /mark (an|a|\d+) additional stress/i.exec(plainText(f.text)); if (m) return count(m[1]); }
  return 0;
}

/** The numbers a form gives you, including the Legendary / Mythic upgrade applied to a base form. */
export function beastStats(form: Beastform | undefined, base: Beastform | undefined, hybrid?: { features: string[]; advantages: string[] }) {
  if (!form) return null;
  const up = form.upgrade;
  const src = up ? base : form;
  if (!src || src.trait === undefined) return null;
  const isHybrid = !up && (src.features ?? []).some((f) => f.name === 'Hybrid Features');
  // a hybrid has only the features you picked from the Tier 1-2 (or 1-3) forms
  const features: { name: string; text: string }[] = isHybrid ? (hybrid?.features ?? []).map((n) => hybridPool(src.tier).find((f) => f.name === n)).filter((f): f is { name: string; text: string; from: string } => !!f) : src.features ?? [];
  const traitBonus = (src.traitBonus ?? 0) + (up?.trait ?? 0);
  return {
    name: up && base ? `${form.name}: ${base.name}` : form.name,
    trait: src.trait, traitBonus,
    evasion: (src.evasion ?? 0) + (up?.evasion ?? 0),
    range: src.range ?? 'Melee', attackTrait: src.attackTrait ?? src.trait,
    damage: stepDamage(src.damage ?? 'd6 phy', up?.dieSteps ?? 0, up?.damage ?? 0),
    advantages: isHybrid ? (hybrid?.advantages ?? []) : src.advantages ?? [], features,
    thresholds: thresholdMod(features), extraStress: extraStress(src.features ?? []),
    actions: features.map(featureAction).filter((a): a is BeastAction => !!a), hybrid: isHybrid,
  };
}

/** What a hybrid form can pick from: the features and advantages of every form up to Tier 2 (Legendary Hybrid) or Tier 3 (Mythic Hybrid). */
export function hybridPool(hybridTier: number): { name: string; text: string; from: string }[] {
  const seen = new Set<string>();
  return BEASTFORMS.filter((f) => !f.upgrade && f.tier <= hybridTier - 1 && !(f.features ?? []).some((x) => x.name === 'Hybrid Features'))
    .flatMap((f) => (f.features ?? []).map((x) => ({ ...x, from: f.name }))).filter((x) => (seen.has(x.name) ? false : (seen.add(x.name), true)));
}
export function hybridAdvantages(hybridTier: number): string[] {
  return [...new Set(BEASTFORMS.filter((f) => !f.upgrade && f.tier <= hybridTier - 1).flatMap((f) => f.advantages ?? []))].sort();
}
/** How many features and advantages a hybrid form lets you pick. */
export const hybridLimits = (hybridTier: number) => (hybridTier >= 4 ? { features: 3, advantages: 5 } : { features: 2, advantages: 4 });
