import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Home,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActiveDialogue,
  ActiveEnemy,
  ActiveEventModal,
  ActivePuzzleModal,
  CombatState,
  DialogueChoice,
  DiceRollEntry,
  Direction,
  EquipmentSlot,
  FloatingText,
  GameScreen,
  LootItem,
  MoveDirection,
  PlayerState,
  SkillAttribute,
  SkillDefinition,
  VocationId,
  WorldEntity,
  ZoneId,
  ZoneOmen,
} from './types/game';
import {
  ATTRIBUTE_LABELS,
  VOCATIONS,
  computeDerivedStats,
  formatMod,
  getModifier,
  rollD20,
  rollDice,
  rollDie,
  rollZoneOmen,
  xpRequiredForLevel,
} from './engine/dnd';
import { createStarterEquipment, generateProceduralLoot } from './engine/loot';
import {
  BLOCKING_TILES,
  ENCOUNTER_TILES,
  ENEMIES,
  ZONES,
  findHostileMonsterInRange,
  getDirectionToward,
  isBossSealed,
  pickWeightedEncounter,
} from './engine/world';
import {
  ELEMENT_META,
  addMaterials,
  applyItemUpgrade,
  applyRuneInfusion,
  evaluateWeaponBuildEffect,
  getContractProgress,
  getUpgradePlan,
  hasMaterials,
  rollEnemyMaterialDrops,
  spendMaterials,
  type AlchemyRecipe,
  type ForgeRecipe,
  type HuntContract,
  type RuneInfusion,
} from './engine/crafting';
import { sound } from './engine/sound';
import { TitleScreen } from './components/TitleScreen';
import { WorldCanvas } from './components/WorldCanvas';
import { ForgeModal, type HouseStationMode } from './components/ForgeModal';
import {
  BattleScene,
  COMBAT_CONSUMABLES,
  type CombatConsumableKey,
  type CombatMenuMode,
} from './components/BattleScene';
import {
  LandscapeLeftGrip,
  LandscapeRightGrip,
  TouchControls,
  type GamepadActionMap,
} from './components/TouchControls';
import { SidePanel, type SideTab } from './components/SidePanel';
import { DefeatModal, DndEventModal, PuzzleModal, TownModal } from './components/Modals';
import { DialogueBox } from './components/DialogueBox';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  buildBossVictoryDialogue,
  buildIntroDialogue,
  buildPuzzleModal,
  buildStoryDialogue,
  countFragments,
  createInitialStory,
  getCurrentQuestObjective,
} from './engine/story';

const SAVE_KEY = 'thaisgard_rpg_save_v1';
const SAVE_SLOT_COUNT = 3;

interface SavedBundle {
  player: PlayerState;
  omen: ZoneOmen;
  savedAt?: number;
}

interface MultiSlotSaveStore {
  version: 2;
  activeSlot: number;
  slots: (SavedBundle | null)[];
}

function normalizeSavedBundle(raw: unknown): SavedBundle | null {
  try {
    const parsed = raw as SavedBundle;
    if (!parsed?.player?.name || !parsed?.player?.zone || !ZONES[parsed.player.zone]) {
      return null;
    }
    const baseStory = createInitialStory();
    if (!parsed.player.story) {
      const bosses = parsed.player.defeatedBosses ?? [];
      baseStory.fragments.emerald = bosses.includes('elite_wolf') || bosses.includes('boss_alpha_wolf');
      baseStory.fragments.sapphire = bosses.includes('boss_necromancer') || bosses.includes('boss_vaelor');
      baseStory.fragments.ruby = bosses.includes('elite_spider') || bosses.includes('boss_arachna');
      parsed.player.story = baseStory;
    } else {
      parsed.player.story = {
        ...baseStory,
        ...parsed.player.story,
        flags: Array.isArray(parsed.player.story.flags) ? parsed.player.story.flags : [],
        traits: parsed.player.story.traits ?? baseStory.traits,
        clues: Array.isArray(parsed.player.story.clues) ? parsed.player.story.clues : [],
        puzzlesSolved: Array.isArray(parsed.player.story.puzzlesSolved)
          ? parsed.player.story.puzzlesSolved
          : [],
        bestiary: parsed.player.story.bestiary ?? {},
      };
    }

    const z = ZONES[parsed.player.zone];
    const outOfBounds =
      parsed.player.x < 1 ||
      parsed.player.y < 1 ||
      parsed.player.x >= z.width - 1 ||
      parsed.player.y >= z.height - 1;
    const onBlocked =
      outOfBounds || BLOCKING_TILES.has(z.tiles[parsed.player.y]?.[parsed.player.x]);
    if (onBlocked) {
      parsed.player.zone = 'vila';
      parsed.player.x = 13;
      parsed.player.y = 11;
      parsed.player.facing = 'up';
    }
    return parsed;
  } catch {
    return null;
  }
}

function loadSaveSlots(): (SavedBundle | null)[] {
  const empty: (SavedBundle | null)[] = Array.from({ length: SAVE_SLOT_COUNT }, () => null);
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<MultiSlotSaveStore> & Partial<SavedBundle>;
    if (Array.isArray(parsed?.slots)) {
      return Array.from({ length: SAVE_SLOT_COUNT }, (_, idx) =>
        normalizeSavedBundle(parsed.slots?.[idx])
      );
    }
    // Migrate legacy single-save format seamlessly into Slot 1
    const legacy = normalizeSavedBundle(parsed);
    if (legacy) {
      empty[0] = legacy;
    }
    return empty;
  } catch {
    return empty;
  }
}

