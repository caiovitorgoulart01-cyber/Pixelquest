import type {
  EnemyTemplate,
  LootItem,
  MaterialId,
  PlayerState,
  VocationId,
  WeaponElement,
} from '../types/game';

export interface MaterialMeta {
  id: MaterialId;
  name: string;
  shortName: string;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  color: string;
  sourceHint: string;
}

export const MATERIAL_ORDER: MaterialId[] = [
  'ferro_bruto',
  'presa_selvagem',
  'essencia_sombria',
  'glandula_veneno',
  'cristal_kazordoon',
  'escama_draconica',
];

export const MATERIALS: Record<MaterialId, MaterialMeta> = {
  ferro_bruto: {
    id: 'ferro_bruto',
    name: 'Minério de Ferro',
    shortName: 'Ferro',
    rarity: 'common',
    color: '#cbd5e1',
    sourceHint: 'Monstros do Bosque, Ruínas e baús',
  },
  presa_selvagem: {
    id: 'presa_selvagem',
    name: 'Presa Selvagem',
    shortName: 'Presa',
    rarity: 'uncommon',
    color: '#4ade80',
    sourceHint: 'Lobos, Goblins e Guardião do Bosque',
  },
  essencia_sombria: {
    id: 'essencia_sombria',
    name: 'Essência Sombria',
    shortName: 'Essência',
    rarity: 'rare',
    color: '#a78bfa',
    sourceHint: 'Esqueletos, Carniçais e Cripta de Carlin',
  },
  glandula_veneno: {
    id: 'glandula_veneno',
    name: 'Glândula Peçonhenta',
    shortName: 'Peçonha',
    rarity: 'rare',
    color: '#2dd4bf',
    sourceHint: 'Slimes, Trolls e Hidra do Pântano',
  },
  cristal_kazordoon: {
    id: 'cristal_kazordoon',
    name: 'Cristal de Kazordoon',
    shortName: 'Cristal',
    rarity: 'epic',
    color: '#38bdf8',
    sourceHint: 'Golems, Sentinelas, Minas e Santuário',
  },
  escama_draconica: {
    id: 'escama_draconica',
    name: 'Escama Dracônica',
    shortName: 'Escama',
    rarity: 'legendary',
    color: '#fb923c',
    sourceHint: 'Cavaleiros Negros, Demônios e Drakoria',
  },
};

export interface ElementMeta {
  id: WeaponElement;
  label: string;
  color: string;
  perk: string;
}

export const ELEMENT_META: Record<WeaponElement, ElementMeta> = {
  fogo: {
    id: 'fogo',
    label: 'Fogo',
    color: '#f97316',
    perk: '+40% em Feras/Aranhas · 35% chance de Queimadura',
  },
  gelo: {
    id: 'gelo',
    label: 'Gelo',
    color: '#38bdf8',
    perk: '+40% em Dragões/Demônios · Resfria ataques inimigos',
  },
  sagrado: {
    id: 'sagrado',
    label: 'Sagrado',
    color: '#facc15',
    perk: '+40% em Mortos-Vivos · Cura 10% do dano causado',
  },
  veneno: {
    id: 'veneno',
    label: 'Veneno',
    color: '#22c55e',
    perk: '+40% em Alvos vulneráveis · Aplica Veneno contínuo',
  },
  arcano: {
    id: 'arcano',
    label: 'Arcano',
    color: '#a855f7',
    perk: 'Ignora +2 CA inimiga · Recupera +3 MP por acerto',
  },
  sombra: {
    id: 'sombra',
    label: 'Sombra',
    color: '#f43f5e',
    perk: 'Build Sanguinária · +12% Roubo de Vida e +6% Crítico',
  },
};

export interface ForgeRecipe {
  id: string;
  tier: 1 | 2 | 3 | 4;
  name: string;
  buildTag: string;
  recommendedFor: VocationId | 'all';
  goldCost: number;
  materials: Partial<Record<MaterialId, number>>;
  item: Omit<LootItem, 'id'>;
}

