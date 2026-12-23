import type {
  EncounterRarity,
  EquipmentSlot,
  ItemStats,
  LootItem,
  Rarity,
  VocationId,
} from '../types/game';

interface BaseTemplate {
  name: string;
  slot: EquipmentSlot;
  iconKey: string;
  baseAtk?: number;
  baseDef?: number;
  statBias?: keyof ItemStats;
}

const BASE_TEMPLATES: BaseTemplate[] = [
  // Weapons
  { name: 'Espada Curta', slot: 'weapon', iconKey: 'sword', baseAtk: 4, statBias: 'str' },
  { name: 'Espada Longa', slot: 'weapon', iconKey: 'sword', baseAtk: 6, statBias: 'str' },
  { name: 'Machado de Batalha', slot: 'weapon', iconKey: 'axe', baseAtk: 7, statBias: 'str' },
  { name: 'Lâmina Rúnica', slot: 'weapon', iconKey: 'sword', baseAtk: 6, statBias: 'int' },
  { name: 'Arco de Caça', slot: 'weapon', iconKey: 'bow', baseAtk: 5, statBias: 'dex' },
  { name: 'Besta Composta', slot: 'weapon', iconKey: 'bow', baseAtk: 7, statBias: 'dex' },
  { name: 'Cajado de Carvalho', slot: 'weapon', iconKey: 'staff', baseAtk: 5, statBias: 'int' },
  { name: 'Varinha Infernal', slot: 'weapon', iconKey: 'staff', baseAtk: 7, statBias: 'int' },
  // Offhand
  { name: 'Escudo de Madeira', slot: 'offhand', iconKey: 'shield', baseDef: 1, statBias: 'con' },
  { name: 'Escudo de Aço', slot: 'offhand', iconKey: 'shield', baseDef: 2, statBias: 'con' },
  { name: 'Escudo do Dragão', slot: 'offhand', iconKey: 'shield', baseDef: 3, statBias: 'str' },
  { name: 'Grimório Arcano', slot: 'offhand', iconKey: 'book', baseDef: 1, statBias: 'int' },
  { name: 'Aljava Élfica', slot: 'offhand', iconKey: 'quiver', baseDef: 1, statBias: 'dex' },
  // Helmet
  { name: 'Elmo de Couro', slot: 'helmet', iconKey: 'helmet', baseDef: 1, statBias: 'dex' },
  { name: 'Elmo de Ferro', slot: 'helmet', iconKey: 'helmet', baseDef: 2, statBias: 'con' },
  { name: 'Capuz Místico', slot: 'helmet', iconKey: 'hood', baseDef: 1, statBias: 'int' },
  { name: 'Coroa Real', slot: 'helmet', iconKey: 'helmet', baseDef: 2, statBias: 'wis' },
  // Armor
  { name: 'Túnica de Viajante', slot: 'armor', iconKey: 'armor', baseDef: 1, statBias: 'wis' },
  { name: 'Armadura de Couro', slot: 'armor', iconKey: 'armor', baseDef: 2, statBias: 'dex' },
  { name: 'Cota de Malha', slot: 'armor', iconKey: 'armor', baseDef: 3, statBias: 'con' },
  { name: 'Peitoral de Placas', slot: 'armor', iconKey: 'armor', baseDef: 4, statBias: 'str' },
  { name: 'Manto Estelar', slot: 'armor', iconKey: 'robe', baseDef: 2, statBias: 'int' },
  // Boots
  { name: 'Botas de Couro', slot: 'boots', iconKey: 'boots', baseDef: 1, statBias: 'dex' },
  { name: 'Botas de Aço', slot: 'boots', iconKey: 'boots', baseDef: 2, statBias: 'con' },
  { name: 'Botas da Velocidade', slot: 'boots', iconKey: 'boots', baseDef: 1, statBias: 'dex' },
  // Ring
  { name: 'Anel de Cobre', slot: 'ring', iconKey: 'ring', statBias: 'con' },
  { name: 'Anel de Rubi', slot: 'ring', iconKey: 'ring', statBias: 'str' },
  { name: 'Anel de Safira', slot: 'ring', iconKey: 'ring', statBias: 'int' },
  { name: 'Anel de Esmeralda', slot: 'ring', iconKey: 'ring', statBias: 'dex' },
];

