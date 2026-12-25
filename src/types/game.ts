export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'COMBAT' | 'GAME_OVER';

export type VocationId = 'knight' | 'paladin' | 'sorcerer';

export type Direction = 'down' | 'up' | 'left' | 'right';

export type MoveDirection =
  | Direction
  | 'up-left'
  | 'up-right'
  | 'down-left'
  | 'down-right';

export type ZoneId =
  | 'vila'
  | 'casa_templo'
  | 'casa_forja'
  | 'casa_taverna'
  | 'casa_arquivo'
  | 'bosque'
  | 'ruinas'
  | 'cripta'
  | 'pantano'
  | 'minas'
  | 'santuario'
  | 'fortaleza';

export type WeaponElement = 'fogo' | 'gelo' | 'veneno' | 'sagrado' | 'sombra' | 'arcano';

export type MaterialId =
  | 'ferro_bruto'
  | 'presa_selvagem'
  | 'essencia_sombria'
  | 'glandula_veneno'
  | 'cristal_kazordoon'
  | 'escama_draconica';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type EncounterRarity = 'common' | 'uncommon' | 'rare';

export type EquipmentSlot = 'weapon' | 'offhand' | 'helmet' | 'armor' | 'boots' | 'ring';

export type SkillAttribute = 'str' | 'dex' | 'int' | 'con' | 'wis';

export type HeroTrait = 'valor' | 'astucia' | 'compaixao';

export interface Attributes {
  str: number; // Força - Ataque corpo a corpo, Atletismo
  dex: number; // Destreza - CA, Distância, Crítico, Furtividade, Baús
  int: number; // Inteligência - Magias, Mana Máx, Arcanismo
  con: number; // Constituição - HP Máx, Resistência
  wis: number; // Sabedoria - Cura, Percepção, Santuários
}

export interface ItemStats {
  atk?: number;
  def?: number;
  str?: number;
  dex?: number;
  int?: number;
  con?: number;
  wis?: number;
  maxHp?: number;
  maxMp?: number;
  critChance?: number; // percentage e.g. 5 = +5%
  lifeSteal?: number; // percentage e.g. 10 = 10%
}

export interface LootItem {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: Rarity;
  level: number;
  iconKey: string;
  element?: WeaponElement;
  upgradeLevel?: number; // 0..5 forged temper tier
  buildTag?: string;
  stats: ItemStats;
  value: number;
  description: string;
  sourceMonster?: string;
}

export interface Consumables {
  healthPotion: number;
  manaPotion: number;
  suddenDeathRune: number;
  antidote: number;
}

export interface SkillDefinition {
  id: string;
  name: string;
  tibiaIncantation: string;
  mpCost: number;
  cooldown: number;
  description: string;
  type: 'attack' | 'spell' | 'heal' | 'buff';
  scalingStat: SkillAttribute;
  diceCount: number;
  diceSides: number;
  bonusDamage?: number;
  autoHit?: boolean;
  statusEffect?: 'burn' | 'poison' | 'bleed' | 'shield' | 'regen';
  comboRequired?: number;
}

export interface InvestigationClue {
  id: string;
  title: string;
  zone: string;
  summary: string;
}

export interface BestiaryEntry {
  kills: number;
  bestDrop?: string;
}

export interface StoryState {
  act: number; // 1..6
  fragments: {
    emerald: boolean; // Bosque (Lobo Alfa)
    sapphire: boolean; // Cripta (Necromante Vaelor)
    ruby: boolean; // Pântano (Matriarca Arachna)
  };
  flags: string[];
  traits: {
    valor: number;
    astucia: number;
    compaixao: number;
  };
  clues: InvestigationClue[];
  puzzlesSolved: string[];
  bestiary: Record<string, BestiaryEntry>;
  journal: { id: string; title: string; text: string }[];
  endingTitle?: string;
}