export const FORGE_RECIPES: ForgeRecipe[] = [
  {
    id: 'recipe_incendiaria_rook',
    tier: 1,
    name: 'Lâmina Incendiária de Rook',
    buildTag: 'Caçador de Feras (Fogo)',
    recommendedFor: 'knight',
    goldCost: 95,
    materials: { ferro_bruto: 3, presa_selvagem: 2 },
    item: {
      name: 'Lâmina Incendiária de Rook',
      slot: 'weapon',
      rarity: 'rare',
      level: 3,
      iconKey: 'sword',
      element: 'fogo',
      upgradeLevel: 0,
      buildTag: 'Caçador de Feras',
      stats: { atk: 9, str: 2, critChance: 6 },
      value: 110,
      description: 'Forjada para rasgar lobos alfa e aranhas gigantes com chamas vivas.',
    },
  },
  {
    id: 'recipe_arco_chama_selvagem',
    tier: 1,
    name: 'Arco de Presa Flamejante',
    buildTag: 'Crítico Flamejante (Fogo)',
    recommendedFor: 'paladin',
    goldCost: 95,
    materials: { ferro_bruto: 2, presa_selvagem: 3 },
    item: {
      name: 'Arco de Presa Flamejante',
      slot: 'weapon',
      rarity: 'rare',
      level: 3,
      iconKey: 'bow',
      element: 'fogo',
      upgradeLevel: 0,
      buildTag: 'Crítico Flamejante',
      stats: { atk: 8, dex: 3, critChance: 10 },
      value: 115,
      description: 'Dispara flechas incandescentes perfeitas contra feras e teias do pântano.',
    },
  },
  {
    id: 'recipe_cajado_prata_sagrada',
    tier: 2,
    name: 'Cetro da Aurora Consagrada',
    buildTag: 'Purificador (Sagrado)',
    recommendedFor: 'sorcerer',
    goldCost: 160,
    materials: { ferro_bruto: 2, essencia_sombria: 3 },
    item: {
      name: 'Cetro da Aurora Consagrada',
      slot: 'weapon',
      rarity: 'rare',
      level: 5,
      iconKey: 'staff',
      element: 'sagrado',
      upgradeLevel: 0,
      buildTag: 'Purificador Sagrado',
      stats: { atk: 11, int: 3, wis: 2, maxMp: 16 },
      value: 180,
      description: 'Canaliza luz pura que derrete esqueletos, espectros e o Necromante Vaelor.',
    },
  },
  {
    id: 'recipe_espada_prata_carlin',
    tier: 2,
    name: 'Montante de Prata de Carlin',
    buildTag: 'Exorcista (Sagrado)',
    recommendedFor: 'all',
    goldCost: 175,
    materials: { ferro_bruto: 3, essencia_sombria: 3 },
    item: {
      name: 'Montante de Prata de Carlin',
      slot: 'weapon',
      rarity: 'rare',
      level: 5,
      iconKey: 'sword',
      element: 'sagrado',
      upgradeLevel: 0,
      buildTag: 'Exorcista',
      stats: { atk: 12, str: 2, wis: 2, lifeSteal: 8 },
      value: 195,
      description: 'Aço banhado em prata benta — essencial para quebrar a barreira da Cripta.',
    },
  },
  {
    id: 'recipe_adaga_peconha_venore',
    tier: 2,
    name: 'Presa Peçonhenta de Venore',
    buildTag: 'Veneno & Crítico',
    recommendedFor: 'paladin',
    goldCost: 195,
    materials: { presa_selvagem: 2, glandula_veneno: 3 },
    item: {
      name: 'Presa Peçonhenta de Venore',
      slot: 'weapon',
      rarity: 'epic',
      level: 6,
      iconKey: 'bow',
      element: 'veneno',
      upgradeLevel: 0,
      buildTag: 'Build Venenosa',
      stats: { atk: 13, dex: 4, critChance: 14 },
      value: 230,
      description: 'Envenena a cada disparo e acumula dano contínuo contra chefes resistentes.',
    },
  },
  {
    id: 'recipe_lanca_sanguinaria',
    tier: 3,
    name: 'Lâmina Sanguinária do Eclipse',
    buildTag: 'Vampírica (Sombra)',
    recommendedFor: 'all',
    goldCost: 260,
    materials: { essencia_sombria: 3, glandula_veneno: 2, cristal_kazordoon: 2 },
    item: {
      name: 'Lâmina Sanguinária do Eclipse',
      slot: 'weapon',
      rarity: 'epic',
      level: 7,
      iconKey: 'axe',
      element: 'sombra',
      upgradeLevel: 0,
      buildTag: 'Build Sanguinária',
      stats: { atk: 15, str: 3, con: 2, lifeSteal: 16, critChance: 8 },
      value: 310,
      description: 'Drena a vitalidade de chefes a cada golpe para sustentar lutas longas.',
    },
  },
  {
    id: 'recipe_foco_arcano_kazordoon',
    tier: 3,
    name: 'Cajado Cristalino de Kazordoon',
    buildTag: 'Perfurador Arcano',
    recommendedFor: 'sorcerer',
    goldCost: 270,
    materials: { essencia_sombria: 2, cristal_kazordoon: 4 },
    item: {
      name: 'Cajado Cristalino de Kazordoon',
      slot: 'weapon',
      rarity: 'epic',
      level: 8,
      iconKey: 'staff',
      element: 'arcano',
      upgradeLevel: 0,
      buildTag: 'Build Arcana',
      stats: { atk: 16, int: 5, maxMp: 28, critChance: 10 },
      value: 340,
      description: 'Perfura armaduras pesadas de golems e sentinelas enquanto regenera mana.',
    },
  },
  {
    id: 'recipe_gume_glacial_drakoria',
    tier: 4,
    name: 'Gume Glacial Mata-Dragões',
    buildTag: 'Anti-Dragão (Gelo)',
    recommendedFor: 'all',
    goldCost: 390,
    materials: { cristal_kazordoon: 4, escama_draconica: 3 },
    item: {
      name: 'Gume Glacial Mata-Dragões',
      slot: 'weapon',
      rarity: 'legendary',
      level: 10,
      iconKey: 'sword',
      element: 'gelo',
      upgradeLevel: 0,
      buildTag: 'Matador de Dragões',
      stats: { atk: 21, str: 4, dex: 3, critChance: 14, maxHp: 24 },
      value: 520,
      description: 'Forjada no gelo cristalino de Kazordoon para atravessar as escamas de Drakon!',
    },
  },
  {
    id: 'recipe_armadura_escamas_solsticio',
    tier: 3,
    name: 'Couraça Temperada de Escamas',
    buildTag: 'Muralha Dracônica',
    recommendedFor: 'all',
    goldCost: 310,
    materials: { ferro_bruto: 4, cristal_kazordoon: 2, escama_draconica: 2 },
    item: {
      name: 'Couraça Temperada de Escamas',
      slot: 'armor',
      rarity: 'epic',
      level: 8,
      iconKey: 'armor',
      element: 'gelo',
      upgradeLevel: 0,
      buildTag: 'Tanque Elemental',
      stats: { def: 6, con: 4, maxHp: 40 },
      value: 380,
      description: 'Placas reforçadas com cristal frio para resistir ao Sopro Dracônico.',
    },
  },
  {
    id: 'recipe_anel_solsticio_letal',
    tier: 4,
    name: 'Anel do Solstício Letal',
    buildTag: 'Build Crítico Extremo',
    recommendedFor: 'all',
    goldCost: 340,
    materials: { essencia_sombria: 2, cristal_kazordoon: 3, escama_draconica: 2 },
    item: {
      name: 'Anel do Solstício Letal',
      slot: 'ring',
      rarity: 'legendary',
      level: 9,
      iconKey: 'ring',
      element: 'sagrado',
      upgradeLevel: 0,
      buildTag: 'Crítico Supremo',
      stats: { atk: 4, critChance: 16, lifeSteal: 10, maxHp: 18, maxMp: 16 },
      value: 440,
      description: 'Eleva drasticamente a taxa de crítico e sustentação contra os chefes finais.',
    },
  },
];