// Monster-specific signature drops so hunting specific creatures & rare spawns truly matters!
interface SignatureDropTemplate {
  name: string;
  slot: EquipmentSlot;
  iconKey: string;
  minRarity: Rarity;
  element?: LootItem['element'];
  baseAtk?: number;
  baseDef?: number;
  bonusStats: ItemStats;
  flavor: string;
}

const MONSTER_SIGNATURES: Record<string, SignatureDropTemplate[]> = {
  giant_rat: [
    {
      name: 'Botas de Couro Roído',
      slot: 'boots',
      iconKey: 'boots',
      minRarity: 'common',
      baseDef: 1,
      bonusStats: { dex: 1 },
      flavor: 'Leves e silenciosas para escapar de emboscadas nos esgotos.',
    },
  ],
  slime: [
    {
      name: 'Anel de Gel Ácido',
      slot: 'ring',
      iconKey: 'ring',
      minRarity: 'uncommon',
      element: 'veneno',
      bonusStats: { con: 1, maxHp: 8 },
      flavor: 'Cristalizado a partir do núcleo viscoso de um Slime.',
    },
  ],
  goblin: [
    {
      name: 'Adaga Serrilhada de Goblin',
      slot: 'weapon',
      iconKey: 'sword',
      minRarity: 'uncommon',
      baseAtk: 6,
      bonusStats: { dex: 2, critChance: 6 },
      flavor: 'Arma suja, mas perigosamente rápida nas mãos certas.',
    },
  ],
  phantom_wolf: [
    {
      name: 'Manto do Lobo Fantasma',
      slot: 'armor',
      iconKey: 'armor',
      minRarity: 'rare',
      element: 'gelo',
      baseDef: 3,
      bonusStats: { dex: 3, critChance: 8, maxHp: 14 },
      flavor: 'Pele prateada que tremula como névoa sob a lua de Rook.',
    },
    {
      name: 'Presa Lunar Prateada',
      slot: 'weapon',
      iconKey: 'sword',
      minRarity: 'rare',
      element: 'gelo',
      baseAtk: 8,
      bonusStats: { dex: 2, lifeSteal: 8, critChance: 8 },
      flavor: 'Troféu raro obtido apenas do lendário Lobo Fantasma.',
    },
  ],
  alpha_wolf: [
    {
      name: 'Lâmina da Presa Alfa',
      slot: 'weapon',
      iconKey: 'sword',
      minRarity: 'rare',
      element: 'veneno',
      baseAtk: 8,
      bonusStats: { str: 2, dex: 2, lifeSteal: 7 },
      flavor: 'Forjada com a presa esmeralda do líder da matilha de Rook.',
    },
    {
      name: 'Anel do Uivo Verde',
      slot: 'ring',
      iconKey: 'ring',
      minRarity: 'rare',
      bonusStats: { str: 2, con: 2, maxHp: 14 },
      flavor: 'Vibra com o instinto selvagem do Bosque de Rook.',
    },
  ],
  astral_stalker: [
    {
      name: 'Grimório do Observatório',
      slot: 'offhand',
      iconKey: 'book',
      minRarity: 'rare',
      element: 'sagrado',
      baseDef: 2,
      bonusStats: { int: 3, wis: 2, maxMp: 18 },
      flavor: 'Tomo estelar carregado pela Sentinela Astral das Ruínas.',
    },
    {
      name: 'Capuz do Eclipse',
      slot: 'helmet',
      iconKey: 'hood',
      minRarity: 'epic',
      element: 'sombra',
      baseDef: 2,
      bonusStats: { int: 3, dex: 2, critChance: 10 },
      flavor: 'Enxerga runas ocultas até na escuridão absoluta.',
    },
  ],
  skeleton: [
    {
      name: 'Escudo de Ossos Antigos',
      slot: 'offhand',
      iconKey: 'shield',
      minRarity: 'uncommon',
      baseDef: 2,
      bonusStats: { con: 2, maxHp: 10 },
      flavor: 'Relíquia da antiga guarda caída na Cripta de Carlin.',
    },
  ],
  ghoul: [
    {
      name: 'Anel Sanguinário da Cripta',
      slot: 'ring',
      iconKey: 'ring',
      minRarity: 'uncommon',
      element: 'sombra',
      bonusStats: { lifeSteal: 8, str: 1 },
      flavor: 'Absorve essência vital de cada golpe certeiro.',
    },
  ],
  spectral_knight: [
    {
      name: 'Peitoral do Cavaleiro Espectral',
      slot: 'armor',
      iconKey: 'armor',
      minRarity: 'epic',
      element: 'sombra',
      baseDef: 4,
      bonusStats: { str: 3, con: 3, maxHp: 22 },
      flavor: 'Armadura fantasmagórica de um paladino que recusou o descanso.',
    },
  ],
  necromancer: [
    {
      name: 'Cajado Profano de Vaelor',
      slot: 'weapon',
      iconKey: 'staff',
      minRarity: 'epic',
      element: 'sombra',
      baseAtk: 10,
      bonusStats: { int: 4, wis: 2, lifeSteal: 10, maxMp: 20 },
      flavor: 'O cetro que partiu a Coroa de Solstício nas catacumbas.',
    },
    {
      name: 'Manto da Safira Quebrada',
      slot: 'armor',
      iconKey: 'robe',
      minRarity: 'epic',
      element: 'gelo',
      baseDef: 3,
      bonusStats: { int: 3, con: 2, maxMp: 24 },
      flavor: 'Tecido arcano impregnado de névoa funerária.',
    },
  ],
  swamp_troll: [
    {
      name: 'Clava Pesada do Brejo',
      slot: 'weapon',
      iconKey: 'axe',
      minRarity: 'uncommon',
      baseAtk: 8,
      bonusStats: { str: 3, con: 1 },
      flavor: 'Madeira petrificada pela lama tóxica de Venore.',
    },
  ],
  mire_hydra: [
    {
      name: 'Escudo de Escamas da Hidra',
      slot: 'offhand',
      iconKey: 'shield',
      minRarity: 'epic',
      element: 'veneno',
      baseDef: 4,
      bonusStats: { con: 4, wis: 2, maxHp: 28 },
      flavor: 'Drop raríssimo da temida Hidra do Lodo de Venore.',
    },
  ],
  giant_spider: [
    {
      name: 'Besta Peçonhenta de Arachna',
      slot: 'weapon',
      iconKey: 'bow',
      minRarity: 'epic',
      element: 'veneno',
      baseAtk: 11,
      bonusStats: { dex: 4, critChance: 10 },
      flavor: 'Dispara virotes banhados no veneno da Matriarca.',
    },
    {
      name: 'Botas de Seda Sombria',
      slot: 'boots',
      iconKey: 'boots',
      minRarity: 'rare',
      baseDef: 2,
      bonusStats: { dex: 3, critChance: 7 },
      flavor: 'Permitem caminhar sem ruído até sobre teias mortais.',
    },
  ],
  crystal_golem: [
    {
      name: 'Martelo Rúnico de Kazordoon',
      slot: 'weapon',
      iconKey: 'axe',
      minRarity: 'rare',
      element: 'sagrado',
      baseAtk: 10,
      bonusStats: { str: 3, con: 3, maxHp: 18 },
      flavor: 'Forjado nas profundezas cristalinas pelos antigos anões.',
    },
    {
      name: 'Elmo de Quartzo Anão',
      slot: 'helmet',
      iconKey: 'helmet',
      minRarity: 'rare',
      baseDef: 3,
      bonusStats: { con: 3, wis: 2 },
      flavor: 'Reflete golpes físicos e feitiços arcanos.',
    },
  ],
  amethyst_wyrm: [
    {
      name: 'Coroa de Ametista do Wyrm',
      slot: 'helmet',
      iconKey: 'helmet',
      minRarity: 'legendary',
      element: 'sombra',
      baseDef: 4,
      bonusStats: { int: 4, wis: 4, critChance: 10, maxMp: 28 },
      flavor: 'Relíquia raríssima arrancada do Wyrm de Ametista de Kazordoon.',
    },
  ],
  sanctuary_warden: [
    {
      name: 'Aegis do Espelho Real',
      slot: 'offhand',
      iconKey: 'shield',
      minRarity: 'epic',
      element: 'sagrado',
      baseDef: 4,
      bonusStats: { wis: 4, con: 3, maxHp: 24 },
      flavor: 'Escudo polido do Santuário Submerso que revela ilusões.',
    },
  ],
  dark_knight: [
    {
      name: 'Espada Abissal de Obsidiana',
      slot: 'weapon',
      iconKey: 'sword',
      minRarity: 'rare',
      element: 'sombra',
      baseAtk: 11,
      bonusStats: { str: 3, lifeSteal: 8 },
      flavor: 'Lâmina negra forjada nas galerias de Drakoria.',
    },
  ],
  fire_demon: [
    {
      name: 'Peitoral de Magma Vivo',
      slot: 'armor',
      iconKey: 'armor',
      minRarity: 'epic',
      element: 'fogo',
      baseDef: 5,
      bonusStats: { str: 3, con: 4, maxHp: 26 },
      flavor: 'Irradia calor vulcânico constante sem queimar quem o veste.',
    },
  ],
  red_dragon: [
    {
      name: 'Relíquia: Lâmina Incineradora de Drakon',
      slot: 'weapon',
      iconKey: 'sword',
      minRarity: 'legendary',
      element: 'fogo',
      baseAtk: 15,
      bonusStats: { str: 5, dex: 3, critChance: 12, lifeSteal: 10 },
      flavor: 'Templada no coração flamejante do Dragão Ancestral.',
    },
    {
      name: 'Relíquia: Escama Suprema do Solstício',
      slot: 'armor',
      iconKey: 'armor',
      minRarity: 'legendary',
      element: 'fogo',
      baseDef: 6,
      bonusStats: { con: 5, wis: 4, maxHp: 45, maxMp: 25 },
      flavor: 'A armadura mais lendária já forjada nas terras de Thaisgard.',
    },
  ],
};