function persistSaveSlots(slots: (SavedBundle | null)[], activeSlot: number) {
  try {
    const payload: MultiSlotSaveStore = {
      version: 2,
      activeSlot,
      slots,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function createNewPlayer(name: string, vocation: VocationId): PlayerState {
  const voc = VOCATIONS[vocation];
  const basePlayer: PlayerState = {
    name,
    vocation,
    level: 1,
    xp: 0,
    xpToNext: xpRequiredForLevel(1),
    hp: voc.baseHp,
    maxHp: voc.baseHp,
    mp: voc.baseMp,
    maxMp: voc.baseMp,
    gold: 60,
    statPoints: 0,
    attributes: { ...voc.baseAttributes },
    equipment: createStarterEquipment(vocation),
    inventory: [],
    consumables: {
      healthPotion: 3,
      manaPotion: 2,
      suddenDeathRune: 1,
      antidote: 1,
    },
    zone: 'vila',
    x: 13,
    y: 11,
    facing: 'up',
    kills: 0,
    defeatedBosses: [],
    openedEntities: [],
    blessing: null,
    story: createInitialStory(),
  };

  const derived = computeDerivedStats(basePlayer);
  return {
    ...basePlayer,
    hp: derived.maxHp,
    maxHp: derived.maxHp,
    mp: derived.maxMp,
    maxMp: derived.maxMp,
  };
}

function nowTimeStr(): string {
  const d = new Date();
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function App() {
  const [saveSlots, setSaveSlots] = useState<(SavedBundle | null)[]>(() => loadSaveSlots());
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [player, setPlayer] = useState<PlayerState>(() =>
    createNewPlayer('Aventureiro', 'knight')
  );
  const [omen, setOmen] = useState<ZoneOmen>(() => rollZoneOmen(ZONES.vila.name, true));
  const [walkStep, setWalkStep] = useState(0);
  const [statusBanner, setStatusBanner] = useState<string>(
    'Bem-vindo à Vila de Thaisgard! Caminhe para o norte (Bosque) ou leste (Cripta).'
  );
  const [combat, setCombat] = useState<CombatState | null>(null);
  const [townModal, setTownModal] = useState<'healer' | 'merchant' | null>(null);
  const [houseStationModal, setHouseStationModal] = useState<HouseStationMode | null>(null);
  const [eventModal, setEventModal] = useState<ActiveEventModal | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<ActivePuzzleModal | null>(null);
  const [activeDialogue, setActiveDialogue] = useState<ActiveDialogue | null>(null);
  const [diceLog, setDiceLog] = useState<DiceRollEntry[]>([]);
  const [sideTab, setSideTab] = useState<SideTab>('hero');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [autoLandscape, setAutoLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(orientation: landscape) and (max-height: 560px)').matches
      : false
  );
  const [manualLandscape, setManualLandscape] = useState<boolean | null>(null);
  const [combatMenuMode, setCombatMenuMode] = useState<CombatMenuMode>('root');
  const [combatCursor, setCombatCursor] = useState<number>(0);

  const isLandscapeHandheld = manualLandscape !== null ? manualLandscape : autoLandscape;

  const floatIdRef = useRef(1);
  const logIdRef = useRef(1);
  const stepsSinceEncounterRef = useRef(0);
  const aggroCooldownRef = useRef<Record<string, number>>({});
  const enemyTurnTimeoutRef = useRef<number | null>(null);

  const zone = ZONES[player.zone];
  const derived = useMemo(() => computeDerivedStats(player), [player]);

  const appendDiceLog = useCallback(
    (entry: Omit<DiceRollEntry, 'id' | 'timestamp'>) => {
      setDiceLog((prev) => [
        { ...entry, id: logIdRef.current++, timestamp: nowTimeStr() },
        ...prev.slice(0, 34),
      ]);
    },
    []
  );

  // Persist active slot automatically whenever player or omen changes during active play
  useEffect(() => {
    if (screen === 'PLAYING' || screen === 'COMBAT') {
      const bundle: SavedBundle = { player, omen, savedAt: Date.now() };
      setSaveSlots((prev) => {
        const next = [...prev];
        next[activeSlot] = bundle;
        persistSaveSlots(next, activeSlot);
        return next;
      });
    }
  }, [player, omen, screen, activeSlot]);

  // Clear pending combat timeout on unmount
  useEffect(() => {
    return () => {
      if (enemyTurnTimeoutRef.current !== null) {
        window.clearTimeout(enemyTurnTimeoutRef.current);
      }
    };
  }, []);

  // Reset gamepad combat submenu whenever exiting combat or leaving player turn
  useEffect(() => {
    if (screen !== 'COMBAT' || !combat || combat.turn !== 'player') {
      setCombatMenuMode('root');
      setCombatCursor(0);
    }
  }, [screen, combat?.turn]);

  // Listen for device rotation into landscape handheld viewport
  useEffect(() => {
    const mq = window.matchMedia('(orientation: landscape) and (max-height: 560px)');
    const onChange = (e: MediaQueryListEvent) => {
      setAutoLandscape(e.matches);
      setManualLandscape(null);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggleLandscapeMode = async () => {
    sound.click();
    const next = !isLandscapeHandheld;
    setManualLandscape(next);
    try {
      const orientationApi = window.screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
        unlock?: () => void;
      };
      if (next) {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
        if (orientationApi?.lock) {
          await orientationApi.lock('landscape').catch(() => {});
        }
      } else {
        if (orientationApi?.unlock) {
          orientationApi.unlock();
        }
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen().catch(() => {});
        }
      }
    } catch {
      // Orientation lock/fullscreen is optional on browsers that disallow it
    }
  };

  const toggleMute = () => {
    const next = !muted;
    sound.muted = next;
    setMuted(next);
    if (!next) sound.click();
  };

  // --- Combat Spawning ---
  const startCombat = useCallback(
    (templateId: string, sourceEntityId?: string, isRareWild?: boolean) => {
      const tpl = ENEMIES[templateId];
      if (!tpl) return;

      stepsSinceEncounterRef.current = 0;
      const isRare = Boolean(isRareWild || (!sourceEntityId && tpl.encounterRarity === 'rare'));
      const scaledMaxHp = Math.max(12, Math.round(tpl.maxHp * omen.enemyHpMult));
      const activeEnemy: ActiveEnemy = {
        ...tpl,
        maxHp: scaledMaxHp,
        hp: scaledMaxHp,
        atkBonus: tpl.atkBonus + omen.enemyAtkMod,
        status: { burnTurns: 0, bleedTurns: 0, poisonTurns: 0 },
        intent: Math.random() < 0.35 ? 'special' : 'attack',
      };

      sound.encounter();
      setCombat({
        enemy: activeEnemy,
        turn: 'player',
        round: 1,
        combo: 0,
        playerDefending: false,
        playerShieldTurns: 0,
        playerPoisonTurns: 0,
        cooldowns: {},
        lastActionText: isRare
          ? `ENCONTRO RARO! O lendário ${activeEnemy.name} (Nv.${activeEnemy.level}) surge das sombras!`
          : `Um ${activeEnemy.name} (Nv.${activeEnemy.level}, CA ${activeEnemy.ac}) bloqueia seu caminho!`,
        animState: 'idle',
        floatingTexts: [],
        sourceEntityId,
        isRareEncounter: isRare,
      });
      setScreen('COMBAT');
      appendDiceLog({
        category: 'combat',
        summary: `${isRare ? '[RARO] ' : ''}Encontro: ${activeEnemy.name}`,
        detail: `HP ${activeEnemy.maxHp} · CA ${activeEnemy.ac} · Presságio "${omen.title}" (d20: ${omen.roll})`,
      });
    },
    [omen, appendDiceLog]
  );

  // --- Zone Transition + Environment Omen Roll ---
  const enterZone = useCallback(
    (targetZone: ZoneId, tx: number, ty: number) => {
      const nextZone = ZONES[targetZone];
      const newOmen = rollZoneOmen(nextZone.name, nextZone.dangerTier === 0);
      stepsSinceEncounterRef.current = 0;
      aggroCooldownRef.current = {};
      setOmen(newOmen);
      setPlayer((prev) => ({
        ...prev,
        zone: targetZone,
        x: tx,
        y: ty,
      }));
      sound.dice();
      setStatusBanner(
        nextZone.dangerTier === 0
          ? `Você chegou à ${nextZone.name}. Zona segura com Templo, Forja e Arquivo.`
          : `${nextZone.name} · Presságio d20 [${newOmen.roll}]: ${newOmen.title}! (Trilhas de terra são seguras)`
      );
      appendDiceLog({
        category: 'environment',
        summary: `Ambiente: ${nextZone.name} — ${newOmen.title}`,
        detail: `d20 [${newOmen.roll}] · ${newOmen.description}`,
        roll: newOmen.roll,
        critical: newOmen.roll === 20 ? 'nat20' : newOmen.roll === 1 ? 'nat1' : undefined,
      });
    },
    [appendDiceLog]
  );

  const handleRerollOmen = useCallback(() => {
    if (screen !== 'PLAYING' || zone.dangerTier === 0) return;
    const newOmen = rollZoneOmen(zone.name, false);
    setOmen(newOmen);
    // Reset zone chests/shrines on fresh omen cycle so the player can farm again!
    const zoneEntityIds = new Set(zone.entities.map((e) => e.id));
    setPlayer((prev) => ({
      ...prev,
      openedEntities: prev.openedEntities.filter((id) => !zoneEntityIds.has(id)),
    }));
    sound.dice();
    setStatusBanner(`Novo Presságio em ${zone.name} (d20: ${newOmen.roll}): ${newOmen.title}! Baús e altares renovados.`);
    appendDiceLog({
      category: 'environment',
      summary: `Novo Presságio: ${newOmen.title}`,
      detail: `d20 [${newOmen.roll}] · CD ${newOmen.dcMod >= 0 ? `+${newOmen.dcMod}` : newOmen.dcMod}, Loot +${newOmen.lootQualityBonus}%`,
      roll: newOmen.roll,
      critical: newOmen.roll === 20 ? 'nat20' : newOmen.roll === 1 ? 'nat1' : undefined,
    });
  }, [screen, zone, appendDiceLog]);

  // --- Interact with Entity ---
  const interactWithEntity = useCallback(
    (ent: WorldEntity) => {
      if (ent.requiredFlag && !player.story.flags.includes(ent.requiredFlag)) {
        sound.miss();
        setStatusBanner(ent.lockedMessage ?? 'Este mecanismo ainda está trancado.');
        return;
      }
      if (ent.kind === 'npc_healer') {
        sound.click();
        setTownModal('healer');
        return;
      }
      if (ent.kind === 'npc_merchant') {
        sound.click();
        setTownModal('merchant');
        return;
      }
      if (ent.kind === 'forge_anvil') {
        sound.click();
        setHouseStationModal('forge');
        return;
      }
      if (ent.kind === 'bounty_board') {
        sound.click();
        setHouseStationModal('bounty');
        return;
      }
      if (ent.kind === 'alchemy_bench') {
        sound.click();
        setHouseStationModal('alchemy');
        return;
      }
      if (ent.kind === 'bed_rest') {
        sound.heal();
        setPlayer((prev) => {
          const d = computeDerivedStats(prev);
          return { ...prev, hp: d.maxHp, mp: d.maxMp, maxHp: d.maxHp, maxMp: d.maxMp };
        });
        setStatusBanner('Você descansou no Arquivo Real! HP e MP 100% restaurados.');
        return;
      }
      if (ent.kind === 'puzzle' && ent.puzzleId) {
        if (player.story.puzzlesSolved.includes(ent.puzzleId)) {
          sound.click();
          setStatusBanner(`${ent.name} já foi resolvido e seus selos estão abertos!`);
          return;
        }
        sound.click();
        setActivePuzzle(buildPuzzleModal(ent.puzzleId, player));
        return;
      }
      if (ent.kind === 'npc_story' || ent.kind === 'lore_stone' || ent.kind === 'clue') {
        if (ent.storyId) {
          const dlg = buildStoryDialogue(ent.storyId, player);
          if (dlg) {
            sound.click();
            setActiveDialogue(dlg);
            return;
          }
        }
      }
      if (ent.kind === 'sign') {
        sound.click();
        setStatusBanner(ent.dialogue ?? 'Placa de madeira antiga.');
        return;
      }
      if (ent.kind === 'boss' || ent.kind === 'elite') {
        if (player.defeatedBosses.includes(ent.id)) return;
        if (isBossSealed(ent, player.defeatedBosses)) {
          sound.miss();
          setStatusBanner(
            ent.sealMessage ?? 'Um selo rúnico protege este chefe! Derrote primeiro o Guardião Elite da masmorra.'
          );
          return;
        }
        if (ent.enemyTemplateId) {
          startCombat(ent.enemyTemplateId, ent.id);
        }
        return;
      }
      if (ent.kind === 'chest' || ent.kind === 'shrine') {
        if (player.openedEntities.includes(ent.id)) {
          setStatusBanner(
            ent.kind === 'chest'
              ? 'Este baú já foi saqueado neste ciclo. Role um novo Presságio (d20) para renovar a masmorra.'
              : 'Este santuário já concedeu sua energia neste ciclo.'
          );
          return;
        }
        const statUsed: SkillAttribute = ent.checkStat ?? (ent.kind === 'chest' ? 'dex' : 'wis');
        const dc = Math.max(8, (ent.dc ?? zone.baseDC) + omen.dcMod);
        sound.click();
        setEventModal({
          entity: ent,
          phase: 'prompt',
          statUsed,
          dc,
        });
      }
    },
    [player, zone.baseDC, omen.dcMod, startCombat]
  );

  // Entity directly in front of hero (or orthogonally adjacent) — ONLY highlights [A], never reveals hidden monsters
  const facingEntity = useMemo(() => {
    const isInteractableVisible = (e: WorldEntity) => {
      const isMonster = e.kind === 'boss' || e.kind === 'elite';
      if (isMonster && (player.defeatedBosses.includes(e.id) || !player.story.flags.includes(`revealed_${e.id}`))) {
        return false;
      }
      return true;
    };
    const fx = player.x + (player.facing === 'right' ? 1 : player.facing === 'left' ? -1 : 0);
    const fy = player.y + (player.facing === 'down' ? 1 : player.facing === 'up' ? -1 : 0);
    const direct = zone.entities.find((e) => e.x === fx && e.y === fy && isInteractableVisible(e));
    if (direct) return direct;
    return (
      zone.entities.find(
        (e) =>
          Math.abs(e.x - player.x) + Math.abs(e.y - player.y) === 1 && isInteractableVisible(e)
      ) ?? null
    );
  }, [player.x, player.y, player.facing, player.defeatedBosses, player.story.flags, zone.entities]);

  const handleInteractAction = useCallback(() => {
    if (screen !== 'PLAYING' || townModal || eventModal || activeDialogue || activePuzzle) return;
    if (facingEntity) {
      interactWithEntity(facingEntity);
    } else {
      // Check all 8 adjacent tiles if not facing directly (skip hidden monsters so they only ambush on collision)
      const adj = zone.entities.find((e) => {
        const isMonster = e.kind === 'boss' || e.kind === 'elite';
        if (isMonster && (player.defeatedBosses.includes(e.id) || !player.story.flags.includes(`revealed_${e.id}`))) {
          return false;
        }
        return (
          Math.abs(e.x - player.x) <= 1 &&
          Math.abs(e.y - player.y) <= 1 &&
          !(e.x === player.x && e.y === player.y)
        );
      });
      if (adj) {
        interactWithEntity(adj);
      } else {
        setStatusBanner('Nada para interagir por perto. Aproxime-se de NPCs, pistas (?), enigmas (✦) ou baús.');
      }
    }
  }, [
    screen,
    townModal,
    eventModal,
    activeDialogue,
    activePuzzle,
    facingEntity,
    interactWithEntity,
    zone.entities,
    player.x,
    player.y,
    player.defeatedBosses,
    player.story.flags,
  ]);

  // --- 8-Way Grid Movement with Smooth Wall-Sliding, Portal Locks & Calm Encounter Pacing ---
  const movePlayer = useCallback(
    (dir: MoveDirection) => {
      if (screen !== 'PLAYING' || townModal || houseStationModal || eventModal || activeDialogue || activePuzzle) return;

      const dx = dir.includes('right') ? 1 : dir.includes('left') ? -1 : 0;
      const dy = dir.includes('down') ? 1 : dir.includes('up') ? -1 : 0;
      const facingDir: Direction =
        dir === 'up' || dir === 'down' || dir === 'left' || dir === 'right'
          ? dir
          : dx !== 0
          ? dx > 0
            ? 'right'
            : 'left'
          : dy > 0
          ? 'down'
          : 'up';

      const isWalkable = (tx: number, ty: number) =>
        tx >= 0 &&
        ty >= 0 &&
        tx < zone.width &&
        ty < zone.height &&
        !BLOCKING_TILES.has(zone.tiles[ty][tx]);

      const findEntityAt = (tx: number, ty: number) =>
        zone.entities.find(
          (e) =>
            e.x === tx &&
            e.y === ty &&
            !((e.kind === 'boss' || e.kind === 'elite') && player.defeatedBosses.includes(e.id))
        );

      let nx = player.x + dx;
      let ny = player.y + dy;

      // Diagonal corner check + graceful wall sliding so steering around trees/walls feels natural
      if (dx !== 0 && dy !== 0) {
        const diagPortal = zone.portals.find((pt) => pt.x === nx && pt.y === ny);
        const diagEntity = findEntityAt(nx, ny);
        const canCutCorner =
          isWalkable(nx, ny) &&
          (isWalkable(player.x + dx, player.y) || isWalkable(player.x, player.y + dy));

        if (!diagPortal && !diagEntity && !canCutCorner) {
          if (isWalkable(player.x + dx, player.y) && !findEntityAt(player.x + dx, player.y)) {
            nx = player.x + dx;
            ny = player.y;
          } else if (isWalkable(player.x, player.y + dy) && !findEntityAt(player.x, player.y + dy)) {
            nx = player.x;
            ny = player.y + dy;
          }
        }
      }

      if (nx < 0 || ny < 0 || nx >= zone.width || ny >= zone.height) {
        setPlayer((p) => ({ ...p, facing: facingDir }));
        return;
      }

      // Check portal + lock conditions (puzzle flags, fragments, investigation clues)
      const portal = zone.portals.find((pt) => pt.x === nx && pt.y === ny);
      if (portal) {
        const missingFlag =
          portal.requiredFlag && !player.story.flags.includes(portal.requiredFlag);
        const missingFrags =
          portal.requiredFragments && countFragments(player.story) < portal.requiredFragments;
        const missingClues =
          portal.requiredClues && player.story.clues.length < portal.requiredClues;

        if (missingFlag || missingFrags || missingClues) {
          sound.miss();
          setPlayer((p) => ({ ...p, facing: facingDir }));
          setStatusBanner(
            portal.lockedMessage ?? 'Este caminho está selado. Investigue enigmas e pistas da região!'
          );
          return;
        }
        enterZone(portal.targetZone, portal.targetX, portal.targetY);
        return;
      }

      // Monsters stay hidden until collided with and trigger ambush combat on collision;
      // NPCs, chests, clues, puzzles & shrines NEVER auto-interact — only on Gamepad [A]
      const entityAtTarget = findEntityAt(nx, ny);
      if (entityAtTarget) {
        if (entityAtTarget.kind === 'boss' || entityAtTarget.kind === 'elite') {
          if (isBossSealed(entityAtTarget, player.defeatedBosses)) {
            sound.miss();
            setPlayer((p) => ({ ...p, facing: facingDir }));
            setStatusBanner(
              entityAtTarget.sealMessage ??
                'Um selo rúnico protege este chefe! Derrote primeiro o Guardião Elite da masmorra.'
            );
            return;
          }
          const revealFlag = `revealed_${entityAtTarget.id}`;
          setPlayer((p) => ({
            ...p,
            facing: facingDir,
            story: p.story.flags.includes(revealFlag)
              ? p.story
              : { ...p.story, flags: [...p.story.flags, revealFlag] },
          }));
          setStatusBanner(`Emboscada! ${entityAtTarget.name} surgiu das sombras!`);
          interactWithEntity(entityAtTarget);
          return;
        }
        setPlayer((p) => ({ ...p, facing: facingDir }));
        setStatusBanner(`${entityAtTarget.name} — aperte [A] no controle para interagir.`);
        return;
      }

      // Check blocking terrain
      const targetTile = zone.tiles[ny][nx];
      if (BLOCKING_TILES.has(targetTile)) {
        setPlayer((p) => ({ ...p, facing: facingDir }));
        return;
      }

      // Check if stepping here entered a hidden/hostile monster's expanded contact range (with line-of-sight)
      const hostileMonster = findHostileMonsterInRange(
        zone,
        nx,
        ny,
        player.defeatedBosses,
        aggroCooldownRef.current
      );
      if (hostileMonster) {
        const revealFlag = `revealed_${hostileMonster.id}`;
        const wasHidden = !player.story.flags.includes(revealFlag);
        const faceMonster = getDirectionToward(
          nx,
          ny,
          hostileMonster.x,
          hostileMonster.y,
          facingDir
        );
        sound.step();
        setWalkStep((s) => (s + 1) % 4);
        setPlayer((prev) => ({
          ...prev,
          x: nx,
          y: ny,
          facing: faceMonster,
          story: prev.story.flags.includes(revealFlag)
            ? prev.story
            : { ...prev.story, flags: [...prev.story.flags, revealFlag] },
        }));
        setStatusBanner(
          wasHidden
            ? `Emboscada hostil! ${hostileMonster.name} detectou você e saltou das sombras!`
            : `${hostileMonster.name} percebeu sua aproximação e investiu contra você!`
        );
        interactWithEntity(hostileMonster);
        return;
      }

      // Commit move
      sound.step();
      setWalkStep((s) => (s + 1) % 4);
      setPlayer((prev) => ({
        ...prev,
        x: nx,
        y: ny,
        facing: facingDir,
      }));

      // Calm, organic random encounter pacing with grace steps (roads stay 100% safe!)
      if (zone.dangerTier > 0 && ENCOUNTER_TILES.has(targetTile)) {
        stepsSinceEncounterRef.current += 1;
        const steps = stepsSinceEncounterRef.current;

        if (steps >= zone.graceSteps) {
          const pityBoost = steps > 14 ? (steps - 14) * 0.016 : 0;
          const omenMult = omen.tier === 'cursed' ? 1.18 : omen.tier === 'blessed' ? 0.88 : 1.0;
          const effectiveRate = Math.min(0.24, zone.encounterRate * omenMult + pityBoost);
          const rollVal = Math.random();

          if (rollVal < effectiveRate) {
            const picked = pickWeightedEncounter(zone, omen.tier);
            if (picked) {
              startCombat(picked.id, undefined, picked.encounterRarity === 'rare');
              return;
            }
          }

          // Occasional environmental D&D Perception check (2.2% chance after grace steps)
          if (rollVal > 0.978) {
            const wisMod = getModifier(derived.totalAttributes.wis);
            const check = rollD20(omen.hasAdvantageOnChecks ? 'advantage' : 'normal');
            const dc = zone.baseDC + omen.dcMod;
            const total = check.result + wisMod;
            if (total >= dc) {
              const foundGold = Math.round((8 + zone.dangerTier * 7) * omen.goldMult);
              sound.loot();
              setPlayer((prev) => ({ ...prev, gold: prev.gold + foundGold }));
              setStatusBanner(
                `Percepção D&D (d20 [${check.result}] ${formatMod(wisMod)} = ${total} vs CD ${dc}): você achou ${foundGold} gp escondidos!`
              );
              appendDiceLog({
                category: 'check',
                summary: `Percepção bem-sucedida (+${foundGold} gp)`,
                detail: `d20 [${check.rolls.join('/')}] ${formatMod(wisMod)} SAB = ${total} vs CD ${dc}`,
                roll: check.result,
                critical: check.critical,
              });
            } else {
              const trapDmg = Math.max(2, rollDie(4) + zone.dangerTier * 2);
              sound.enemyHit();
              setPlayer((prev) => ({
                ...prev,
                hp: Math.max(1, prev.hp - trapDmg),
              }));
              setStatusBanner(
                `Armadilha no chão! Percepção falhou (d20 [${check.result}] ${formatMod(wisMod)} = ${total} vs CD ${dc}) — você sofreu ${trapDmg} de dano.`
              );
              appendDiceLog({
                category: 'check',
                summary: `Armadilha ativada (-${trapDmg} HP)`,
                detail: `Percepção d20 [${check.rolls.join('/')}] ${formatMod(wisMod)} = ${total} vs CD ${dc}`,
                roll: check.result,
                critical: check.critical,
              });
            }
          }
        }
      }
    },
    [
      screen,
      townModal,
      houseStationModal,
      eventModal,
      activeDialogue,
      activePuzzle,
      player.x,
      player.y,
      player.defeatedBosses,
      player.story,
      zone,
      omen,
      derived.totalAttributes.wis,
      enterZone,
      interactWithEntity,
      startCombat,
      appendDiceLog,
    ]
  );

  // Tap-on-tile handler supporting 8-way diagonal steps (never auto-interacts; use Gamepad [A])
  const handleTileTap = useCallback(
    (tx: number, ty: number) => {
      if (screen !== 'PLAYING' || townModal || houseStationModal || eventModal || activeDialogue || activePuzzle) return;
      const dx = tx - player.x;
      const dy = ty - player.y;
      if (dx === 0 && dy === 0) return;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (absX > 0 && absY > 0 && absX <= absY * 2 && absY <= absX * 2) {
        const vPart = dy > 0 ? 'down' : 'up';
        const hPart = dx > 0 ? 'right' : 'left';
        movePlayer(`${vPart}-${hPart}` as MoveDirection);
      } else if (absX >= absY) {
        movePlayer(dx > 0 ? 'right' : 'left');
      } else {
        movePlayer(dy > 0 ? 'down' : 'up');
      }
    },
    [
      screen,
      townModal,
      eventModal,
      activeDialogue,
      activePuzzle,
      player.x,
      player.y,
      movePlayer,
    ]
  );

  // Keyboard support (WASD / Arrows / QEZC diagonals / Space / Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'PLAYING' || townModal || eventModal || activeDialogue || activePuzzle) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const key = e.key.toLowerCase();
      if (key === 'arrowup' || key === 'w') {
        e.preventDefault();
        movePlayer('up');
      } else if (key === 'arrowdown' || key === 's') {
        e.preventDefault();
        movePlayer('down');
      } else if (key === 'arrowleft' || key === 'a') {
        e.preventDefault();
        movePlayer('left');
      } else if (key === 'arrowright' || key === 'd') {
        e.preventDefault();
        movePlayer('right');
      } else if (key === 'q') {
        e.preventDefault();
        movePlayer('up-left');
      } else if (key === 'e') {
        e.preventDefault();
        movePlayer('up-right');
      } else if (key === 'z') {
        e.preventDefault();
        movePlayer('down-left');
      } else if (key === 'c') {
        e.preventDefault();
        movePlayer('down-right');
      } else if (key === ' ' || key === 'enter') {
        e.preventDefault();
        handleInteractAction();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, townModal, eventModal, activeDialogue, activePuzzle, movePlayer, handleInteractAction]);

  // --- D&D Interactive Event Resolution (Chests & Shrines) ---
  const handleRollEventCheck = () => {
    if (!eventModal || eventModal.phase !== 'prompt') return;
    sound.dice();
    const statMod = getModifier(derived.totalAttributes[eventModal.statUsed]);
    const roll = rollD20(omen.hasAdvantageOnChecks ? 'advantage' : 'normal');
    const total = roll.result + statMod;
    const success = roll.critical === 'nat20' || (roll.critical !== 'nat1' && total >= eventModal.dc);

    let outcomeText = '';
    let rewardGold = 0;
    let rewardItem: LootItem | null = null;
    let damageTaken = 0;
    let blessingGranted: string | undefined;

    if (eventModal.entity.kind === 'chest') {
      if (success) {
        sound.loot();
        rewardGold = Math.round((25 + zone.dangerTier * 22) * omen.goldMult * (roll.critical === 'nat20' ? 1.5 : 1));
        rewardItem = generateProceduralLoot({
          level: Math.max(player.level, zone.dangerTier * 2),
          dangerTier: zone.dangerTier,
          lootQualityBonus: omen.lootQualityBonus + (roll.critical === 'nat20' ? 35 : 18) + (player.blessing?.lootBonus ?? 0),
          guaranteedMinRarity: roll.critical === 'nat20' ? 'rare' : 'uncommon',
        });
        outcomeText = `Você destrancou o ${eventModal.entity.name} com maestria! Encontrou ${rewardGold} gp e um equipamento procedural.`;
      } else {
        sound.enemyHit();
        damageTaken = Math.max(4, rollDice(1, 6).total + zone.dangerTier * 3);
        rewardGold = Math.round(10 * omen.goldMult);
        outcomeText = `A fechadura travou e disparou uma armadilha (-${damageTaken} HP)! Ainda assim você recuperou ${rewardGold} gp.`;
      }
    } else {
      // Shrine
      if (success) {
        sound.heal();
        blessingGranted = roll.critical === 'nat20' ? 'Aura dos Titãs' : 'Bênção Ancestral';
        const bonus = roll.critical === 'nat20' ? 3 : 2;
        outcomeText = `O santuário respondeu ao seu chamado! Vida e Mana restauradas parcialmente e você recebeu ${blessingGranted} (+${bonus} ATK, +${bonus} CA por 5 batalhas).`;
        setPlayer((prev) => ({
          ...prev,
          hp: Math.min(derived.maxHp, prev.hp + Math.round(derived.maxHp * 0.45)),
          mp: Math.min(derived.maxMp, prev.mp + Math.round(derived.maxMp * 0.45)),
          blessing: {
            name: blessingGranted!,
            atkBonus: bonus,
            acBonus: bonus,
            lootBonus: 15,
            turnsLeft: 5,
          },
        }));
      } else {
        sound.miss();
        damageTaken = Math.max(3, rollDie(6) + zone.dangerTier * 2);
        outcomeText = `A energia instável do altar repeliu sua mente (-${damageTaken} HP).`;
      }
    }

    setPlayer((prev) => ({
      ...prev,
      gold: prev.gold + rewardGold,
      hp: Math.max(1, prev.hp - damageTaken),
      inventory: rewardItem && prev.inventory.length < 24 ? [rewardItem, ...prev.inventory] : prev.inventory,
      openedEntities: prev.openedEntities.includes(eventModal.entity.id)
        ? prev.openedEntities
        : [...prev.openedEntities, eventModal.entity.id],
    }));

    appendDiceLog({
      category: 'check',
      summary: `${eventModal.entity.name}: ${success ? 'Sucesso' : 'Falha'}`,
      detail: `${ATTRIBUTE_LABELS[eventModal.statUsed].short} d20 [${roll.rolls.join('/')}] ${formatMod(statMod)} = ${total} vs CD ${eventModal.dc}`,
      roll: roll.result,
      critical: roll.critical,
    });

    setEventModal({
      ...eventModal,
      phase: 'result',
      rollResult: {
        raw: roll.rolls[0],
        secondRoll: roll.rolls[1],
        modifier: statMod,
        total,
        success,
        critical: roll.critical,
        outcomeText,
        rewardGold,
        rewardItem,
        damageTaken,
        blessingGranted,
      },
    });
  };

  // --- Combat Helpers ---
  const pushFloatingText = (
    current: FloatingText[],
    target: 'player' | 'enemy',
    text: string,
    tone: FloatingText['tone']
  ): FloatingText[] => {
    const next: FloatingText = { id: floatIdRef.current++, target, text, tone };
    return [...current.slice(-4), next];
  };

  const resolveVictory = useCallback(
    (enemy: ActiveEnemy, sourceEntityId?: string, finalText?: string, currentFloats: FloatingText[] = []) => {
      const xpGain = Math.round(enemy.xpReward * omen.xpMult);
      const baseGold =
        enemy.goldRange[0] +
        Math.floor(Math.random() * (enemy.goldRange[1] - enemy.goldRange[0] + 1));
      const goldGain = Math.round(baseGold * omen.goldMult);

      const shouldDropLoot =
        enemy.tier === 'boss' ||
        enemy.tier === 'elite' ||
        Math.random() < Math.min(0.95, enemy.lootChance + omen.lootQualityBonus / 200);

      let droppedItem: LootItem | null = null;
      if (shouldDropLoot) {
        const guaranteedMin =
          enemy.id === 'red_dragon'
            ? 'legendary'
            : enemy.tier === 'boss'
            ? 'epic'
            : enemy.tier === 'elite' || enemy.encounterRarity === 'rare'
            ? 'rare'
            : undefined;
        droppedItem = generateProceduralLoot({
          level: Math.max(player.level, enemy.level),
          dangerTier: zone.dangerTier,
          lootQualityBonus: omen.lootQualityBonus + (player.blessing?.lootBonus ?? 0),
          guaranteedMinRarity: guaranteedMin,
          enemyId: enemy.id,
          enemyName: enemy.name,
          encounterRarity: enemy.encounterRarity,
        });
      }

      const droppedMaterials = rollEnemyMaterialDrops(enemy);
      let leveledUp = false;
      let newLevel = player.level;

      setPlayer((prev) => {
        let nextXp = prev.xp + xpGain;
        let nextLv = prev.level;
        let nextXpReq = prev.xpToNext;
        let nextStatPts = prev.statPoints;

        while (nextXp >= nextXpReq) {
          nextXp -= nextXpReq;
          nextLv += 1;
          nextXpReq = xpRequiredForLevel(nextLv);
          nextStatPts += 2;
          leveledUp = true;
        }
        newLevel = nextLv;

        const nextBlessing =
          prev.blessing && prev.blessing.turnsLeft > 1
            ? { ...prev.blessing, turnsLeft: prev.blessing.turnsLeft - 1 }
            : null;

        const prevBestiary = prev.story.bestiary ?? {};
        const prevEntry = prevBestiary[enemy.id];
        const nextBestiary = {
          ...prevBestiary,
          [enemy.id]: {
            kills: (prevEntry?.kills ?? 0) + 1,
            bestDrop: droppedItem?.name ?? prevEntry?.bestDrop,
          },
        };

        const nextStory = {
          ...prev.story,
          fragments: {
            emerald: prev.story.fragments.emerald || enemy.id === 'alpha_wolf',
            sapphire: prev.story.fragments.sapphire || enemy.id === 'necromancer',
            ruby: prev.story.fragments.ruby || enemy.id === 'giant_spider',
          },
          bestiary: nextBestiary,
        };

        const updated: PlayerState = {
          ...prev,
          level: nextLv,
          xp: nextXp,
          xpToNext: nextXpReq,
          statPoints: nextStatPts,
          gold: prev.gold + goldGain,
          kills: prev.kills + 1,
          defeatedBosses:
            sourceEntityId && !prev.defeatedBosses.includes(sourceEntityId)
              ? [...prev.defeatedBosses, sourceEntityId]
              : prev.defeatedBosses,
          inventory:
            droppedItem && prev.inventory.length < 24
              ? [droppedItem, ...prev.inventory]
              : prev.inventory,
          materials: addMaterials(prev.materials, droppedMaterials),
          blessing: nextBlessing,
          story: nextStory,
        };

        const d = computeDerivedStats(updated);
        return {
          ...updated,
          maxHp: d.maxHp,
          maxMp: d.maxMp,
          hp: leveledUp ? d.maxHp : Math.min(d.maxHp, updated.hp),
          mp: leveledUp ? d.maxMp : Math.min(d.maxMp, updated.mp),
        };
      });

      if (leveledUp) {
        sound.levelUp();
      } else {
        sound.loot();
      }

      appendDiceLog({
        category: 'loot',
        summary: `Vitória vs ${enemy.name}`,
        detail: `+${xpGain} XP · +${goldGain} gp${droppedItem ? ` · Loot: ${droppedItem.name}` : ''}`,
      });

      setCombat((prev) =>
        prev
          ? {
              ...prev,
              enemy: { ...enemy, hp: 0 },
              turn: 'victory',
              animState: 'idle',
              lastActionText: finalText ?? `${enemy.name} foi derrotado!`,
              floatingTexts: currentFloats,
              rewards: {
                xp: xpGain,
                gold: goldGain,
                loot: droppedItem,
                materials: droppedMaterials,
                leveledUp,
                newLevel,
              },
            }
          : null
      );
    },
    [omen, player.level, player.blessing, zone.dangerTier, appendDiceLog]
  );

  // Schedule Enemy Turn cleanly after Player Action
  const scheduleEnemyTurn = useCallback(
    (snapshotCombat: CombatState, currentPlayerHp: number, currentPlayerMp: number) => {
      if (enemyTurnTimeoutRef.current !== null) {
        window.clearTimeout(enemyTurnTimeoutRef.current);
      }

      enemyTurnTimeoutRef.current = window.setTimeout(() => {
        setCombat((prev) => {
          if (!prev || prev.turn !== 'enemy') return prev;
          return { ...prev, animState: 'enemy_attack' };
        });

        let enemy = { ...snapshotCombat.enemy, status: { ...snapshotCombat.enemy.status } };
        let floats = [...snapshotCombat.floatingTexts];
        let dotDmg = 0;

        // Apply Burn, Bleed & Venom Poison DoT on Enemy at start of enemy turn
        if (enemy.status.burnTurns > 0) {
          const b = rollDie(6) + Math.floor(player.level / 2);
          dotDmg += b;
          enemy.status.burnTurns -= 1;
          floats = pushFloatingText(floats, 'enemy', `-${b} Fogo`, 'status');
        }
        if (enemy.status.bleedTurns > 0) {
          const bl = rollDie(6) + 2;
          dotDmg += bl;
          enemy.status.bleedTurns -= 1;
          floats = pushFloatingText(floats, 'enemy', `-${bl} Sangue`, 'status');
        }
        if (enemy.status.poisonTurns > 0) {
          const ps = rollDie(6) + Math.max(2, Math.floor(player.level * 0.8));
          dotDmg += ps;
          enemy.status.poisonTurns -= 1;
          floats = pushFloatingText(floats, 'enemy', `-${ps} Veneno`, 'status');
        }

        if (dotDmg > 0) {
          enemy.hp = Math.max(0, enemy.hp - dotDmg);
          if (enemy.hp <= 0) {
            resolveVictory(
              enemy,
              snapshotCombat.sourceEntityId,
              `${enemy.name} sucumbiu aos efeitos de dano contínuo!`,
              floats
            );
            return;
          }
        }

        // Boss Enrage Phase (<50% HP) makes weapon builds & defenses critical!
        const isEnraged = Boolean(enemy.enrageName && enemy.hp <= enemy.maxHp * 0.5);

        // Enemy attacks Player using D&D d20 vs Player AC
        const effectiveAC =
          derived.ac +
          (snapshotCombat.playerDefending ? 3 : 0) +
          (snapshotCombat.playerShieldTurns > 0 ? 4 : 0);

        const isSpecial = enemy.intent === 'special';
        const d20 = rollD20('normal');
        const totalAttack = d20.result + enemy.atkBonus + (isSpecial ? 1 : 0) + (isEnraged ? 2 : 0);
        const isHit = d20.critical === 'nat20' || (d20.critical !== 'nat1' && totalAttack >= effectiveAC);

        let nextPlayerHp = currentPlayerHp;
        let nextPoisonTurns = snapshotCombat.playerPoisonTurns;
        let actionSummary = '';

        if (isHit) {
          const baseRoll = rollDice(enemy.damageDice[0], enemy.damageDice[1]);
          let dmg = baseRoll.total + enemy.damageBonus + (isSpecial && enemy.specialEffect === 'heavy' ? 4 : 0);
          if (isEnraged) {
            dmg = Math.round(dmg * 1.25);
          }
          if (d20.critical === 'nat20') {
            dmg = Math.round(dmg * 1.65);
          }
          if (snapshotCombat.playerDefending) {
            dmg = Math.max(1, Math.floor(dmg * 0.65));
          }
          nextPlayerHp = Math.max(0, nextPlayerHp - dmg);
          sound.enemyHit();
          floats = pushFloatingText(
            floats,
            'player',
            d20.critical === 'nat20' ? `CRÍT -${dmg}` : `-${dmg}`,
            d20.critical === 'nat20' ? 'crit' : 'damage'
          );

          let extraNote = '';
          if (isSpecial && enemy.specialEffect === 'poison') {
            nextPoisonTurns = 2;
            extraNote = ' Você foi envenenado!';
          } else if (isSpecial && enemy.specialEffect === 'drain') {
            const healE = Math.max(3, Math.floor(dmg * 0.45));
            enemy.hp = Math.min(enemy.maxHp, enemy.hp + healE);
            floats = pushFloatingText(floats, 'enemy', `+${healE}`, 'heal');
            extraNote = ` ${enemy.name} drenou ${healE} HP!`;
          }

          const attackLabel = isEnraged
            ? `${enemy.enrageName}!`
            : isSpecial
            ? enemy.specialName
            : 'Ataque';
          actionSummary = `${enemy.name} usou ${attackLabel} (d20 [${d20.result}] + ${enemy.atkBonus + (isEnraged ? 2 : 0)} = ${totalAttack} vs CA ${effectiveAC}) e causou ${dmg} de dano!${extraNote}`;
          appendDiceLog({
            category: 'combat',
            summary: `${enemy.name} acertou (-${dmg} HP)`,
            detail: `d20 [${d20.result}] + ${enemy.atkBonus + (isEnraged ? 2 : 0)} = ${totalAttack} vs CA ${effectiveAC}`,
            roll: d20.result,
            critical: d20.critical,
          });
        } else {
          sound.miss();
          floats = pushFloatingText(floats, 'player', 'ESQUIVOU', 'miss');
          actionSummary = `${enemy.name} errou o golpe (d20 [${d20.result}] + ${enemy.atkBonus + (isEnraged ? 2 : 0)} = ${totalAttack} vs sua CA ${effectiveAC})!`;
          appendDiceLog({
            category: 'combat',
            summary: `Você desviou de ${enemy.name}`,
            detail: `d20 [${d20.result}] + ${enemy.atkBonus + (isEnraged ? 2 : 0)} = ${totalAttack} vs CA ${effectiveAC}`,
            roll: d20.result,
            critical: d20.critical,
          });
        }

        // Player poison tick
        if (nextPoisonTurns > 0 && nextPlayerHp > 0) {
          const pDmg = Math.max(2, 2 + zone.dangerTier);
          nextPlayerHp = Math.max(0, nextPlayerHp - pDmg);
          nextPoisonTurns -= 1;
          floats = pushFloatingText(floats, 'player', `-${pDmg} Veneno`, 'status');
        }

        // Tick down cooldowns & shield
        const nextCooldowns: Record<string, number> = {};
        for (const [k, v] of Object.entries(snapshotCombat.cooldowns)) {
          if (v > 1) nextCooldowns[k] = v - 1;
        }
        const nextShield = Math.max(0, snapshotCombat.playerShieldTurns - 1);

        // Next enemy intent (enraged bosses use specials more often!)
        enemy.intent = Math.random() < (isEnraged ? 0.56 : 0.38) ? 'special' : 'attack';

        setPlayer((p) => ({ ...p, hp: nextPlayerHp, mp: currentPlayerMp }));

        if (nextPlayerHp <= 0) {
          sound.defeat();
          setCombat((prev) =>
            prev
              ? {
                  ...prev,
                  enemy,
                  turn: 'defeat',
                  animState: 'player_hit',
                  lastActionText: actionSummary,
                  floatingTexts: floats,
                }
              : null
          );
          setScreen('GAME_OVER');
          return;
        }

        setCombat((prev) =>
          prev
            ? {
                ...prev,
                enemy,
                turn: 'player',
                round: prev.round + 1,
                playerDefending: false,
                playerShieldTurns: nextShield,
                playerPoisonTurns: nextPoisonTurns,
                cooldowns: nextCooldowns,
                animState: isHit ? 'player_hit' : 'idle',
                lastActionText: actionSummary,
                floatingTexts: floats,
              }
            : null
        );

        window.setTimeout(() => {
          setCombat((prev) => (prev ? { ...prev, animState: 'idle' } : null));
        }, 240);
      }, 620);
    },
    [derived.ac, player.level, zone.dangerTier, resolveVictory, appendDiceLog]
  );

  // --- Player Combat Actions ---
  const handleBasicAttack = () => {
    if (!combat || combat.turn !== 'player') return;

    const buildFx = evaluateWeaponBuildEffect(player.equipment.weapon, combat.enemy);
    const statMod = getModifier(derived.totalAttributes[derived.primaryStat]);
    const d20 = rollD20(combat.combo >= 3 ? 'advantage' : 'normal');
    const effAtkBonus = derived.atkBonus + buildFx.accuracyBonus;
    const total = d20.result + effAtkBonus;
    const isCrit = d20.result >= derived.critThreshold;
    const isHit = isCrit || (d20.critical !== 'nat1' && total >= combat.enemy.ac);

    let enemy = { ...combat.enemy, status: { ...combat.enemy.status } };
    let floats = [...combat.floatingTexts];
    let nextHp = player.hp;
    let nextMp = Math.min(derived.maxMp, player.mp + 3);
    let nextCombo = combat.combo;
    let msg = '';

    if (isHit) {
      const dmgRoll = rollDice(1, 8);
      let dmg = Math.max(2, dmgRoll.total + derived.weaponAtk + statMod);
      dmg = Math.max(2, Math.round(dmg * buildFx.damageMultiplier));
      if (isCrit) {
        dmg = Math.round(dmg * 1.85);
        sound.crit();
        floats = pushFloatingText(floats, 'enemy', `CRÍT -${dmg}!`, 'crit');
      } else {
        sound.slash();
        floats = pushFloatingText(floats, 'enemy', `-${dmg}`, 'damage');
      }

      if (buildFx.callout) {
        floats = pushFloatingText(floats, 'enemy', buildFx.callout, 'status');
      }
      if (buildFx.applyBurn) enemy.status.burnTurns = Math.max(enemy.status.burnTurns, 2);
      if (buildFx.applyPoison) enemy.status.poisonTurns = Math.max(enemy.status.poisonTurns, 3);
      if (buildFx.bonusMpRegen > 0) {
        nextMp = Math.min(derived.maxMp, nextMp + buildFx.bonusMpRegen);
      }

      enemy.hp = Math.max(0, enemy.hp - dmg);
      nextCombo = Math.min(3, combat.combo + 1);

      let stealNote = '';
      const totalStealPct = derived.lifeStealPct + Math.round(buildFx.bonusHealPct * 100);
      if (totalStealPct > 0) {
        const stolen = Math.max(1, Math.round((dmg * totalStealPct) / 100));
        nextHp = Math.min(derived.maxHp, nextHp + stolen);
        floats = pushFloatingText(floats, 'player', `+${stolen}`, 'heal');
        stealNote = ` (+${stolen} HP)`;
      }

      const fxNote = buildFx.callout ? ` [${buildFx.callout}]` : '';
      msg = `${isCrit ? 'CRÍTICO! ' : ''}Ataque acertou (d20 [${d20.rolls.join('/')}] ${formatMod(effAtkBonus)} = ${total} vs CA ${enemy.ac}) causando ${dmg} de dano!${fxNote}${stealNote}`;
      appendDiceLog({
        category: 'combat',
        summary: `${isCrit ? 'Crítico! ' : ''}Ataque: -${dmg} HP`,
        detail: `d20 [${d20.rolls.join('/')}] ${formatMod(effAtkBonus)} = ${total} vs CA ${enemy.ac}${fxNote}`,
        roll: d20.result,
        critical: isCrit ? 'nat20' : d20.critical,
      });
    } else {
      sound.miss();
      floats = pushFloatingText(floats, 'enemy', 'ERROU', 'miss');
      msg = `Seu golpe errou (d20 [${d20.rolls.join('/')}] ${formatMod(effAtkBonus)} = ${total} vs CA ${enemy.ac}).`;
      appendDiceLog({
        category: 'combat',
        summary: 'Ataque errou',
        detail: `d20 [${d20.rolls.join('/')}] ${formatMod(effAtkBonus)} = ${total} vs CA ${enemy.ac}`,
        roll: d20.result,
        critical: d20.critical,
      });
    }

    setPlayer((p) => ({ ...p, hp: nextHp, mp: nextMp }));

    if (enemy.hp <= 0) {
      resolveVictory(enemy, combat.sourceEntityId, msg, floats);
      return;
    }

    const updatedCombat: CombatState = {
      ...combat,
      enemy,
      turn: 'enemy',
      combo: nextCombo,
      animState: isHit ? 'player_attack' : 'idle',
      lastActionText: msg,
      floatingTexts: floats,
    };
    setCombat(updatedCombat);
    scheduleEnemyTurn(updatedCombat, nextHp, nextMp);
  };

  const handleUseSkill = (skill: SkillDefinition) => {
    if (!combat || combat.turn !== 'player') return;
    if (player.mp < skill.mpCost) return;
    if ((combat.cooldowns[skill.id] ?? 0) > 0) return;
    if (skill.comboRequired && combat.combo < skill.comboRequired) return;

    const nextMp = player.mp - skill.mpCost;
    let nextHp = player.hp;
    let nextCombo = skill.comboRequired ? 0 : Math.min(3, combat.combo + 1);
    let nextShield = combat.playerShieldTurns;
    let nextPoison = combat.playerPoisonTurns;
    let enemy = { ...combat.enemy, status: { ...combat.enemy.status } };
    let floats = [...combat.floatingTexts];
    const nextCooldowns = {
      ...combat.cooldowns,
      ...(skill.cooldown > 0 ? { [skill.id]: skill.cooldown + 1 } : {}),
    };

    const statMod = getModifier(derived.totalAttributes[skill.scalingStat]);
    let msg = '';
    let anim: CombatState['animState'] = 'player_attack';

    if (skill.type === 'heal') {
      const healRoll = rollDice(skill.diceCount, skill.diceSides);
      const amount = Math.max(8, healRoll.total + statMod * 2 + player.level * 2);
      nextHp = Math.min(derived.maxHp, nextHp + amount);
      if (skill.id === 'exura_san') nextPoison = 0;
      sound.heal();
      floats = pushFloatingText(floats, 'player', `+${amount} HP`, 'heal');
      msg = `"${skill.tibiaIncantation}!" ${skill.name} restaurou ${amount} de Vida!`;
      anim = 'idle';
    } else if (skill.type === 'buff') {
      nextShield = 3;
      sound.spell();
      floats = pushFloatingText(floats, 'player', '+4 CA', 'mana');
      msg = `"${skill.tibiaIncantation}!" ${skill.name} ativou barreira defensiva (+4 CA por 3 turnos).`;
      anim = 'idle';
    } else {
      // Offensive attack / spell — inherits equipped weapon's elemental build synergy!
      const buildFx = evaluateWeaponBuildEffect(player.equipment.weapon, enemy);
      const d20 = rollD20('normal');
      const hitTotal = d20.result + derived.atkBonus + 1 + buildFx.accuracyBonus;
      const isCrit = !skill.autoHit && d20.result >= derived.critThreshold;
      const isHit = skill.autoHit || isCrit || (d20.critical !== 'nat1' && hitTotal >= enemy.ac);

      if (isHit) {
        const dmgRoll = rollDice(skill.diceCount, skill.diceSides);
        let dmg =
          dmgRoll.total +
          (skill.comboRequired ? statMod * 2 : statMod) +
          Math.floor(derived.weaponAtk * 0.85) +
          (skill.bonusDamage ?? 0);
        dmg = Math.round(dmg * buildFx.damageMultiplier);
        if (isCrit) dmg = Math.round(dmg * 1.75);
        dmg = Math.max(4, dmg);

        enemy.hp = Math.max(0, enemy.hp - dmg);
        if (skill.statusEffect === 'burn' || buildFx.applyBurn) enemy.status.burnTurns = 2;
        if (skill.statusEffect === 'bleed') enemy.status.bleedTurns = 2;
        if (buildFx.applyPoison) enemy.status.poisonTurns = Math.max(enemy.status.poisonTurns, 3);

        if (isCrit) sound.crit();
        else if (skill.type === 'spell') sound.spell();
        else sound.slash();

        floats = pushFloatingText(
          floats,
          'enemy',
          isCrit ? `CRÍT -${dmg}!` : `-${dmg}`,
          isCrit ? 'crit' : 'damage'
        );
        if (buildFx.callout) {
          floats = pushFloatingText(floats, 'enemy', buildFx.callout, 'status');
        }

        const fxNote = buildFx.callout ? ` [${buildFx.callout}]` : '';
        msg = `"${skill.tibiaIncantation}!" ${skill.name} causou ${dmg} de dano${skill.autoHit ? ' garantido' : ''}!${fxNote}`;
        appendDiceLog({
          category: 'combat',
          summary: `${skill.name}: -${dmg} HP`,
          detail: skill.autoHit
            ? `Acerto garantido · ${skill.diceCount}d${skill.diceSides} [${dmgRoll.rolls.join('+')}]${fxNote}`
            : `d20 [${d20.result}] ${formatMod(derived.atkBonus + 1 + buildFx.accuracyBonus)} = ${hitTotal} vs CA ${enemy.ac}${fxNote}`,
          roll: skill.autoHit ? undefined : d20.result,
          critical: isCrit ? 'nat20' : undefined,
        });
      } else {
        sound.miss();
        floats = pushFloatingText(floats, 'enemy', 'ERROU', 'miss');
        msg = `"${skill.tibiaIncantation}!" ${skill.name} passou raspando (d20 [${d20.result}] + ${derived.atkBonus + 1 + buildFx.accuracyBonus} = ${hitTotal} vs CA ${enemy.ac}).`;
        anim = 'idle';
      }
    }

    setPlayer((p) => ({ ...p, hp: nextHp, mp: nextMp }));

    if (enemy.hp <= 0) {
      resolveVictory(enemy, combat.sourceEntityId, msg, floats);
      return;
    }

    const updatedCombat: CombatState = {
      ...combat,
      enemy,
      turn: 'enemy',
      combo: nextCombo,
      playerShieldTurns: nextShield,
      playerPoisonTurns: nextPoison,
      cooldowns: nextCooldowns,
      animState: anim,
      lastActionText: msg,
      floatingTexts: floats,
    };
    setCombat(updatedCombat);
    scheduleEnemyTurn(updatedCombat, nextHp, nextMp);
  };

  const handleUseConsumable = (
    itemType: 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote'
  ) => {
    if (!combat || combat.turn !== 'player') return;
    if (player.consumables[itemType] <= 0) return;

    let nextHp = player.hp;
    let nextMp = player.mp;
    let nextPoison = combat.playerPoisonTurns;
    let enemy = { ...combat.enemy };
    let floats = [...combat.floatingTexts];
    let msg = '';
    let anim: CombatState['animState'] = 'idle';

    if (itemType === 'healthPotion') {
      const heal = Math.round(derived.maxHp * 0.35) + 18;
      nextHp = Math.min(derived.maxHp, nextHp + heal);
      sound.heal();
      floats = pushFloatingText(floats, 'player', `+${heal} HP`, 'heal');
      msg = `Você bebeu uma Poção de Vida e recuperou ${heal} HP!`;
    } else if (itemType === 'manaPotion') {
      const mana = Math.round(derived.maxMp * 0.45) + 14;
      nextMp = Math.min(derived.maxMp, nextMp + mana);
      sound.spell();
      floats = pushFloatingText(floats, 'player', `+${mana} MP`, 'mana');
      msg = `Você bebeu uma Poção de Mana e recuperou ${mana} MP!`;
    } else if (itemType === 'antidote') {
      nextPoison = 0;
      nextHp = Math.min(derived.maxHp, nextHp + 12);
      sound.heal();
      floats = pushFloatingText(floats, 'player', 'Curado +12', 'heal');
      msg = 'Antídoto usado! Veneno removido e +12 HP restaurados.';
    } else {
      // Sudden Death Rune (Tibia iconic!)
      const sdRoll = rollDice(3, 10);
      const dmg = sdRoll.total + player.level * 2;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      sound.crit();
      anim = 'player_attack';
      floats = pushFloatingText(floats, 'enemy', `SD -${dmg}!`, 'crit');
      msg = `Runa Morte Súbita (SD) explodiu em ${enemy.name} causando ${dmg} de dano arcano garantido!`;
      appendDiceLog({
        category: 'combat',
        summary: `Runa SD: -${dmg} HP`,
        detail: `3d10 [${sdRoll.rolls.join('+')}] + ${player.level * 2}`,
      });
    }

    setPlayer((p) => ({
      ...p,
      hp: nextHp,
      mp: nextMp,
      consumables: {
        ...p.consumables,
        [itemType]: p.consumables[itemType] - 1,
      },
    }));

    if (enemy.hp <= 0) {
      resolveVictory(enemy, combat.sourceEntityId, msg, floats);
      return;
    }

    const updatedCombat: CombatState = {
      ...combat,
      enemy,
      turn: 'enemy',
      playerPoisonTurns: nextPoison,
      animState: anim,
      lastActionText: msg,
      floatingTexts: floats,
    };
    setCombat(updatedCombat);
    scheduleEnemyTurn(updatedCombat, nextHp, nextMp);
  };

  const handleDefend = () => {
    if (!combat || combat.turn !== 'player') return;
    sound.click();
    const nextMp = Math.min(derived.maxMp, player.mp + 5);
    const floats = pushFloatingText(combat.floatingTexts, 'player', 'DEF +3 CA', 'mana');
    const msg = 'Postura defensiva! +3 CA neste turno, dano reduzido e +5 MP recuperados.';
    setPlayer((p) => ({ ...p, mp: nextMp }));

    const updatedCombat: CombatState = {
      ...combat,
      turn: 'enemy',
      playerDefending: true,
      lastActionText: msg,
      floatingTexts: floats,
    };
    setCombat(updatedCombat);
    scheduleEnemyTurn(updatedCombat, player.hp, nextMp);
  };

  const handleFlee = () => {
    if (!combat || combat.turn !== 'player') return;
    sound.dice();
    const dexMod = getModifier(derived.totalAttributes.dex);
    const d20 = rollD20('normal');
    const dc = combat.enemy.tier === 'boss' ? 15 : 11;
    const total = d20.result + dexMod;

    appendDiceLog({
      category: 'check',
      summary: total >= dc ? 'Fuga bem-sucedida' : 'Fuga bloqueada',
      detail: `DES d20 [${d20.result}] ${formatMod(dexMod)} = ${total} vs CD ${dc}`,
      roll: d20.result,
      critical: d20.critical,
    });

    if (total >= dc || d20.critical === 'nat20') {
      stepsSinceEncounterRef.current = 0;
      if (combat.sourceEntityId) {
        aggroCooldownRef.current[combat.sourceEntityId] = Date.now() + 4500;
      }
      setCombat(null);
      setScreen('PLAYING');
      setStatusBanner(
        combat.sourceEntityId
          ? `Você escapou de ${combat.enemy.name} (${total} vs CD ${dc})! Afaste-se antes que ataque novamente.`
          : `Você escapou de ${combat.enemy.name} com um teste de Destreza (${total} vs CD ${dc})!`
      );
    } else {
      const floats = pushFloatingText(combat.floatingTexts, 'player', 'PRESO!', 'miss');
      const updatedCombat: CombatState = {
        ...combat,
        turn: 'enemy',
        lastActionText: `Falha ao fugir (d20 [${d20.result}] ${formatMod(dexMod)} = ${total} vs CD ${dc})! ${combat.enemy.name} contra-ataca!`,
        floatingTexts: floats,
      };
      setCombat(updatedCombat);
      scheduleEnemyTurn(updatedCombat, player.hp, player.mp);
    }
  };

  const handleFinishCombat = () => {
    sound.click();
    stepsSinceEncounterRef.current = 0;
    const defeatedId = combat?.enemy.id;
    setCombat(null);
    setScreen('PLAYING');
    if (defeatedId) {
      const bossStory = buildBossVictoryDialogue(defeatedId, player.name);
      if (bossStory) {
        setActiveDialogue(bossStory);
        setStatusBanner('Novo capítulo da história desbloqueado! Confira sua Crônica na aba Trama.');
        return;
      }
    }
    setStatusBanner('Batalha concluída! Confira novos itens na sua Mochila.');
  };

  // --- Interactive Story Dialogue Engine ---
  const commitNodeRewards = (nodeId: string, dlg: ActiveDialogue) => {
    const node = dlg.nodes[nodeId];
    if (!node) return;
    if (!node.grantFlag && !node.journalEntry && !node.grantClue) return;
    setPlayer((prev) => {
      const nextFlags =
        node.grantFlag && !prev.story.flags.includes(node.grantFlag)
          ? [...prev.story.flags, node.grantFlag]
          : prev.story.flags;
      const nextJournal =
        node.journalEntry && !prev.story.journal.some((j) => j.id === node.journalEntry!.id)
          ? [node.journalEntry, ...prev.story.journal]
          : prev.story.journal;
      const prevClues = prev.story.clues ?? [];
      const nextClues =
        node.grantClue && !prevClues.some((c) => c.id === node.grantClue!.id)
          ? [node.grantClue, ...prevClues]
          : prevClues;
      return {
        ...prev,
        story: {
          ...prev.story,
          flags: nextFlags,
          journal: nextJournal,
          clues: nextClues,
        },
      };
    });
  };

  const handleSolvePuzzle = (modal: ActivePuzzleModal) => {
    sound.levelUp();
    setPlayer((prev) => {
      const nextFlags = prev.story.flags.includes(modal.rewardFlag)
        ? prev.story.flags
        : [...prev.story.flags, modal.rewardFlag];
      const prevSolved = prev.story.puzzlesSolved ?? [];
      const nextSolved = prevSolved.includes(modal.puzzleId)
        ? prevSolved
        : [...prevSolved, modal.puzzleId];
      const prevClues = prev.story.clues ?? [];
      const nextClues =
        modal.grantClue && !prevClues.some((c) => c.id === modal.grantClue!.id)
          ? [modal.grantClue, ...prevClues]
          : prevClues;
      const journalId = `solved_${modal.puzzleId}`;
      const nextJournal = prev.story.journal.some((j) => j.id === journalId)
        ? prev.story.journal
        : [
            {
              id: journalId,
              title: `Enigma Resolvido: ${modal.title}`,
              text: modal.rewardText,
            },
            ...prev.story.journal,
          ];
      return {
        ...prev,
        gold: prev.gold + (modal.rewardGold ?? 0),
        story: {
          ...prev.story,
          flags: nextFlags,
          puzzlesSolved: nextSolved,
          clues: nextClues,
          journal: nextJournal,
        },
      };
    });
    setStatusBanner(`Enigma resolvido! ${modal.rewardText}`);
    appendDiceLog({
      category: 'system',
      summary: `Enigma: ${modal.title}`,
      detail: `Resolvido!${modal.rewardGold ? ` +${modal.rewardGold} gp` : ''}`,
    });
  };

  const handleDialogueAdvance = () => {
    if (!activeDialogue) return;
    const node = activeDialogue.nodes[activeDialogue.currentNodeId];
    if (!node) {
      setActiveDialogue(null);
      return;
    }
    sound.click();
    commitNodeRewards(node.id, activeDialogue);
    if (node.nextNodeId && activeDialogue.nodes[node.nextNodeId]) {
      setActiveDialogue({
        ...activeDialogue,
        currentNodeId: node.nextNodeId,
        lastCheckFeedback: undefined,
      });
    } else {
      setActiveDialogue(null);
    }
  };

  const handleDialogueChoice = (choice: DialogueChoice) => {
    if (!activeDialogue) return;
    const currentNode = activeDialogue.nodes[activeDialogue.currentNodeId];
    if (currentNode) {
      commitNodeRewards(currentNode.id, activeDialogue);
    }

    // Apply direct choice effects (gold, consumables, blessings, flags, traits, clues, endings)
    if (
      choice.grantFlag ||
      choice.grantTrait ||
      choice.grantClue ||
      choice.grantGold ||
      choice.costGold ||
      choice.grantItem ||
      choice.grantBlessing ||
      choice.completeEnding
    ) {
      setPlayer((prev) => {
        const nextFlags = [...prev.story.flags];
        if (choice.grantFlag && !nextFlags.includes(choice.grantFlag)) {
          nextFlags.push(choice.grantFlag);
        }
        if (choice.completeEnding && !nextFlags.includes(choice.completeEnding.flag)) {
          nextFlags.push(choice.completeEnding.flag);
        }
        const nextConsumables = { ...prev.consumables };
        if (choice.grantItem) {
          nextConsumables[choice.grantItem] += 1;
        }
        const prevTraits = prev.story.traits ?? { valor: 0, astucia: 0, compaixao: 0 };
        const nextTraits = choice.grantTrait
          ? { ...prevTraits, [choice.grantTrait]: prevTraits[choice.grantTrait] + 1 }
          : prevTraits;
        const prevClues = prev.story.clues ?? [];
        const nextClues =
          choice.grantClue && !prevClues.some((c) => c.id === choice.grantClue!.id)
            ? [choice.grantClue, ...prevClues]
            : prevClues;

        return {
          ...prev,
          gold: Math.max(0, prev.gold + (choice.grantGold ?? 0) - (choice.costGold ?? 0)),
          consumables: nextConsumables,
          blessing: choice.grantBlessing ?? prev.blessing,
          story: {
            ...prev.story,
            flags: nextFlags,
            traits: nextTraits,
            clues: nextClues,
            endingTitle: choice.completeEnding?.title ?? prev.story.endingTitle,
          },
        };
      });
      if (choice.grantBlessing || choice.completeEnding) sound.levelUp();
      else if (choice.grantGold || choice.grantItem || choice.grantClue) sound.loot();
      else sound.click();
    }

    // Handle D&D Skill Check choice
    if (choice.check) {
      sound.dice();
      const mod = getModifier(derived.totalAttributes[choice.check.stat]);
      const roll = rollD20('normal');
      const total = roll.result + mod;
      const success = roll.critical === 'nat20' || (roll.critical !== 'nat1' && total >= choice.check.dc);

      appendDiceLog({
        category: 'check',
        summary: `Diálogo (${ATTRIBUTE_LABELS[choice.check.stat].short}): ${success ? 'Sucesso' : 'Falha'}`,
        detail: `d20 [${roll.result}] ${formatMod(mod)} = ${total} vs CD ${choice.check.dc}`,
        roll: roll.result,
        critical: roll.critical,
      });

      const targetId = success ? choice.check.successNodeId : choice.check.failNodeId;
      setActiveDialogue({
        ...activeDialogue,
        currentNodeId: targetId,
        lastCheckFeedback: {
          stat: choice.check.stat,
          raw: roll.result,
          mod,
          total,
          dc: choice.check.dc,
          success,
        },
      });
      return;
    }

    if (choice.startBossBattle) {
      setActiveDialogue(null);
      startCombat(choice.startBossBattle.templateId, choice.startBossBattle.entityId);
      return;
    }

    if (choice.nextNodeId && activeDialogue.nodes[choice.nextNodeId]) {
      setActiveDialogue({
        ...activeDialogue,
        currentNodeId: choice.nextNodeId,
        lastCheckFeedback: undefined,
      });
    } else {
      setActiveDialogue(null);
    }
  };

  // --- Quick Heal Outside Combat ---
  const handleQuickHealOutside = () => {
    if (screen !== 'PLAYING' || player.consumables.healthPotion <= 0) return;
    if (player.hp >= derived.maxHp) {
      setStatusBanner('Sua vida já está completa.');
      return;
    }
    const heal = Math.round(derived.maxHp * 0.35) + 18;
    sound.heal();
    setPlayer((p) => ({
      ...p,
      hp: Math.min(derived.maxHp, p.hp + heal),
      consumables: { ...p.consumables, healthPotion: p.consumables.healthPotion - 1 },
    }));
    setStatusBanner(`Poção de Vida usada (+${heal} HP).`);
  };

  // --- Character & Inventory Management ---
  const handleAllocateStat = (stat: SkillAttribute) => {
    if (player.statPoints <= 0) return;
    sound.click();
    setPlayer((prev) => {
      const next: PlayerState = {
        ...prev,
        statPoints: prev.statPoints - 1,
        attributes: {
          ...prev.attributes,
          [stat]: prev.attributes[stat] + 1,
        },
      };
      const d = computeDerivedStats(next);
      return {
        ...next,
        maxHp: d.maxHp,
        maxMp: d.maxMp,
        hp: Math.min(d.maxHp, next.hp + (stat === 'con' ? 4 : 0)),
        mp: Math.min(d.maxMp, next.mp + (stat === 'int' ? 3 : 0)),
      };
    });
  };

  const handleEquipItem = (item: LootItem) => {
    if (screen === 'COMBAT') return;
    sound.click();
    setPlayer((prev) => {
      const currentlyEquipped = prev.equipment[item.slot];
      const nextInventory = prev.inventory.filter((i) => i.id !== item.id);
      if (currentlyEquipped) {
        nextInventory.unshift(currentlyEquipped);
      }
      const nextPlayer: PlayerState = {
        ...prev,
        equipment: {
          ...prev.equipment,
          [item.slot]: item,
        },
        inventory: nextInventory,
      };
      const d = computeDerivedStats(nextPlayer);
      return {
        ...nextPlayer,
        maxHp: d.maxHp,
        maxMp: d.maxMp,
        hp: Math.min(d.maxHp, nextPlayer.hp),
        mp: Math.min(d.maxMp, nextPlayer.mp),
      };
    });
    setStatusBanner(`Equipado: ${item.name}.`);
  };

  const handleUnequipSlot = (slot: EquipmentSlot) => {
    if (screen === 'COMBAT') return;
    const current = player.equipment[slot];
    if (!current || player.inventory.length >= 24) return;
    sound.click();
    setPlayer((prev) => {
      const nextPlayer: PlayerState = {
        ...prev,
        equipment: { ...prev.equipment, [slot]: null },
        inventory: [current, ...prev.inventory],
      };
      const d = computeDerivedStats(nextPlayer);
      return {
        ...nextPlayer,
        maxHp: d.maxHp,
        maxMp: d.maxMp,
        hp: Math.min(d.maxHp, nextPlayer.hp),
        mp: Math.min(d.maxMp, nextPlayer.mp),
      };
    });
  };

  const handleDiscardItem = (itemId: string) => {
    sound.click();
    setPlayer((prev) => ({
      ...prev,
      inventory: prev.inventory.filter((i) => i.id !== itemId),
    }));
  };

  // --- Town Services ---
  const handleHealFree = () => {
    sound.heal();
    setPlayer((p) => ({ ...p, hp: derived.maxHp, mp: derived.maxMp }));
    setStatusBanner('A Sacerdotisa Lyra restaurou totalmente sua Vida e Mana!');
  };

  const handleBuyBlessing = () => {
    if (player.gold < 45) return;
    sound.levelUp();
    setPlayer((p) => ({
      ...p,
      gold: p.gold - 45,
      blessing: {
        name: 'Bênção de Thaisgard',
        atkBonus: 2,
        acBonus: 2,
        lootBonus: 15,
        turnsLeft: 5,
      },
    }));
    setStatusBanner('Você recebeu a Bênção de Thaisgard por 5 batalhas!');
  };

  const handleBuyConsumable = (
    item: 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote',
    cost: number
  ) => {
    if (player.gold < cost) return;
    sound.loot();
    setPlayer((p) => ({
      ...p,
      gold: p.gold - cost,
      consumables: { ...p.consumables, [item]: p.consumables[item] + 1 },
    }));
  };

  const handleBuyMysteryGear = () => {
    if (player.gold < 75 || player.inventory.length >= 24) return;
    const forged = generateProceduralLoot({
      level: player.level,
      dangerTier: Math.max(1, Math.min(4, Math.ceil(player.level / 2))),
      lootQualityBonus: 22,
      guaranteedMinRarity: 'uncommon',
    });
    sound.levelUp();
    setPlayer((p) => ({
      ...p,
      gold: p.gold - 75,
      inventory: [forged, ...p.inventory],
    }));
    setStatusBanner(`Forjado na bigorna: ${forged.name}!`);
    appendDiceLog({
      category: 'loot',
      summary: `Forja: ${forged.name}`,
      detail: `Equipamento procedural criado por 75 gp.`,
    });
  };

  const handleSellItem = (itemId: string) => {
    const target = player.inventory.find((i) => i.id === itemId);
    if (!target) return;
    sound.loot();
    setPlayer((p) => ({
      ...p,
      gold: p.gold + target.value,
      inventory: p.inventory.filter((i) => i.id !== itemId),
    }));
  };

  const handleSellAllCommon = () => {
    const commons = player.inventory.filter((i) => i.rarity === 'common');
    if (commons.length === 0) return;
    const totalGold = commons.reduce((sum, item) => sum + item.value, 0);
    sound.loot();
    setPlayer((p) => ({
      ...p,
      gold: p.gold + totalGold,
      inventory: p.inventory.filter((i) => i.rarity !== 'common'),
    }));
    setStatusBanner(`Vendidos ${commons.length} itens comuns por +${totalGold} gp.`);
  };

  // --- Game Lifecycle (Multi-Slot 3-Player Saves) ---
  const handleStartNewGame = (slotIndex: number, name: string, vocation: VocationId) => {
    if (enemyTurnTimeoutRef.current !== null) {
      window.clearTimeout(enemyTurnTimeoutRef.current);
    }
    const fresh = createNewPlayer(name, vocation);
    const startOmen = rollZoneOmen(ZONES.vila.name, true);
    stepsSinceEncounterRef.current = 0;
    setActiveSlot(slotIndex);
    setPlayer(fresh);
    setOmen(startOmen);
    setCombat(null);
    setTownModal(null);
    setEventModal(null);
    setActivePuzzle(null);
    setDiceLog([
      {
        id: logIdRef.current++,
        timestamp: nowTimeStr(),
        category: 'system',
        summary: `Slot ${slotIndex + 1} · ${fresh.name} (${VOCATIONS[vocation].name})`,
        detail: 'Explore 8 regiões interligadas, investigue pistas e desvende enigmas antigos.',
      },
    ]);
    setStatusBanner(`Bem-vindo, ${fresh.name}! Fale com o Capitão Aldric na praça para iniciar a trama da Coroa Partida.`);
    sound.levelUp();
    setScreen('PLAYING');
    setActiveDialogue(buildIntroDialogue(fresh.name));
  };

  const handleContinueSlot = (slotIndex: number) => {
    const chosen = saveSlots[slotIndex];
    if (!chosen) return;
    sound.click();
    stepsSinceEncounterRef.current = 0;
    setActiveSlot(slotIndex);
    setPlayer(chosen.player);
    setOmen(chosen.omen);
    setCombat(null);
    setTownModal(null);
    setEventModal(null);
    setActivePuzzle(null);
    setActiveDialogue(null);
    setScreen('PLAYING');
    setStatusBanner(`Slot ${slotIndex + 1} · De volta à ${ZONES[chosen.player.zone].name}!`);
  };

  const handleDeleteSlot = (slotIndex: number) => {
    sound.miss();
    setSaveSlots((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      persistSaveSlots(next, activeSlot);
      return next;
    });
  };

  const handleRespawnTown = () => {
    sound.heal();
    const penalty = Math.floor(player.gold * 0.15);
    const safeOmen = rollZoneOmen(ZONES.vila.name, true);
    stepsSinceEncounterRef.current = 0;
    setOmen(safeOmen);
    setCombat(null);
    setPlayer((p) => ({
      ...p,
      zone: 'vila',
      x: 4,
      y: 6,
      facing: 'down',
      hp: derived.maxHp,
      mp: derived.maxMp,
      gold: Math.max(0, p.gold - penalty),
    }));
    setScreen('PLAYING');
    setStatusBanner('Você acordou no Templo de Thaisgard com Vida e Mana restauradas.');
  };

  if (screen === 'TITLE_MENU') {
    return (
      <TitleScreen
        saveSlots={saveSlots.map((slot, idx) =>
          slot
            ? {
                slotIndex: idx,
                name: slot.player.name,
                level: slot.player.level,
                vocation: slot.player.vocation,
                zoneName: ZONES[slot.player.zone].name,
                gold: slot.player.gold,
                savedAt: slot.savedAt,
              }
            : null
        )}
        onStartNewGame={handleStartNewGame}
        onContinueSlot={handleContinueSlot}
        onDeleteSlot={handleDeleteSlot}
      />
    );
  }

  const hpPct = Math.max(0, Math.min(100, Math.round((player.hp / derived.maxHp) * 100)));
  const mpPct = Math.max(0, Math.min(100, Math.round((player.mp / derived.maxMp) * 100)));

  const quest = getCurrentQuestObjective(player.story);

  const interactLabel = facingEntity
    ? facingEntity.kind === 'npc_healer'
      ? 'A · Templo'
      : facingEntity.kind === 'npc_merchant'
      ? 'A · Forja'
      : facingEntity.kind === 'npc_story'
      ? 'A · Conversar'
      : facingEntity.kind === 'clue'
      ? 'A · Investigar'
      : facingEntity.kind === 'puzzle'
      ? 'A · Enigma'
      : facingEntity.kind === 'lore_stone'
      ? 'A · Ler Estela'
      : facingEntity.kind === 'chest'
      ? 'A · Abrir Baú'
      : facingEntity.kind === 'shrine'
      ? 'A · Santuário'
      : facingEntity.kind === 'boss' || facingEntity.kind === 'elite'
      ? 'A · Desafiar'
      : 'A · Ler Placa'
    : 'A · Interagir';

  const interactShortLabel = facingEntity
    ? facingEntity.kind === 'npc_healer'
      ? 'TEMPLO'
      : facingEntity.kind === 'npc_merchant'
      ? 'FORJA'
      : facingEntity.kind === 'npc_story'
      ? 'FALAR'
      : facingEntity.kind === 'clue'
      ? 'PISTA'
      : facingEntity.kind === 'puzzle'
      ? 'ENIGMA'
      : facingEntity.kind === 'lore_stone'
      ? 'LER'
      : facingEntity.kind === 'chest'
      ? 'BAÚ'
      : facingEntity.kind === 'shrine'
      ? 'ALTAR'
      : facingEntity.kind === 'boss' || facingEntity.kind === 'elite'
      ? 'LUTAR'
      : 'LER'
    : 'AÇÃO';

  const openMobileTab = (tab: SideTab) => {
    sound.click();
    setSideTab(tab);
    setMobileSheetOpen(true);
  };

  const crownCount =
    (player.story.fragments.emerald ? 1 : 0) +
    (player.story.fragments.sapphire ? 1 : 0) +
    (player.story.fragments.ruby ? 1 : 0);

  // --- Unified Gamepad Combat Navigation & Actions ---
  const isCombatScreen = screen === 'COMBAT' && Boolean(combat);
  const isCombatPlayerTurn = Boolean(combat && combat.turn === 'player');
  const isCombatVictory = Boolean(combat && combat.turn === 'victory');
  const currentVocSkills = VOCATIONS[player.vocation].skills;

  const handleCombatAnalog = (dir: MoveDirection) => {
    if (!combat || combat.turn !== 'player' || combatMenuMode === 'root') return;
    const count = combatMenuMode === 'skills' ? Math.min(4, currentVocSkills.length) : COMBAT_CONSUMABLES.length;
    if (count <= 0) return;
    setCombatCursor((prev) => {
      let row = Math.floor(prev / 2);
      let col = prev % 2;
      if (dir.includes('left')) col = col === 0 ? 1 : 0;
      if (dir.includes('right')) col = col === 1 ? 0 : 1;
      if (dir.includes('up')) row = row === 0 ? 1 : 0;
      if (dir.includes('down')) row = row === 1 ? 0 : 1;
      const next = row * 2 + col;
      return next < count ? next : prev;
    });
  };

  const handleConfirmCombatCursor = () => {
    if (!combat || combat.turn !== 'player') return;
    if (combatMenuMode === 'skills') {
      const skill = currentVocSkills[combatCursor];
      if (!skill) return;
      const cd = combat.cooldowns[skill.id] ?? 0;
      const lacksMp = player.mp < skill.mpCost;
      const lacksCombo = (skill.comboRequired ?? 0) > combat.combo;
      if (cd > 0 || lacksMp || lacksCombo) {
        sound.miss();
        return;
      }
      setCombatMenuMode('root');
      handleUseSkill(skill);
    } else if (combatMenuMode === 'items') {
      const item = COMBAT_CONSUMABLES[combatCursor];
      if (!item) return;
      if (player.consumables[item.key] <= 0) {
        sound.miss();
        return;
      }
      setCombatMenuMode('root');
      handleUseConsumable(item.key);
    }
  };

  const handleSelectSkillDirect = (skill: SkillDefinition, index: number) => {
    setCombatCursor(index);
    if (!combat || combat.turn !== 'player') return;
    const cd = combat.cooldowns[skill.id] ?? 0;
    const lacksMp = player.mp < skill.mpCost;
    const lacksCombo = (skill.comboRequired ?? 0) > combat.combo;
    if (cd > 0 || lacksMp || lacksCombo) {
      sound.miss();
      return;
    }
    setCombatMenuMode('root');
    handleUseSkill(skill);
  };

  const handleSelectConsumableDirect = (key: CombatConsumableKey, index: number) => {
    setCombatCursor(index);
    if (!combat || combat.turn !== 'player') return;
    if (player.consumables[key] <= 0) {
      sound.miss();
      return;
    }
    setCombatMenuMode('root');
    handleUseConsumable(key);
  };

  const activeAnalogHandler = isCombatScreen ? handleCombatAnalog : movePlayer;

  const gamepadActions: GamepadActionMap = isCombatScreen
    ? isCombatVictory
      ? {
          a: {
            label: 'SEGUIR',
            onPress: () => {
              setCombatMenuMode('root');
              setCombatCursor(0);
              handleFinishCombat();
            },
            highlight: true,
          },
          b: { label: '—', onPress: () => {}, disabled: true },
          x: { label: '—', onPress: () => {}, disabled: true },
          y: { label: '—', onPress: () => {}, disabled: true },
          select: { label: 'SELECT · DADOS', onPress: () => openMobileTab('dice') },
          start: { label: 'START · TRAMA', onPress: () => openMobileTab('map') },
        }
      : combatMenuMode === 'root'
      ? {
          a: {
            label: 'ATACAR',
            onPress: handleBasicAttack,
            disabled: !isCombatPlayerTurn,
            highlight: isCombatPlayerTurn,
          },
          x: {
            label: 'MAGIAS',
            onPress: () => {
              sound.click();
              setCombatCursor(0);
              setCombatMenuMode('skills');
            },
            disabled: !isCombatPlayerTurn,
          },
          y: {
            label: 'DEFEND',
            onPress: handleDefend,
            disabled: !isCombatPlayerTurn,
          },
          b: {
            label: 'ITENS',
            onPress: () => {
              sound.click();
              setCombatCursor(0);
              setCombatMenuMode('items');
            },
            disabled: !isCombatPlayerTurn,
          },
          select: {
            label: 'SELECT · FUGIR',
            onPress: handleFlee,
            disabled: !isCombatPlayerTurn,
          },
          start: {
            label: 'START · DADOS',
            onPress: () => openMobileTab('dice'),
          },
        }
      : {
          a: {
            label: 'USAR',
            onPress: handleConfirmCombatCursor,
            disabled: !isCombatPlayerTurn,
            highlight: isCombatPlayerTurn,
          },
          b: {
            label: 'VOLTAR',
            onPress: () => {
              sound.click();
              setCombatMenuMode('root');
            },
            highlight: true,
          },
          x: {
            label: 'MAGIAS',
            onPress: () => {
              sound.click();
              setCombatCursor(0);
              setCombatMenuMode('skills');
            },
            disabled: !isCombatPlayerTurn,
            highlight: combatMenuMode === 'skills',
          },
          y: {
            label: 'ITENS',
            onPress: () => {
              sound.click();
              setCombatCursor(0);
              setCombatMenuMode('items');
            },
            disabled: !isCombatPlayerTurn,
            highlight: combatMenuMode === 'items',
          },
          select: {
            label: 'SELECT · FUGIR',
            onPress: () => {
              setCombatMenuMode('root');
              handleFlee();
            },
            disabled: !isCombatPlayerTurn,
          },
          start: {
            label: 'START · DADOS',
            onPress: () => openMobileTab('dice'),
          },
        }
    : {
        a: {
          label: interactShortLabel,
          onPress: handleInteractAction,
          highlight: Boolean(facingEntity),
        },
        b: {
          label: `HP×${player.consumables.healthPotion}`,
          onPress: handleQuickHealOutside,
          disabled: player.consumables.healthPotion <= 0,
        },
        x: {
          label: zone.dangerTier === 0 ? 'DADOS' : 'd20',
          onPress: () => (zone.dangerTier === 0 ? openMobileTab('dice') : handleRerollOmen()),
        },
        y: {
          label: 'PISTAS',
          onPress: () => openMobileTab('map'),
        },
        select: {
          label: 'SELECT · DADOS',
          onPress: () => openMobileTab('dice'),
        },
        start: {
          label: 'START · TRAMA',
          onPress: () => openMobileTab('map'),
        },
      };

  return (
    <div
      className={
        isLandscapeHandheld
          ? 'h-[100dvh] w-full overflow-hidden bg-[#10131a] text-slate-100 flex flex-col'
          : 'min-h-screen w-full bg-[#10131a] text-slate-100 flex flex-col'
      }
    >
      <OfflineIndicator />

      {/* Compact Single-Row Top Bar */}
      <header
        className={`w-full border-b border-slate-800/90 bg-[#131722] shrink-0 ${
          isLandscapeHandheld ? 'px-2.5 py-1.5' : 'px-3 sm:px-5 py-2.5'
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand + Zone */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span
              className={`font-bold text-amber-400 whitespace-nowrap shrink-0 ${
                isLandscapeHandheld ? 'text-[11px]' : 'text-xs sm:text-sm'
              }`}
              style={{ fontFamily: 'var(--font-pixel)' }}
            >
              Thaisgard
            </span>
            <span className={`${isLandscapeHandheld ? 'inline' : 'hidden sm:inline'} text-slate-600`} aria-hidden="true">·</span>
            <span
              className={`${
                isLandscapeHandheld ? 'inline text-xs' : 'hidden sm:inline text-xs sm:text-sm'
              } font-medium text-slate-200 truncate`}
            >
              {zone.name}
            </span>
            {isLandscapeHandheld && (
              <span className="hidden md:inline text-[11px] font-mono text-slate-400 truncate">
                d20 [{omen.roll}] {omen.title}
              </span>
            )}
          </div>

          {/* Live Compact Vitals */}
          <div className="flex items-center gap-2 sm:gap-3.5 font-mono tabular-nums text-xs shrink-0">
            <div className="flex items-center gap-1">
              <span className="text-rose-400 font-bold">HP</span>
              <span className="text-slate-100">
                {player.hp}/{derived.maxHp}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-sky-400 font-bold">MP</span>
              <span className="text-slate-100">
                {player.mp}/{derived.maxMp}
              </span>
            </div>
            <span className={`${isLandscapeHandheld ? 'inline' : 'hidden md:inline'} text-amber-400 font-bold`}>
              {player.gold}gp
            </span>
            <span className={`${isLandscapeHandheld ? 'inline' : 'hidden md:inline'} text-emerald-400 font-bold`}>
              Nv.{player.level}
            </span>
          </div>

          {/* Utility Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={toggleLandscapeMode}
              title={isLandscapeHandheld ? 'Voltar ao modo vertical' : 'Jogar deitado (modo Game Boy Advance)'}
              aria-label={isLandscapeHandheld ? 'Mudar para modo em pé' : 'Mudar para modo deitado'}
              className={`lg:hidden ${
                isLandscapeHandheld ? 'min-h-[36px] px-2' : 'min-h-[40px] px-2.5'
              } rounded-lg border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                isLandscapeHandheld
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-[#1b2130] hover:bg-[#242c3f] border-slate-700/80 text-slate-200'
              }`}
            >
              <Smartphone className={`w-3.5 h-3.5 shrink-0 transition-transform ${isLandscapeHandheld ? '' : 'rotate-90'}`} />
              <span>{isLandscapeHandheld ? 'Em pé' : 'Deitado'}</span>
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Ativar som' : 'Silenciar som'}
              className={`${
                isLandscapeHandheld ? 'min-w-[36px] min-h-[36px]' : 'min-w-[40px] min-h-[40px]'
              } rounded-lg bg-[#1b2130] hover:bg-[#242c3f] border border-slate-700/80 text-slate-200 flex items-center justify-center cursor-pointer transition-colors`}
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
            </button>
            <button
              type="button"
              onClick={() => setScreen('TITLE_MENU')}
              aria-label="Voltar ao menu inicial"
              className={`${
                isLandscapeHandheld ? 'min-w-[36px] min-h-[36px] px-2' : 'min-w-[40px] min-h-[40px] px-2.5'
              } rounded-lg bg-[#1b2130] hover:bg-[#242c3f] border border-slate-700/80 text-slate-200 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors`}
            >
              <Home className="w-4 h-4" />
              {!isLandscapeHandheld && <span className="hidden sm:inline">Menu</span>}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace: Landscape GBA Console OR Portrait/Desktop Layout */}
      {isLandscapeHandheld ? (
        <main className="flex-1 min-h-0 w-full flex items-center justify-between gap-2 px-2 py-1.5 overflow-hidden">
          {/* Left Grip: L Shoulder + Floating Lower-Left Analog Stick + SELECT */}
          <LandscapeLeftGrip
            onMove={activeAnalogHandler}
            onOpenTab={openMobileTab}
            selectSpec={gamepadActions.select}
            analogStepMs={isCombatScreen ? 220 : undefined}
            statPoints={player.statPoints}
          />

          {/* Center Pixel Viewport: World Map OR Gamepad-Driven Battle Arena */}
          <section className="flex-1 h-full min-w-0 flex flex-col items-center justify-center gap-1">
            {isCombatScreen && combat ? (
              <BattleScene
                player={player}
                combat={combat}
                zoneId={player.zone}
                omen={omen}
                compactLandscape
                menuMode={combatMenuMode}
                cursorIndex={combatCursor}
                onSelectSkillDirect={handleSelectSkillDirect}
                onSelectConsumableDirect={handleSelectConsumableDirect}
                onFinishCombat={() => {
                  setCombatMenuMode('root');
                  setCombatCursor(0);
                  handleFinishCombat();
                }}
              />
            ) : (
              <>
                <div className="flex-1 min-h-0 w-full flex items-center justify-center">
                  <WorldCanvas
                    zone={zone}
                    player={player}
                    walkStep={walkStep}
                    fitHeight
                    onTileTap={handleTileTap}
                  />
                </div>
                <div className="w-full max-w-[540px] flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-[#151a24] border border-slate-800 text-[11px] shrink-0">
                  <span className="text-slate-200 truncate">{statusBanner}</span>
                  <button
                    type="button"
                    onClick={() => openMobileTab('map')}
                    className="font-mono text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Coroa {crownCount}/3
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Right Grip: R Shoulder + Unified ABXY Diamond + START */}
          <LandscapeRightGrip
            onOpenTab={openMobileTab}
            actions={gamepadActions}
            bagCount={player.inventory.length}
          />
        </main>
      ) : (
        <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 py-3 sm:py-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-4 lg:gap-5 items-start">
          {/* Left / Primary Game Viewport Column */}
          <section className="flex flex-col gap-3 min-w-0">
            {/* Mobile Zone & Vitals Visual Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#151a24] border border-slate-800">
              <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="text-sm font-bold text-slate-100 truncate">{zone.name}</h1>
                    <span className="text-xs font-mono text-slate-400 shrink-0">{zone.recommendedLevel}</span>
                  </div>
                  <p className="text-xs text-slate-400 truncate">
                    Presságio d20 [{omen.roll}]:{' '}
                    <span
                      className={
                        omen.tier === 'cursed'
                          ? 'text-rose-400 font-semibold'
                          : omen.tier === 'blessed'
                          ? 'text-emerald-400 font-semibold'
                          : omen.tier === 'hostile'
                          ? 'text-amber-300 font-semibold'
                          : 'text-slate-200 font-medium'
                      }
                    >
                      {omen.title}
                    </span>
                  </p>
                </div>
                <span className="sm:hidden font-mono text-xs font-bold text-amber-400 shrink-0">
                  Nv.{player.level} · {player.gold} gp
                </span>
              </div>

              {/* Mini HP/MP progress strips for quick glance during exploration */}
              {screen === 'PLAYING' && (
                <div className="grid grid-cols-2 gap-2 sm:w-52 shrink-0">
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden" title={`HP ${hpPct}%`}>
                    <div className="h-full bg-rose-500 transition-all" style={{ width: `${hpPct}%` }} />
                  </div>
                  <div className="h-2 bg-slate-800 rounded-full overflow-hidden" title={`MP ${mpPct}%`}>
                    <div className="h-full bg-sky-500 transition-all" style={{ width: `${mpPct}%` }} />
                  </div>
                </div>
              )}
            </div>

            {/* Active Story Objective Strip */}
            {screen === 'PLAYING' && (
              <button
                type="button"
                onClick={() => openMobileTab('map')}
                className="w-full px-3.5 py-2 rounded-xl bg-[#141a26] hover:bg-[#1a2233] border border-amber-500/30 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-amber-400">
                    <span>{quest.actLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-400 truncate">{quest.targetZone}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                    {quest.title}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-300 shrink-0 tabular-nums">
                  Coroa {crownCount}/3
                </span>
              </button>
            )}

            {/* Primary Canvas OR Gamepad-Driven Battle Scene */}
            {isCombatScreen && combat ? (
              <BattleScene
                player={player}
                combat={combat}
                zoneId={player.zone}
                omen={omen}
                menuMode={combatMenuMode}
                cursorIndex={combatCursor}
                onSelectSkillDirect={handleSelectSkillDirect}
                onSelectConsumableDirect={handleSelectConsumableDirect}
                onFinishCombat={() => {
                  setCombatMenuMode('root');
                  setCombatCursor(0);
                  handleFinishCombat();
                }}
              />
            ) : (
              <>
                <WorldCanvas
                  zone={zone}
                  player={player}
                  walkStep={walkStep}
                  onTileTap={handleTileTap}
                />

                {/* Classic RPG Message Strip */}
                <div className="px-3.5 py-2.5 rounded-xl bg-[#151a24] border border-slate-800 text-xs sm:text-sm text-slate-200 flex items-center justify-between gap-3">
                  <span className="leading-snug">{statusBanner}</span>
                  {zone.dangerTier > 0 && (
                    <button
                      type="button"
                      onClick={handleRerollOmen}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1e2535] hover:bg-[#273045] border border-slate-700 text-amber-300 text-xs font-semibold shrink-0 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Dices className="w-3.5 h-3.5" />
                      <span>Rolar d20 Ambiente</span>
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Unified Handheld Gamepad Deck (Always active in Exploration AND Combat!) */}
            <div className="lg:hidden">
              <TouchControls
                onMove={activeAnalogHandler}
                onOpenTab={openMobileTab}
                actions={gamepadActions}
                analogStepMs={isCombatScreen ? 220 : undefined}
                statPoints={player.statPoints}
                bagCount={player.inventory.length}
              />
            </div>

            {/* Desktop Gamepad Deck / Keyboard Bar */}
            {isCombatScreen ? (
              <div className="hidden lg:block">
                <TouchControls
                  onMove={activeAnalogHandler}
                  onOpenTab={openMobileTab}
                  actions={gamepadActions}
                  analogStepMs={220}
                  statPoints={player.statPoints}
                  bagCount={player.inventory.length}
                />
              </div>
            ) : (
              <div className="hidden lg:flex items-center justify-between gap-4 px-4 py-2.5 rounded-xl bg-[#141822] border border-slate-800/80 text-xs text-slate-400">
                <div className="flex items-center gap-3">
                  <span>Mover: <strong className="text-slate-200 font-mono">WASD / Setas</strong> (QEZC diagonais)</span>
                  <span aria-hidden="true">·</span>
                  <span>Ação: <strong className="text-slate-200 font-mono">Espaço / Enter</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  {facingEntity && (
                    <button
                      type="button"
                      onClick={handleInteractAction}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {interactLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleQuickHealOutside}
                    disabled={player.consumables.healthPotion <= 0}
                    className="px-3 py-1.5 rounded-lg bg-[#1e2535] hover:bg-[#273045] disabled:opacity-40 border border-slate-700 text-rose-300 font-semibold text-xs cursor-pointer transition-colors whitespace-nowrap"
                  >
                    Poção HP ({player.consumables.healthPotion})
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Desktop Persistent Right HUD Column */}
          <aside className="hidden lg:block h-[calc(100vh-104px)] sticky top-4">
            <SidePanel
              activeTab={sideTab}
              onTabChange={setSideTab}
              player={player}
              omen={omen}
              diceLog={diceLog}
              inCombat={screen === 'COMBAT'}
              onAllocateStat={handleAllocateStat}
              onEquipItem={handleEquipItem}
              onUnequipSlot={handleUnequipSlot}
              onDiscardItem={handleDiscardItem}
              onTeleportTown={() => enterZone('vila', 13, 11)}
              onRerollOmen={handleRerollOmen}
            />
          </aside>
        </main>
      )}

      {/* Mobile Sheet / Landscape Side Drawer for Hero / Backpack / Dice / Story */}
      {mobileSheetOpen && (
        <div
          className={`fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex ${
            isLandscapeHandheld ? 'justify-end' : 'lg:hidden flex-col justify-end'
          }`}
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className={
              isLandscapeHandheld
                ? 'w-full max-w-md h-full bg-[#151a24] rounded-l-2xl border-l border-slate-700 flex flex-col overflow-hidden shadow-2xl'
                : 'w-full h-[84vh] bg-[#151a24] rounded-t-3xl border-t border-slate-700 flex flex-col overflow-hidden shadow-2xl'
            }
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 shrink-0">
              {!isLandscapeHandheld && <div className="w-10 h-1.5 rounded-full bg-slate-700" />}
              <span className="text-xs font-semibold text-slate-300">Painel do Aventureiro</span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Fechar painel"
                className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-800 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <SidePanel
                activeTab={sideTab}
                onTabChange={setSideTab}
                player={player}
                omen={omen}
                diceLog={diceLog}
                inCombat={screen === 'COMBAT'}
                onAllocateStat={handleAllocateStat}
                onEquipItem={handleEquipItem}
                onUnequipSlot={handleUnequipSlot}
                onDiscardItem={handleDiscardItem}
                onTeleportTown={() => {
                  setMobileSheetOpen(false);
                  enterZone('vila', 13, 11);
                }}
                onRerollOmen={() => {
                  setMobileSheetOpen(false);
                  handleRerollOmen();
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Town NPC Modal */}
      {townModal && (
        <TownModal
          mode={townModal}
          player={player}
          onClose={() => setTownModal(null)}
          onHealFree={handleHealFree}
          onBuyBlessing={handleBuyBlessing}
          onBuyConsumable={handleBuyConsumable}
          onBuyMysteryGear={handleBuyMysteryGear}
          onSellItem={handleSellItem}
          onSellAllCommon={handleSellAllCommon}
        />
      )}

      {/* House Crafting Stations: Forge Builds / Tavern Bounties / Archive Alchemy */}
      {houseStationModal && (
        <ForgeModal
          mode={houseStationModal}
          player={player}
          onClose={() => setHouseStationModal(null)}
          onCraftRecipe={(recipe: ForgeRecipe) => {
            if (player.gold < recipe.goldCost || !hasMaterials(player.materials, recipe.materials)) return;
            sound.loot();
            const craftedItem: LootItem = {
              ...recipe.item,
              id: `forged_${recipe.id}_${Date.now()}`,
            };
            setPlayer((prev) => {
              const prevEquipped = prev.equipment[craftedItem.slot];
              const nextInv = prevEquipped
                ? [prevEquipped, ...prev.inventory].slice(0, 24)
                : prev.inventory;
              const updated: PlayerState = {
                ...prev,
                gold: prev.gold - recipe.goldCost,
                materials: spendMaterials(prev.materials, recipe.materials),
                equipment: { ...prev.equipment, [craftedItem.slot]: craftedItem },
                inventory: nextInv,
              };
              const d = computeDerivedStats(updated);
              return {
                ...updated,
                maxHp: d.maxHp,
                maxMp: d.maxMp,
                hp: Math.min(d.maxHp, updated.hp),
                mp: Math.min(d.maxMp, updated.mp),
              };
            });
            setStatusBanner(`Forjado e equipado: ${craftedItem.name}!`);
          }}
          onUpgradeSlot={(slot: EquipmentSlot) => {
            const current = player.equipment[slot];
            if (!current) return;
            const plan = getUpgradePlan(current);
            if (!plan || player.gold < plan.goldCost || !hasMaterials(player.materials, plan.materials)) return;
            sound.levelUp();
            const upgraded = applyItemUpgrade(current, plan);
            setPlayer((prev) => {
              const updated: PlayerState = {
                ...prev,
                gold: prev.gold - plan.goldCost,
                materials: spendMaterials(prev.materials, plan.materials),
                equipment: { ...prev.equipment, [slot]: upgraded },
              };
              const d = computeDerivedStats(updated);
              return {
                ...updated,
                maxHp: d.maxHp,
                maxMp: d.maxMp,
                hp: Math.min(d.maxHp, updated.hp),
                mp: Math.min(d.maxMp, updated.mp),
              };
            });
            setStatusBanner(`Têmpera concluída! ${upgraded.name} está mais letal.`);
          }}
          onInfuseRune={(rune: RuneInfusion) => {
            const current = player.equipment.weapon;
            if (!current || player.gold < rune.goldCost || !hasMaterials(player.materials, rune.materials)) return;
            sound.spell();
            const infused = applyRuneInfusion(current, rune);
            setPlayer((prev) => ({
              ...prev,
              gold: prev.gold - rune.goldCost,
              materials: spendMaterials(prev.materials, rune.materials),
              equipment: { ...prev.equipment, weapon: infused },
            }));
            setStatusBanner(
              `${infused.name} encantada com ${ELEMENT_META[rune.element].label}!`
            );
          }}
          onCraftAlchemy={(recipe: AlchemyRecipe) => {
            if (player.gold < recipe.goldCost || !hasMaterials(player.materials, recipe.materials)) return;
            sound.heal();
            setPlayer((prev) => ({
              ...prev,
              gold: prev.gold - recipe.goldCost,
              materials: spendMaterials(prev.materials, recipe.materials),
              consumables: {
                ...prev.consumables,
                [recipe.consumableKey]: prev.consumables[recipe.consumableKey] + recipe.quantity,
              },
            }));
            setStatusBanner(`Alquimia concluída: ${recipe.name} adicionadas à mochila!`);
          }}
          onClaimContract={(contract: HuntContract) => {
            if ((player.bountiesClaimed ?? []).includes(contract.id)) return;
            if (getContractProgress(player, contract) < contract.targetKills) return;
            sound.levelUp();
            setPlayer((prev) => {
              let nextXp = prev.xp + contract.rewardXp;
              let nextLv = prev.level;
              let nextXpReq = prev.xpToNext;
              let nextStatPts = prev.statPoints;
              let leveled = false;
              while (nextXp >= nextXpReq) {
                nextXp -= nextXpReq;
                nextLv += 1;
                nextXpReq = xpRequiredForLevel(nextLv);
                nextStatPts += 2;
                leveled = true;
              }
              const updated: PlayerState = {
                ...prev,
                level: nextLv,
                xp: nextXp,
                xpToNext: nextXpReq,
                statPoints: nextStatPts,
                gold: prev.gold + contract.rewardGold,
                materials: addMaterials(prev.materials, contract.rewardMaterials),
                bountiesClaimed: [...(prev.bountiesClaimed ?? []), contract.id],
              };
              const d = computeDerivedStats(updated);
              return {
                ...updated,
                maxHp: d.maxHp,
                maxMp: d.maxMp,
                hp: leveled ? d.maxHp : Math.min(d.maxHp, updated.hp),
                mp: leveled ? d.maxMp : Math.min(d.maxMp, updated.mp),
              };
            });
            setStatusBanner(
              `Contrato "${contract.title}" resgatado! +${contract.rewardGold} gp, +${contract.rewardXp} XP e materiais raros!`
            );
          }}
        />
      )}

      {/* D&D Chest / Shrine Interactive Roll Modal */}
      {eventModal && (
        <DndEventModal
          modal={eventModal}
          player={player}
          omen={omen}
          onRollCheck={handleRollEventCheck}
          onClose={() => setEventModal(null)}
        />
      )}

      {/* Interactive Investigation & Sequence Puzzle Modal */}
      {activePuzzle && (
        <PuzzleModal
          modal={activePuzzle}
          onSolve={handleSolvePuzzle}
          onClose={() => setActivePuzzle(null)}
        />
      )}

      {/* Interactive Story Dialogue Box (GBC Style) */}
      {activeDialogue && (
        <DialogueBox
          dialogue={activeDialogue}
          player={player}
          onAdvance={handleDialogueAdvance}
          onChoose={handleDialogueChoice}
        />
      )}

      {/* Defeat / Temple Rescue Modal */}
      {screen === 'GAME_OVER' && (
        <DefeatModal
          player={player}
          onRespawnTown={handleRespawnTown}
          onNewGame={() => {
            setCombat(null);
            setScreen('TITLE_MENU');
          }}
        />
      )}
    </div>
  );
}