export interface RuneInfusion {
  element: WeaponElement;
  name: string;
  goldCost: number;
  materials: Partial<Record<MaterialId, number>>;
  bonusStats: Partial<{ critChance: number; lifeSteal: number; atk: number }>;
  summary: string;
}

export const RUNE_INFUSIONS: RuneInfusion[] = [
  {
    element: 'fogo',
    name: 'Runa da Chama Viva',
    goldCost: 75,
    materials: { ferro_bruto: 2, presa_selvagem: 2 },
    bonusStats: { atk: 2 },
    summary: '+40% vs Feras/Aranhas + chance de Queimadura',
  },
  {
    element: 'sagrado',
    name: 'Runa da Prata Benta',
    goldCost: 110,
    materials: { essencia_sombria: 2, ferro_bruto: 2 },
    bonusStats: { atk: 2 },
    summary: '+40% vs Mortos-Vivos/Vaelor + cura 10% do dano',
  },
  {
    element: 'veneno',
    name: 'Runa da Peçonha',
    goldCost: 115,
    materials: { glandula_veneno: 2, presa_selvagem: 1 },
    bonusStats: { critChance: 4 },
    summary: 'Aplica Veneno contínuo em chefes com muita vida',
  },
  {
    element: 'arcano',
    name: 'Runa do Cristal Arcano',
    goldCost: 145,
    materials: { cristal_kazordoon: 2, essencia_sombria: 1 },
    bonusStats: { atk: 2 },
    summary: 'Ignora +2 CA inimiga + regenera +3 MP ao acertar',
  },
  {
    element: 'sombra',
    name: 'Runa Sanguinária',
    goldCost: 155,
    materials: { essencia_sombria: 2, glandula_veneno: 2 },
    bonusStats: { lifeSteal: 8, critChance: 4 },
    summary: 'Build Vampírica: rouba vida a cada golpe',
  },
  {
    element: 'gelo',
    name: 'Runa Glacial Dracônica',
    goldCost: 190,
    materials: { cristal_kazordoon: 2, escama_draconica: 2 },
    bonusStats: { atk: 3, critChance: 4 },
    summary: '+40% vs Dragões/Demônios — chave contra Drakon!',
  },
];