interface Affix {
  label: string;
  element?: LootItem['element'];
  apply: (stats: ItemStats, tierScale: number) => void;
}

const PREFIXES: Affix[] = [
  { label: 'Afiado', apply: (s, t) => { s.atk = (s.atk ?? 0) + 1 + t; } },
  { label: 'Reforçado', apply: (s, t) => { s.def = (s.def ?? 0) + Math.max(1, Math.floor((t + 1) / 2)); s.maxHp = (s.maxHp ?? 0) + 6 * t; } },
  { label: 'Flamejante', element: 'fogo', apply: (s, t) => { s.atk = (s.atk ?? 0) + 2 + t; s.critChance = (s.critChance ?? 0) + 5; } },
  { label: 'Gélido', element: 'gelo', apply: (s, t) => { s.int = (s.int ?? 0) + t; s.maxMp = (s.maxMp ?? 0) + 8 * t; } },
  { label: 'Venenoso', element: 'veneno', apply: (s, t) => { s.dex = (s.dex ?? 0) + t; s.atk = (s.atk ?? 0) + t; } },
  { label: 'Sagrado', element: 'sagrado', apply: (s, t) => { s.wis = (s.wis ?? 0) + t; s.maxHp = (s.maxHp ?? 0) + 8 * t; } },
  { label: 'Vampírico', element: 'sombra', apply: (s, t) => { s.lifeSteal = (s.lifeSteal ?? 0) + 6 + t * 2; s.atk = (s.atk ?? 0) + t; } },
  { label: 'Dracônico', element: 'fogo', apply: (s, t) => { s.str = (s.str ?? 0) + t + 1; s.con = (s.con ?? 0) + t; } },
  { label: 'Élfico', apply: (s, t) => { s.dex = (s.dex ?? 0) + t + 1; s.critChance = (s.critChance ?? 0) + 5; } },
];

