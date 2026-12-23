import type {
  Attributes,
  PlayerState,
  SkillAttribute,
  SkillDefinition,
  VocationId,
  ZoneOmen,
} from '../types/game';

export const ATTRIBUTE_LABELS: Record<SkillAttribute, { short: string; name: string; desc: string }> = {
  str: { short: 'FOR', name: 'Força', desc: 'Ataque corpo a corpo, dano físico e testes de Atletismo.' },
  dex: { short: 'DES', name: 'Destreza', desc: 'Classe de Armadura (CA), ataque à distância, crítico e abrir baús.' },
  int: { short: 'INT', name: 'Inteligência', desc: 'Dano mágico, Mana máxima e testes de Arcanismo.' },
  con: { short: 'CON', name: 'Constituição', desc: 'Vida máxima e resistência contra veneno e armadilhas.' },
  wis: { short: 'SAB', name: 'Sabedoria', desc: 'Poder de cura, Percepção de perigos e Santuários.' },
};

export interface VocationConfig {
  id: VocationId;
  name: string;
  subtitle: string;
  description: string;
  baseAttributes: Attributes;
  hpPerLevel: number;
  mpPerLevel: number;
  baseHp: number;
  baseMp: number;
  primaryStat: SkillAttribute;
  skills: SkillDefinition[];
}