export interface AlchemyRecipe {
  id: string;
  name: string;
  consumableKey: 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote';
  quantity: number;
  goldCost: number;
  materials: Partial<Record<MaterialId, number>>;
  description: string;
}

export const ALCHEMY_RECIPES: AlchemyRecipe[] = [
  {
    id: 'alch_hp',
    name: '2× Poção de Vida Concentrada',
    consumableKey: 'healthPotion',
    quantity: 2,
    goldCost: 20,
    materials: { presa_selvagem: 2 },
    description: 'Extrai vitalidade selvagem para preparar 2 Poções de Vida.',
  },
  {
    id: 'alch_mp',
    name: '2× Elixir de Mana Cristalino',
    consumableKey: 'manaPotion',
    quantity: 2,
    goldCost: 25,
    materials: { essencia_sombria: 1, ferro_bruto: 1 },
    description: 'Destila essência arcana em 2 Poções de Mana.',
  },
  {
    id: 'alch_antidote',
    name: '3× Antídoto do Brejo',
    consumableKey: 'antidote',
    quantity: 3,
    goldCost: 15,
    materials: { glandula_veneno: 1 },
    description: 'Neutraliza peçonha de Venore e cura sangramento/veneno.',
  },
  {
    id: 'alch_sd',
    name: '2× Runa Morte Súbita (SD)',
    consumableKey: 'suddenDeathRune',
    quantity: 2,
    goldCost: 55,
    materials: { essencia_sombria: 2, cristal_kazordoon: 1 },
    description: 'Forja 2 Runas SD de dano explosivo garantido contra chefes!',
  },
];

export interface HuntContract {
  id: string;
  title: string;
  zoneLabel: string;
  description: string;
  targetEnemyIds: string[];
  targetKills: number;
  rewardGold: number;
  rewardXp: number;
  rewardMaterials: Partial<Record<MaterialId, number>>;
}