const SUFFIXES: Affix[] = [
  { label: 'do Titã', apply: (s, t) => { s.str = (s.str ?? 0) + t + 1; s.maxHp = (s.maxHp ?? 0) + 10 * t; } },
  { label: 'da Águia', apply: (s, t) => { s.dex = (s.dex ?? 0) + t + 1; s.critChance = (s.critChance ?? 0) + 5; } },
  { label: 'do Arcanista', apply: (s, t) => { s.int = (s.int ?? 0) + t + 1; s.maxMp = (s.maxMp ?? 0) + 10 * t; } },
  { label: 'da Muralha', apply: (s, t) => { s.con = (s.con ?? 0) + t + 1; s.def = (s.def ?? 0) + 1; } },
  { label: 'do Oráculo', apply: (s, t) => { s.wis = (s.wis ?? 0) + t + 1; s.maxMp = (s.maxMp ?? 0) + 6 * t; } },
  { label: 'da Carnificina', apply: (s, t) => { s.atk = (s.atk ?? 0) + 2 + t; s.lifeSteal = (s.lifeSteal ?? 0) + 5; } },
  { label: 'dos Antigos', apply: (s, t) => { s.str = (s.str ?? 0) + t; s.dex = (s.dex ?? 0) + t; s.int = (s.int ?? 0) + t; } },
];