export interface DialogueChoice {
  label: string;
  nextNodeId?: string;
  check?: {
    stat: SkillAttribute;
    dc: number;
    successNodeId: string;
    failNodeId: string;
  };
  grantFlag?: string;
  grantTrait?: HeroTrait;
  grantClue?: InvestigationClue;
  grantGold?: number;
  costGold?: number;
  grantItem?: 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote';
  grantBlessing?: {
    name: string;
    atkBonus: number;
    acBonus: number;
    lootBonus: number;
    turnsLeft: number;
  };
  startBossBattle?: {
    templateId: string;
    entityId: string;
  };
  completeEnding?: {
    flag: string;
    title: string;
  };
}

export interface DialogueNode {
  id: string;
  speaker: string;
  role: string;
  portraitKey: string;
  text: string;
  choices?: DialogueChoice[];
  nextNodeId?: string;
  grantFlag?: string;
  grantClue?: InvestigationClue;
  journalEntry?: { id: string; title: string; text: string };
}

export interface ActiveDialogue {
  nodes: Record<string, DialogueNode>;
  currentNodeId: string;
  lastCheckFeedback?: {
    stat: SkillAttribute;
    raw: number;
    mod: number;
    total: number;
    dc: number;
    success: boolean;
  };
}

export type PuzzleId =
  | 'puzzle_observatorio'
  | 'puzzle_cripta'
  | 'puzzle_minas'
  | 'puzzle_santuario';

export interface ActivePuzzleModal {
  puzzleId: PuzzleId;
  entityId: string;
  title: string;
  subtitle: string;
  riddle: string;
  clueHint: string;
  hasRequiredClue: boolean;
  mode: 'sequence' | 'deduction';
  options: { id: string; label: string; symbol?: string; detail?: string }[];
  expectedSequence?: string[];
  correctOptionId?: string;
  rewardFlag: string;
  rewardText: string;
  grantClue?: InvestigationClue;
  rewardGold?: number;
}

export interface PlayerState {
  name: string;
  vocation: VocationId;
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  statPoints: number;
  attributes: Attributes;
  equipment: Record<EquipmentSlot, LootItem | null>;
  inventory: LootItem[];
  consumables: Consumables;
  zone: ZoneId;
  x: number;
  y: number;
  facing: Direction;
  kills: number;
  defeatedBosses: string[];
  openedEntities: string[]; // chest/shrine IDs interacted in current omen cycle
  blessing: {
    name: string;
    atkBonus: number;
    acBonus: number;
    lootBonus: number;
    turnsLeft: number;
  } | null;
  materials?: Partial<Record<MaterialId, number>>;
  bountiesClaimed?: string[];
  story: StoryState;
}

export type TileType =
  | 'grass'
  | 'tall_grass'
  | 'flowers'
  | 'path'
  | 'cobble'
  | 'tree'
  | 'water'
  | 'bridge'
  | 'roof_red'
  | 'roof_blue'
  | 'house_wall'
  | 'house_door'
  | 'fence'
  | 'stone_floor'
  | 'stone_wall'
  | 'torch_wall'
  | 'wood_floor'
  | 'swamp_floor'
  | 'swamp_water'
  | 'lava'
  | 'obsidian_floor'
  | 'obsidian_wall'
  | 'portal'
  | 'carpet'
  | 'campfire'
  | 'locked_gate'
  | 'ruins_floor'
  | 'ruins_pillar'
  | 'mine_floor'
  | 'mine_rail'
  | 'crystal_wall'
  | 'sanctuary_floor'
  | 'rune_tile';

export type WorldEntityKind =
  | 'npc_healer'
  | 'npc_merchant'
  | 'npc_story'
  | 'lore_stone'
  | 'clue'
  | 'puzzle'
  | 'chest'
  | 'shrine'
  | 'boss'
  | 'elite'
  | 'sign'
  | 'forge_anvil'
  | 'bounty_board'
  | 'alchemy_bench'
  | 'bed_rest';

export interface WorldEntity {
  id: string;
  kind: WorldEntityKind;
  name: string;
  x: number;
  y: number;
  spriteKey: string;
  enemyTemplateId?: string;
  dc?: number;
  checkStat?: SkillAttribute;
  dialogue?: string;
  storyId?: string;
  puzzleId?: PuzzleId;
  requiredFlag?: string;
  lockedMessage?: string;
  requiredBossDefeated?: string;
  sealMessage?: string;
}