export const HUNT_CONTRACTS: HuntContract[] = [
  {
    id: 'contract_rook_pack',
    title: 'Limpeza das Clareiras',
    zoneLabel: 'Bosque de Rook',
    description: 'Abata 4 criaturas no Bosque (Ratos, Slimes, Goblins ou Lobos) para coletar materiais de forja.',
    targetEnemyIds: ['giant_rat', 'slime', 'goblin', 'phantom_wolf', 'alpha_wolf'],
    targetKills: 4,
    rewardGold: 80,
    rewardXp: 90,
    rewardMaterials: { ferro_bruto: 3, presa_selvagem: 3 },
  },
  {
    id: 'contract_cripta_undead',
    title: 'Expurgo das Catacumbas',
    zoneLabel: 'Cripta de Carlin',
    description: 'Derrote 4 mortos-vivos (Esqueletos, Carniçais ou Cavaleiros Espectrais) para forjar armas sagradas.',
    targetEnemyIds: ['skeleton', 'ghoul', 'spectral_knight', 'necromancer'],
    targetKills: 4,
    rewardGold: 135,
    rewardXp: 150,
    rewardMaterials: { ferro_bruto: 2, essencia_sombria: 4 },
  },
  {
    id: 'contract_pantano_venom',
    title: 'Caça às Feras do Brejo',
    zoneLabel: 'Pântano de Venore',
    description: 'Abata 3 criaturas peçonhentas (Trolls do Pântano, Hidras do Lodo ou Arachna).',
    targetEnemyIds: ['swamp_troll', 'mire_hydra', 'giant_spider'],
    targetKills: 3,
    rewardGold: 185,
    rewardXp: 210,
    rewardMaterials: { glandula_veneno: 4, presa_selvagem: 2 },
  },
  {
    id: 'contract_minas_crystal',
    title: 'Veios de Kazordoon',
    zoneLabel: 'Minas & Ruínas',
    description: 'Derrote 3 guardiões cristalinos/astrais (Golems de Cristal, Sentinelas Astrais ou Wyrms).',
    targetEnemyIds: ['crystal_golem', 'astral_stalker', 'amethyst_wyrm'],
    targetKills: 3,
    rewardGold: 240,
    rewardXp: 280,
    rewardMaterials: { cristal_kazordoon: 4, ferro_bruto: 3 },
  },
  {
    id: 'contract_drakoria_vanguard',
    title: 'Vanguarda de Obsidiana',
    zoneLabel: 'Fortaleza de Drakoria',
    description: 'Derrote 3 defensores de Drakoria (Cavaleiros Negros ou Demônios Ígneos) para forjar a arma Mata-Dragões.',
    targetEnemyIds: ['dark_knight', 'fire_demon'],
    targetKills: 3,
    rewardGold: 340,
    rewardXp: 380,
    rewardMaterials: { escama_draconica: 4, cristal_kazordoon: 2 },
  },
];

export const MAX_UPGRADE_LEVEL = 5;

export interface UpgradePlan {
  nextLevel: number;
  goldCost: number;
  materials: Partial<Record<MaterialId, number>>;
  atkGain: number;
  defGain: number;
  critGain: number;
  hpGain: number;
}

export function getUpgradePlan(item: LootItem): UpgradePlan | null {
  const cur = item.upgradeLevel ?? 0;
  if (cur >= MAX_UPGRADE_LEVEL) return null;
  const nextLevel = cur + 1;
  const isWeapon = item.slot === 'weapon';

  const materials: Partial<Record<MaterialId, number>> = {};
  if (nextLevel === 1) {
    materials.ferro_bruto = 2;
  } else if (nextLevel === 2) {
    materials.ferro_bruto = 2;
    materials.presa_selvagem = 2;
  } else if (nextLevel === 3) {
    materials.essencia_sombria = 2;
    materials.glandula_veneno = 1;
  } else if (nextLevel === 4) {
    materials.cristal_kazordoon = 3;
    materials.essencia_sombria = 2;
  } else {
    materials.cristal_kazordoon = 3;
    materials.escama_draconica = 3;
  }

  return {
    nextLevel,
    goldCost: 55 * nextLevel + (nextLevel >= 4 ? 75 : 0),
    materials,
    atkGain: isWeapon ? 2 + (nextLevel >= 4 ? 1 : 0) : 0,
    defGain: !isWeapon && item.slot !== 'ring' ? 1 : 0,
    critGain: isWeapon && (nextLevel === 3 || nextLevel === 5) ? 4 : item.slot === 'ring' ? 3 : 0,
    hpGain: !isWeapon ? 8 : nextLevel === 5 ? 12 : 0,
  };
}