export const RARITY_META: Record<
  Rarity,
  { label: string; colorClass: string; borderClass: string; bgClass: string; mult: number }
> = {
  common: {
    label: 'Comum',
    colorClass: 'text-slate-300',
    borderClass: 'border-slate-600/70',
    bgClass: 'bg-slate-800/50',
    mult: 1.0,
  },
  uncommon: {
    label: 'Incomum',
    colorClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/50',
    bgClass: 'bg-emerald-950/35',
    mult: 1.35,
  },
  rare: {
    label: 'Raro',
    colorClass: 'text-sky-400',
    borderClass: 'border-sky-500/55',
    bgClass: 'bg-sky-950/35',
    mult: 1.85,
  },
  epic: {
    label: 'Épico',
    colorClass: 'text-violet-400',
    borderClass: 'border-violet-500/60',
    bgClass: 'bg-violet-950/35',
    mult: 2.5,
  },
  legendary: {
    label: 'Lendário',
    colorClass: 'text-amber-400',
    borderClass: 'border-amber-400/70',
    bgClass: 'bg-amber-950/40',
    mult: 3.4,
  },
};

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: 'Arma',
  offhand: 'Escudo / Foco',
  helmet: 'Capacete',
  armor: 'Armadura',
  boots: 'Botas',
  ring: 'Anel',
};

let lootCounter = 1;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function rollRarity(
  dangerTier: number,
  lootQualityBonus: number,
  guaranteedMin?: Rarity,
  encounterRarity: EncounterRarity = 'common'
): Rarity {
  const order: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const rarityBoost = encounterRarity === 'rare' ? 32 : encounterRarity === 'uncommon' ? 14 : 0;
  // Rarity is genuinely rewarding and harder to hit high tiers from common monsters
  const roll = Math.random() * 100 + dangerTier * 7 + lootQualityBonus + rarityBoost;

  let result: Rarity = 'common';
  if (roll >= 134) result = 'legendary';
  else if (roll >= 108) result = 'epic';
  else if (roll >= 80) result = 'rare';
  else if (roll >= 48) result = 'uncommon';
  else result = 'common';

  if (guaranteedMin && order.indexOf(result) < order.indexOf(guaranteedMin)) {
    return guaranteedMin;
  }
  return result;
}