export const VOCATIONS: Record<VocationId, VocationConfig> = {
  knight: {
    id: 'knight',
    name: 'Cavaleiro',
    subtitle: 'Vanguarda de Aço',
    description: 'Mestre em lâminas e escudos. Aguenta pancadas pesadas na linha de frente e esmaga monstros com golpes brutais.',
    baseAttributes: { str: 15, dex: 11, int: 8, con: 15, wis: 10 },
    baseHp: 58,
    baseMp: 22,
    hpPerLevel: 14,
    mpPerLevel: 5,
    primaryStat: 'str',
    skills: [
      {
        id: 'exori',
        name: 'Golpe Brutal',
        tibiaIncantation: 'Exori',
        mpCost: 8,
        cooldown: 1,
        description: 'Giro devastador de arma que causa 2d8 + FOR e aplica Sangramento.',
        type: 'attack',
        scalingStat: 'str',
        diceCount: 2,
        diceSides: 8,
        statusEffect: 'bleed',
      },
      {
        id: 'exura_ico',
        name: 'Cura de Ferro',
        tibiaIncantation: 'Exura Ico',
        mpCost: 7,
        cooldown: 1,
        description: 'Recupera 2d6 + CON + SAB pontos de vida imediatamente.',
        type: 'heal',
        scalingStat: 'con',
        diceCount: 2,
        diceSides: 6,
      },
      {
        id: 'utamo_shield',
        name: 'Muralha de Aço',
        tibiaIncantation: 'Utamo Tempo',
        mpCost: 10,
        cooldown: 3,
        description: 'Ergue defesa impenetrável (+4 CA por 3 turnos) e prepara contra-ataque.',
        type: 'buff',
        scalingStat: 'con',
        diceCount: 1,
        diceSides: 4,
        statusEffect: 'shield',
      },
      {
        id: 'exori_gran',
        name: 'Fúria do Titã',
        tibiaIncantation: 'Exori Gran',
        mpCost: 12,
        cooldown: 2,
        comboRequired: 3,
        description: 'Requer 3 de Combo. Golpe automático massivo de 3d10 + 2×FOR.',
        type: 'attack',
        scalingStat: 'str',
        diceCount: 3,
        diceSides: 10,
        autoHit: true,
      },
    ],
  },
  paladin: {
    id: 'paladin',
    name: 'Paladino',
    subtitle: 'Atirador Sagrado',
    description: 'Ágil caçador de alta precisão. Combina disparos críticos mortais com milagres de luz e alta esquiva.',
    baseAttributes: { str: 11, dex: 15, int: 10, con: 12, wis: 13 },
    baseHp: 48,
    baseMp: 32,
    hpPerLevel: 11,
    mpPerLevel: 8,
    primaryStat: 'dex',
    skills: [
      {
        id: 'exori_con',
        name: 'Flecha Etérea',
        tibiaIncantation: 'Exori Con',
        mpCost: 8,
        cooldown: 1,
        description: 'Disparo perfurante de 2d8 + DES com grande chance de acerto crítico.',
        type: 'attack',
        scalingStat: 'dex',
        diceCount: 2,
        diceSides: 8,
      },
      {
        id: 'exura_san',
        name: 'Cura Divina',
        tibiaIncantation: 'Exura San',
        mpCost: 9,
        cooldown: 1,
        description: 'Luz restauradora que cura 2d8 + SAB de vida e remove veneno.',
        type: 'heal',
        scalingStat: 'wis',
        diceCount: 2,
        diceSides: 8,
      },
      {
        id: 'exevo_mas_san',
        name: 'Clarão Sagrado',
        tibiaIncantation: 'Exevo Mas San',
        mpCost: 13,
        cooldown: 2,
        description: 'Explosão de luz divina que acerta automaticamente causando 2d6 + SAB + DES.',
        type: 'spell',
        scalingStat: 'wis',
        diceCount: 2,
        diceSides: 6,
        autoHit: true,
      },
      {
        id: 'sniper_finisher',
        name: 'Tiro no Coração',
        tibiaIncantation: 'Exori Gran Con',
        mpCost: 12,
        cooldown: 2,
        comboRequired: 3,
        description: 'Requer 3 de Combo. Flecha sagrada infalível de 3d10 + 2×DES.',
        type: 'attack',
        scalingStat: 'dex',
        diceCount: 3,
        diceSides: 10,
        autoHit: true,
      },
    ],
  },
  sorcerer: {
    id: 'sorcerer',
    name: 'Mago',
    subtitle: 'Senhor das Runas',
    description: 'Conjurador arcano de dano explosivo. Derrete inimigos com chamas, runas de morte súbita e barreiras místicas.',
    baseAttributes: { str: 8, dex: 12, int: 16, con: 10, wis: 13 },
    baseHp: 40,
    baseMp: 48,
    hpPerLevel: 8,
    mpPerLevel: 12,
    primaryStat: 'int',
    skills: [
      {
        id: 'exori_flam',
        name: 'Chama Mortífera',
        tibiaIncantation: 'Exori Flam',
        mpCost: 9,
        cooldown: 0,
        description: 'Rajada ígnea que causa 2d8 + INT e incendeia o alvo por 2 turnos.',
        type: 'spell',
        scalingStat: 'int',
        diceCount: 2,
        diceSides: 8,
        statusEffect: 'burn',
      },
      {
        id: 'exura_vita',
        name: 'Cura Arcana',
        tibiaIncantation: 'Exura Vita',
        mpCost: 11,
        cooldown: 1,
        description: 'Restaura 3d6 + INT de vida rapidamente.',
        type: 'heal',
        scalingStat: 'int',
        diceCount: 3,
        diceSides: 6,
      },
      {
        id: 'utamo_vita',
        name: 'Escudo de Mana',
        tibiaIncantation: 'Utamo Vita',
        mpCost: 10,
        cooldown: 3,
        description: 'Barreira arcana que concede +4 CA por 3 turnos.',
        type: 'buff',
        scalingStat: 'int',
        diceCount: 1,
        diceSides: 4,
        statusEffect: 'shield',
      },
      {
        id: 'exevo_gran_mas_flam',
        name: 'Inferno do Dragão',
        tibiaIncantation: 'Exevo Gran Mas Flam',
        mpCost: 18,
        cooldown: 2,
        comboRequired: 3,
        description: 'Requer 3 de Combo. Cataclismo flamejante infalível de 4d8 + 2×INT.',
        type: 'spell',
        scalingStat: 'int',
        diceCount: 4,
        diceSides: 8,
        autoHit: true,
        statusEffect: 'burn',
      },
    ],
  },
};