export function stripUpgradeSuffix(name: string): string {
  return name.replace(/\s*\+\d+$/, '');
}

export function applyItemUpgrade(item: LootItem, plan: UpgradePlan): LootItem {
  const baseName = stripUpgradeSuffix(item.name);
  const nextStats = { ...item.stats };
  if (plan.atkGain > 0) nextStats.atk = (nextStats.atk ?? 0) + plan.atkGain;
  if (plan.defGain > 0) nextStats.def = (nextStats.def ?? 0) + plan.defGain;
  if (plan.critGain > 0) nextStats.critChance = (nextStats.critChance ?? 0) + plan.critGain;
  if (plan.hpGain > 0) nextStats.maxHp = (nextStats.maxHp ?? 0) + plan.hpGain;

  return {
    ...item,
    name: `${baseName} +${plan.nextLevel}`,
    upgradeLevel: plan.nextLevel,
    stats: nextStats,
    value: Math.round(item.value * 1.25) + 30,
  };
}

export function applyRuneInfusion(item: LootItem, rune: RuneInfusion): LootItem {
  const hadElement = Boolean(item.element);
  const nextStats = { ...item.stats };
  if (!hadElement) {
    if (rune.bonusStats.atk) nextStats.atk = (nextStats.atk ?? 0) + rune.bonusStats.atk;
    if (rune.bonusStats.critChance) {
      nextStats.critChance = (nextStats.critChance ?? 0) + rune.bonusStats.critChance;
    }
    if (rune.bonusStats.lifeSteal) {
      nextStats.lifeSteal = (nextStats.lifeSteal ?? 0) + rune.bonusStats.lifeSteal;
    }
  }
  return {
    ...item,
    element: rune.element,
    buildTag: `Runa ${ELEMENT_META[rune.element].label}`,
    stats: nextStats,
  };
}

export function getMaterialCount(
  materials: Partial<Record<MaterialId, number>> | undefined,
  id: MaterialId
): number {
  return materials?.[id] ?? 0;
}

export function hasMaterials(
  playerMaterials: Partial<Record<MaterialId, number>> | undefined,
  cost: Partial<Record<MaterialId, number>>
): boolean {
  for (const [key, qty] of Object.entries(cost) as [MaterialId, number][]) {
    if (qty > 0 && getMaterialCount(playerMaterials, key) < qty) return false;
  }
  return true;
}

export function spendMaterials(
  playerMaterials: Partial<Record<MaterialId, number>> | undefined,
  cost: Partial<Record<MaterialId, number>>
): Partial<Record<MaterialId, number>> {
  const next: Partial<Record<MaterialId, number>> = { ...(playerMaterials ?? {}) };
  for (const [key, qty] of Object.entries(cost) as [MaterialId, number][]) {
    if (qty > 0) {
      next[key] = Math.max(0, (next[key] ?? 0) - qty);
    }
  }
  return next;
}

export function addMaterials(
  playerMaterials: Partial<Record<MaterialId, number>> | undefined,
  gained: Partial<Record<MaterialId, number>>
): Partial<Record<MaterialId, number>> {
  const next: Partial<Record<MaterialId, number>> = { ...(playerMaterials ?? {}) };
  for (const [key, qty] of Object.entries(gained) as [MaterialId, number][]) {
    if (qty > 0) {
      next[key] = (next[key] ?? 0) + qty;
    }
  }
  return next;
}

export function getContractProgress(player: PlayerState, contract: HuntContract): number {
  let total = 0;
  for (const id of contract.targetEnemyIds) {
    total += player.story.bestiary[id]?.kills ?? 0;
  }
  return total;
}

/**
 * Rolls forge material drops when defeating an enemy.
 * Bosses & Elites always guarantee rare crafting materials so hunting feeds weapon builds!
 */