export function generateProceduralLoot(options: {
  level: number;
  dangerTier: number;
  lootQualityBonus?: number;
  guaranteedMinRarity?: Rarity;
  forcedSlot?: EquipmentSlot;
  enemyId?: string;
  enemyName?: string;
  encounterRarity?: EncounterRarity;
}): LootItem {
  const {
    level,
    dangerTier,
    lootQualityBonus = 0,
    guaranteedMinRarity,
    forcedSlot,
    enemyId,
    enemyName,
    encounterRarity = 'common',
  } = options;

  // Check if this monster drops one of its unique signature items!
  const sigPool = enemyId ? MONSTER_SIGNATURES[enemyId] : undefined;
  const sigChance =
    encounterRarity === 'rare' ? 0.78 : guaranteedMinRarity === 'epic' || guaranteedMinRarity === 'legendary' ? 0.72 : 0.42;

  if (sigPool && sigPool.length > 0 && !forcedSlot && Math.random() < sigChance) {
    const sig = pick(sigPool);
    const rarity = rollRarity(dangerTier, lootQualityBonus + 10, sig.minRarity, encounterRarity);
    const tierScale = Math.max(1, Math.floor((level + dangerTier) / 2));
    const stats: ItemStats = { ...sig.bonusStats };

    if (sig.baseAtk) {
      stats.atk = Math.max(
        sig.baseAtk,
        Math.round((sig.baseAtk + level * 1.1) * (0.88 + RARITY_META[rarity].mult * 0.22))
      );
    }
    if (sig.baseDef) {
      stats.def = sig.baseDef + Math.floor(dangerTier / 2);
    }
    if (rarity === 'epic' || rarity === 'legendary') {
      const suf = pick(SUFFIXES);
      suf.apply(stats, tierScale);
    }

    const statScore =
      (stats.atk ?? 0) * 5 +
      (stats.def ?? 0) * 14 +
      ((stats.str ?? 0) + (stats.dex ?? 0) + (stats.int ?? 0) + (stats.con ?? 0) + (stats.wis ?? 0)) * 9 +
      (stats.maxHp ?? 0) * 0.8 +
      (stats.maxMp ?? 0) * 0.8 +
      (stats.critChance ?? 0) * 3 +
      (stats.lifeSteal ?? 0) * 4;

    const value = Math.max(24, Math.round(statScore * RARITY_META[rarity].mult * 0.78));

    return {
      id: `sig_${Date.now()}_${lootCounter++}_${Math.floor(Math.random() * 9999)}`,
      name: sig.name,
      slot: sig.slot,
      rarity,
      level,
      iconKey: sig.iconKey,
      element: sig.element,
      stats,
      value,
      description: sig.flavor,
      sourceMonster: enemyName,
    };
  }

  const rarity = rollRarity(dangerTier, lootQualityBonus, guaranteedMinRarity, encounterRarity);
  const candidates = forcedSlot
    ? BASE_TEMPLATES.filter((b) => b.slot === forcedSlot)
    : BASE_TEMPLATES;
  const base = pick(candidates);

  const tierScale = Math.max(1, Math.floor((level + dangerTier) / 2));
  const stats: ItemStats = {};

  if (base.baseAtk) {
    stats.atk = Math.max(1, Math.round((base.baseAtk + level * 1.15) * (0.85 + RARITY_META[rarity].mult * 0.25)));
  }
  if (base.baseDef) {
    const defBonus = rarity === 'legendary' ? 2 : rarity === 'epic' || rarity === 'rare' ? 1 : 0;
    stats.def = base.baseDef + Math.floor(dangerTier / 2) + defBonus;
  }
  if (base.slot === 'ring' && base.statBias) {
    stats[base.statBias] = (stats[base.statBias] ?? 0) + tierScale;
  }

  let name = base.name;
  let element: LootItem['element'] | undefined;

  if (rarity === 'uncommon') {
    const pre = pick(PREFIXES);
    name = `${base.name} ${pre.label}`;
    pre.apply(stats, tierScale);
    element = pre.element;
  } else if (rarity === 'rare') {
    const pre = pick(PREFIXES);
    const suf = pick(SUFFIXES);
    name = `${base.name} ${pre.label} ${suf.label}`;
    pre.apply(stats, tierScale);
    suf.apply(stats, tierScale);
    element = pre.element;
  } else if (rarity === 'epic') {
    const pre = pick(PREFIXES);
    const suf = pick(SUFFIXES);
    name = `${base.name} ${pre.label} ${suf.label}`;
    pre.apply(stats, tierScale + 1);
    suf.apply(stats, tierScale + 1);
    element = pre.element;
    stats.critChance = (stats.critChance ?? 0) + 5;
  } else if (rarity === 'legendary') {
    const pre = pick(PREFIXES);
    const suf = pick(SUFFIXES);
    name = `Relíquia: ${base.name} ${pre.label} ${suf.label}`;
    pre.apply(stats, tierScale + 2);
    suf.apply(stats, tierScale + 2);
    element = pre.element ?? 'sagrado';
    stats.maxHp = (stats.maxHp ?? 0) + 15 + level * 3;
    stats.critChance = (stats.critChance ?? 0) + 5;
  }

  const statScore =
    (stats.atk ?? 0) * 5 +
    (stats.def ?? 0) * 14 +
    ((stats.str ?? 0) + (stats.dex ?? 0) + (stats.int ?? 0) + (stats.con ?? 0) + (stats.wis ?? 0)) * 9 +
    (stats.maxHp ?? 0) * 0.8 +
    (stats.maxMp ?? 0) * 0.8 +
    (stats.critChance ?? 0) * 3 +
    (stats.lifeSteal ?? 0) * 4;

  const value = Math.max(12, Math.round(statScore * RARITY_META[rarity].mult * 0.7));

  const elementNote = element ? ` Imbuído com poder de ${element}.` : '';
  const description = `${SLOT_LABELS[base.slot]} ${RARITY_META[rarity].label.toLowerCase()} de nível ${level}.${elementNote}`;

  return {
    id: `loot_${Date.now()}_${lootCounter++}_${Math.floor(Math.random() * 9999)}`,
    name,
    slot: base.slot,
    rarity,
    level,
    iconKey: base.iconKey,
    element,
    stats,
    value,
    description,
    sourceMonster: enemyName,
  };
}