export function getModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatMod(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

export function rollDice(count: number, sides: number): { total: number; rolls: number[] } {
  const rolls: number[] = [];
  let total = 0;
  for (let i = 0; i < count; i++) {
    const r = rollDie(sides);
    rolls.push(r);
    total += r;
  }
  return { total, rolls };
}

export function rollD20(mode: 'normal' | 'advantage' | 'disadvantage' = 'normal'): {
  result: number;
  rolls: number[];
  critical?: 'nat20' | 'nat1';
} {
  const r1 = rollDie(20);
  if (mode === 'normal') {
    return {
      result: r1,
      rolls: [r1],
      critical: r1 === 20 ? 'nat20' : r1 === 1 ? 'nat1' : undefined,
    };
  }
  const r2 = rollDie(20);
  const result = mode === 'advantage' ? Math.max(r1, r2) : Math.min(r1, r2);
  return {
    result,
    rolls: [r1, r2],
    critical: result === 20 ? 'nat20' : result === 1 ? 'nat1' : undefined,
  };
}

export interface DerivedPlayerStats {
  totalAttributes: Attributes;
  ac: number;
  atkBonus: number;
  weaponAtk: number;
  critThreshold: number; // e.g., 20 default, 19 with +5% crit, 18 with +10%
  critChancePct: number;
  lifeStealPct: number;
  maxHp: number;
  maxMp: number;
  primaryStat: SkillAttribute;
  proficiency: number;
}

export function computeDerivedStats(player: PlayerState): DerivedPlayerStats {
  const voc = VOCATIONS[player.vocation];
  const eq = Object.values(player.equipment);

  const bonusAttrs: Attributes = { str: 0, dex: 0, int: 0, con: 0, wis: 0 };
  let weaponAtk = 2;
  let armorDef = 0;
  let bonusHp = 0;
  let bonusMp = 0;
  let critPct = 5; // Nat 20 = 5%
  let lifeStealPct = 0;

  for (const item of eq) {
    if (!item) continue;
    if (item.stats.atk) weaponAtk += item.stats.atk;
    if (item.stats.def) armorDef += item.stats.def;
    if (item.stats.str) bonusAttrs.str += item.stats.str;
    if (item.stats.dex) bonusAttrs.dex += item.stats.dex;
    if (item.stats.int) bonusAttrs.int += item.stats.int;
    if (item.stats.con) bonusAttrs.con += item.stats.con;
    if (item.stats.wis) bonusAttrs.wis += item.stats.wis;
    if (item.stats.maxHp) bonusHp += item.stats.maxHp;
    if (item.stats.maxMp) bonusMp += item.stats.maxMp;
    if (item.stats.critChance) critPct += item.stats.critChance;
    if (item.stats.lifeSteal) lifeStealPct += item.stats.lifeSteal;
  }

  const totalAttributes: Attributes = {
    str: player.attributes.str + bonusAttrs.str,
    dex: player.attributes.dex + bonusAttrs.dex,
    int: player.attributes.int + bonusAttrs.int,
    con: player.attributes.con + bonusAttrs.con,
    wis: player.attributes.wis + bonusAttrs.wis,
  };

  const proficiency = 2 + Math.floor((player.level - 1) / 3);
  const dexMod = getModifier(totalAttributes.dex);
  const conMod = getModifier(totalAttributes.con);
  const intMod = getModifier(totalAttributes.int);
  const primaryMod = getModifier(totalAttributes[voc.primaryStat]);

  // Extra crit from DEX for Paladin/all classes
  if (player.vocation === 'paladin') {
    critPct += 5;
  }
  const critSteps = Math.min(4, Math.floor((critPct - 5) / 5));
  const critThreshold = Math.max(16, 20 - critSteps);

  const blessAtk = player.blessing?.atkBonus ?? 0;
  const blessAc = player.blessing?.acBonus ?? 0;

  const ac = 10 + dexMod + armorDef + blessAc;
  const atkBonus = proficiency + primaryMod + Math.floor(weaponAtk / 3) + blessAtk;

  const maxHp = Math.max(
    20,
    voc.baseHp + (player.level - 1) * voc.hpPerLevel + conMod * (player.level + 2) + bonusHp
  );
  const maxMp = Math.max(
    12,
    voc.baseMp + (player.level - 1) * voc.mpPerLevel + intMod * (player.level + 1) + bonusMp
  );

  return {
    totalAttributes,
    ac,
    atkBonus,
    weaponAtk,
    critThreshold,
    critChancePct: Math.min(25, (21 - critThreshold) * 5),
    lifeStealPct: Math.min(35, lifeStealPct),
    maxHp,
    maxMp,
    primaryStat: voc.primaryStat,
    proficiency,
  };
}

export function xpRequiredForLevel(level: number): number {
  return Math.floor(80 * Math.pow(level, 1.55));
}

// D&D Environment Omen Engine: every zone rolls a d20 to decide difficulty vs reward!
export function rollZoneOmen(zoneName: string, isSafeZone: boolean): ZoneOmen {
  if (isSafeZone) {
    return {
      roll: 20,
      tier: 'blessed',
      title: 'Refúgio Seguro',
      description: `${zoneName} está protegida pelas muralhas antigas. Sem encontros hostis.`,
      dcMod: 0,
      enemyAtkMod: 0,
      enemyHpMult: 1,
      lootQualityBonus: 0,
      xpMult: 1,
      goldMult: 1,
      hasAdvantageOnChecks: false,
    };
  }

  const roll = rollDie(20);

  if (roll <= 4) {
    const titles = ['Lua de Sangue', 'Névoa Amaldiçoada', 'Presságio Sombrio'];
    const title = titles[roll % titles.length];
    return {
      roll,
      tier: 'cursed',
      title,
      description: 'Ambiente extremamente hostil! Inimigos mais fortes e CD +2, mas o loot raro sobe drasticamente (+35% qualidade, +30% XP).',
      dcMod: 2,
      enemyAtkMod: 2,
      enemyHpMult: 1.25,
      lootQualityBonus: 35,
      xpMult: 1.3,
      goldMult: 1.35,
      hasAdvantageOnChecks: false,
    };
  }

  if (roll <= 10) {
    const titles = ['Terreno Perigoso', 'Patrulha Alerta', 'Vento Cortante'];
    const title = titles[roll % titles.length];
    return {
      roll,
      tier: 'hostile',
      title,
      description: 'Monstros estão agitados (+1 ATK, CD +1). Recompensas em ouro aumentadas em +20%.',
      dcMod: 1,
      enemyAtkMod: 1,
      enemyHpMult: 1.1,
      lootQualityBonus: 15,
      xpMult: 1.1,
      goldMult: 1.2,
      hasAdvantageOnChecks: false,
    };
  }

  if (roll <= 16) {
    const titles = ['Trilha Equilibrada', 'Clima Estável', 'Caçada Limpa'];
    const title = titles[roll % titles.length];
    return {
      roll,
      tier: 'balanced',
      title,
      description: 'Condições padrão de exploração. Inimigos com força normal e bom fluxo de experiência (+10% XP).',
      dcMod: 0,
      enemyAtkMod: 0,
      enemyHpMult: 1.0,
      lootQualityBonus: 5,
      xpMult: 1.1,
      goldMult: 1.0,
      hasAdvantageOnChecks: false,
    };
  }

  const titles = ['Bênção dos Antigos', 'Brisa da Fortuna', 'Alinhamento Arcano'];
  const title = titles[roll % titles.length];
  return {
    roll,
    tier: 'blessed',
    title,
    description: 'Sorte excepcional no ambiente! Vantagem em testes de baús/santuários, CD -1 e +25% chance de itens mágicos.',
    dcMod: -1,
    enemyAtkMod: -1,
    enemyHpMult: 0.92,
    lootQualityBonus: 25,
    xpMult: 1.15,
    goldMult: 1.25,
    hasAdvantageOnChecks: true,
  };
}