export function rollEnemyMaterialDrops(enemy: EnemyTemplate): Partial<Record<MaterialId, number>> {
  const drops: Partial<Record<MaterialId, number>> = {};
  const add = (id: MaterialId, qty: number) => {
    drops[id] = (drops[id] ?? 0) + qty;
  };

  switch (enemy.id) {
    case 'giant_rat':
      if (Math.random() < 0.72) add('ferro_bruto', 1);
      if (Math.random() < 0.35) add('presa_selvagem', 1);
      break;
    case 'slime':
      if (Math.random() < 0.6) add('glandula_veneno', 1);
      if (Math.random() < 0.5) add('ferro_bruto', 1);
      break;
    case 'goblin':
      add('ferro_bruto', 1);
      if (Math.random() < 0.55) add('presa_selvagem', 1);
      break;
    case 'phantom_wolf':
      add('presa_selvagem', 2);
      add('ferro_bruto', 2);
      break;
    case 'alpha_wolf':
      add('presa_selvagem', 3);
      add('ferro_bruto', 2);
      break;
    case 'skeleton':
      if (Math.random() < 0.7) add('ferro_bruto', 1);
      if (Math.random() < 0.75) add('essencia_sombria', 1);
      break;
    case 'ghoul':
      add('essencia_sombria', 1);
      if (Math.random() < 0.35) add('glandula_veneno', 1);
      break;
    case 'spectral_knight':
      add('essencia_sombria', 3);
      add('ferro_bruto', 2);
      break;
    case 'necromancer':
      add('essencia_sombria', 4);
      add('cristal_kazordoon', 1);
      break;
    case 'swamp_troll':
      add('glandula_veneno', 1);
      if (Math.random() < 0.55) add('presa_selvagem', 1);
      break;
    case 'mire_hydra':
      add('glandula_veneno', 3);
      add('presa_selvagem', 2);
      break;
    case 'giant_spider':
      add('glandula_veneno', 4);
      add('cristal_kazordoon', 1);
      break;
    case 'astral_stalker':
      add('cristal_kazordoon', 2);
      add('essencia_sombria', 1);
      break;
    case 'crystal_golem':
      add('cristal_kazordoon', 1);
      add('ferro_bruto', 1);
      break;
    case 'amethyst_wyrm':
      add('cristal_kazordoon', 3);
      add('escama_draconica', 1);
      break;
    case 'sanctuary_warden':
      add('cristal_kazordoon', 3);
      add('essencia_sombria', 2);
      break;
    case 'dark_knight':
      add('escama_draconica', 1);
      add('ferro_bruto', 2);
      break;
    case 'fire_demon':
      add('escama_draconica', 2);
      add('cristal_kazordoon', 2);
      break;
    case 'red_dragon':
      add('escama_draconica', 5);
      add('cristal_kazordoon', 3);
      break;
    default:
      add('ferro_bruto', 1);
  }

  return drops;
}

export interface ElementalCombatResult {
  damageMultiplier: number;
  accuracyBonus: number;
  bonusHealPct: number;
  bonusMpRegen: number;
  applyBurn: boolean;
  applyPoison: boolean;
  callout: string | null;
}

/**
 * Evaluates weapon elemental synergy against the enemy's weakness/resistance.
 * Makes building and tempering the right elemental weapon decisive against bosses!
 */
export function evaluateWeaponBuildEffect(
  weapon: LootItem | null,
  enemy: EnemyTemplate
): ElementalCombatResult {
  const el = weapon?.element;
  if (!el) {
    return {
      damageMultiplier: 1,
      accuracyBonus: 0,
      bonusHealPct: 0,
      bonusMpRegen: 0,
      applyBurn: false,
      applyPoison: false,
      callout: null,
    };
  }

  let damageMultiplier = 1;
  let callout: string | null = null;

  if (enemy.weakness && enemy.weakness === el) {
    damageMultiplier = 1.4;
    callout = `FRAQUEZA ${ELEMENT_META[el].label.toUpperCase()}! (+40%)`;
  } else if (enemy.resistance && enemy.resistance === el) {
    damageMultiplier = 0.65;
    callout = `RESISTENTE A ${ELEMENT_META[el].label.toUpperCase()} (-35%)`;
  }

  return {
    damageMultiplier,
    accuracyBonus: el === 'arcano' ? 2 : 0,
    bonusHealPct: el === 'sagrado' ? 0.1 : el === 'sombra' ? 0.12 : 0,
    bonusMpRegen: el === 'arcano' ? 3 : 0,
    applyBurn: el === 'fogo' && Math.random() < 0.35,
    applyPoison: el === 'veneno' && Math.random() < 0.4,
    callout,
  };
}