export function createStarterEquipment(vocation: VocationId): Record<EquipmentSlot, LootItem | null> {
  if (vocation === 'knight') {
    return {
      weapon: {
        id: 'starter_sword',
        name: 'Espada do Recruta',
        slot: 'weapon',
        rarity: 'common',
        level: 1,
        iconKey: 'sword',
        stats: { atk: 5, str: 1 },
        value: 15,
        description: 'Lâmina de ferro equilibrada forjada na Vila de Thaisgard.',
      },
      offhand: {
        id: 'starter_shield',
        name: 'Escudo de Carvalho',
        slot: 'offhand',
        rarity: 'common',
        level: 1,
        iconKey: 'shield',
        stats: { def: 2, maxHp: 6 },
        value: 14,
        description: 'Escudo resistente que desvia golpes leves.',
      },
      helmet: null,
      armor: {
        id: 'starter_armor_k',
        name: 'Gibão Reforçado',
        slot: 'armor',
        rarity: 'common',
        level: 1,
        iconKey: 'armor',
        stats: { def: 1, con: 1 },
        value: 14,
        description: 'Armadura simples usada por guardas da fronteira.',
      },
      boots: null,
      ring: null,
    };
  }

  if (vocation === 'paladin') {
    return {
      weapon: {
        id: 'starter_bow',
        name: 'Arco de Caçador',
        slot: 'weapon',
        rarity: 'common',
        level: 1,
        iconKey: 'bow',
        stats: { atk: 5, dex: 1, critChance: 5 },
        value: 16,
        description: 'Arco ágil entalhado em madeira flexível.',
      },
      offhand: {
        id: 'starter_quiver',
        name: 'Aljava de Couro',
        slot: 'offhand',
        rarity: 'common',
        level: 1,
        iconKey: 'quiver',
        stats: { def: 1, dex: 1 },
        value: 12,
        description: 'Facilita disparos rápidos em combate.',
      },
      helmet: null,
      armor: {
        id: 'starter_armor_p',
        name: 'Capa de Patrulheiro',
        slot: 'armor',
        rarity: 'common',
        level: 1,
        iconKey: 'armor',
        stats: { def: 1, wis: 1 },
        value: 14,
        description: 'Leve e silenciosa para explorar florestas.',
      },
      boots: null,
      ring: null,
    };
  }

  return {
    weapon: {
      id: 'starter_staff',
      name: 'Cajado do Aprendiz',
      slot: 'weapon',
      rarity: 'common',
      level: 1,
      iconKey: 'staff',
      element: 'fogo',
      stats: { atk: 4, int: 2, maxMp: 8 },
      value: 16,
      description: 'Canaliza fagulhas arcanas com facilidade.',
    },
    offhand: {
      id: 'starter_book',
      name: 'Grimório de Bolso',
      slot: 'offhand',
      rarity: 'common',
      level: 1,
      iconKey: 'book',
      stats: { int: 1, maxMp: 6 },
      value: 14,
      description: 'Anotações básicas de runas elementais.',
    },
    helmet: null,
    armor: {
      id: 'starter_robe',
      name: 'Manto de Linho',
      slot: 'armor',
      rarity: 'common',
      level: 1,
      iconKey: 'robe',
      stats: { def: 1, wis: 1 },
      value: 12,
      description: 'Tecido leve usado por estudantes da torre.',
    },
    boots: null,
    ring: null,
  };
}

export function formatItemStats(stats: ItemStats): string[] {
  const parts: string[] = [];
  if (stats.atk) parts.push(`+${stats.atk} ATK`);
  if (stats.def) parts.push(`+${stats.def} CA`);
  if (stats.str) parts.push(`+${stats.str} FOR`);
  if (stats.dex) parts.push(`+${stats.dex} DES`);
  if (stats.int) parts.push(`+${stats.int} INT`);
  if (stats.con) parts.push(`+${stats.con} CON`);
  if (stats.wis) parts.push(`+${stats.wis} SAB`);
  if (stats.maxHp) parts.push(`+${stats.maxHp} HP`);
  if (stats.maxMp) parts.push(`+${stats.maxMp} MP`);
  if (stats.critChance) parts.push(`+${stats.critChance}% Crít`);
  if (stats.lifeSteal) parts.push(`+${stats.lifeSteal}% Roubo Vida`);
  return parts;
}