export interface ZonePortal {
  x: number;
  y: number;
  targetZone: ZoneId;
  targetX: number;
  targetY: number;
  label: string;
  requiredFlag?: string;
  requiredFragments?: number;
  requiredClues?: number;
  lockedMessage?: string;
}

export interface WeightedEncounter {
  enemyId: string;
  weight: number; // higher = more common; e.g. 60 common, 22 uncommon, 6 rare
}

export interface ZoneDefinition {
  id: ZoneId;
  name: string;
  subtitle: string;
  recommendedLevel: string;
  dangerTier: number; // 0 = safe, 1..5 = combat
  baseDC: number;
  encounterRate: number; // base per-step rate after grace steps
  graceSteps: number; // minimum safe steps after combat/entry
  width: number;
  height: number;
  tiles: TileType[][];
  portals: ZonePortal[];
  entities: WorldEntity[];
  enemyPool: string[];
  encounterTable?: WeightedEncounter[];
  ambientTint: string;
  particleStyle?: 'fireflies' | 'dust' | 'spores' | 'crystals' | 'embers' | 'mist' | 'none';
}

export type OmenTier = 'cursed' | 'hostile' | 'balanced' | 'blessed';

export interface ZoneOmen {
  roll: number;
  tier: OmenTier;
  title: string;
  description: string;
  dcMod: number;
  enemyAtkMod: number;
  enemyHpMult: number;
  lootQualityBonus: number; // +0 to +40
  xpMult: number;
  goldMult: number;
  hasAdvantageOnChecks: boolean;
}

export interface EnemyTemplate {
  id: string;
  name: string;
  spriteKey: string;
  tier: 'normal' | 'elite' | 'boss';
  encounterRarity: EncounterRarity;
  level: number;
  maxHp: number;
  ac: number;
  atkBonus: number;
  damageDice: [number, number]; // [count, sides]
  damageBonus: number;
  xpReward: number;
  goldRange: [number, number];
  lootChance: number;
  specialName: string;
  specialEffect?: 'poison' | 'burn' | 'heavy' | 'drain';
  weakness?: WeaponElement;
  resistance?: WeaponElement;
  enrageName?: string;
  lore: string;
  zoneHint: string;
  signatureDropNames: string[];
}

export interface ActiveEnemy extends EnemyTemplate {
  hp: number;
  status: {
    burnTurns: number;
    bleedTurns: number;
    poisonTurns: number;
  };
  intent: 'attack' | 'special' | 'defend';
}

export interface FloatingText {
  id: number;
  target: 'player' | 'enemy';
  text: string;
  tone: 'damage' | 'crit' | 'heal' | 'miss' | 'mana' | 'status';
}

export interface CombatState {
  enemy: ActiveEnemy;
  turn: 'player' | 'enemy' | 'victory' | 'defeat';
  round: number;
  combo: number; // Hack-and-slash momentum 0..3
  playerDefending: boolean;
  playerShieldTurns: number;
  playerPoisonTurns: number;
  cooldowns: Record<string, number>;
  lastActionText: string;
  animState: 'idle' | 'player_attack' | 'enemy_attack' | 'player_hit' | 'enemy_hit';
  floatingTexts: FloatingText[];
  sourceEntityId?: string;
  isRareEncounter?: boolean;
  rewards?: {
    xp: number;
    gold: number;
    loot: LootItem | null;
    materials?: Partial<Record<MaterialId, number>>;
    leveledUp: boolean;
    newLevel: number;
  };
}

export interface DiceRollEntry {
  id: number;
  timestamp: string;
  category: 'combat' | 'environment' | 'loot' | 'check' | 'system';
  summary: string;
  detail: string;
  roll?: number;
  critical?: 'nat20' | 'nat1';
}

export interface ActiveEventModal {
  entity: WorldEntity;
  phase: 'prompt' | 'result';
  statUsed: SkillAttribute;
  dc: number;
  rollResult?: {
    raw: number;
    secondRoll?: number;
    modifier: number;
    total: number;
    success: boolean;
    critical?: 'nat20' | 'nat1';
    outcomeText: string;
    rewardGold?: number;
    rewardItem?: LootItem | null;
    damageTaken?: number;
    blessingGranted?: string;
  };
}
