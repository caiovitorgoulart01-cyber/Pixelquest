import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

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
} from '../src/types/game';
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
} from '../src/engine/dnd';
import { createStarterEquipment, generateProceduralLoot } from '../src/engine/loot';
import {
  BLOCKING_TILES,
  ENCOUNTER_TILES,
  ENEMIES,
  ZONES,
  findHostileMonsterInRange,
  getDirectionToward,
  isBossSealed,
  pickWeightedEncounter,
} from '../src/engine/world';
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
} from '../src/engine/crafting';
import {
  buildBossVictoryDialogue,
  buildIntroDialogue,
  buildPuzzleModal,
  buildStoryDialogue,
  countFragments,
  createInitialStory,
  getCurrentQuestObjective,
} from '../src/engine/story';

import { nativeFeedback } from './src/nativeFeedback';
import { COLORS, OMEN_COLORS } from './src/theme';
import { TitleScreenNative } from './src/components/TitleScreenNative';
import { prunePixelCaches } from './src/components/PixelCanvas';
import { STEP_DURATION_MS, WorldMapView } from './src/components/WorldMapView';
import {
  GamepadDeck,
  LandscapeLeftGripNative,
  LandscapeRightGripNative,
  type GamepadActionMap,
  type SheetTab,
} from './src/components/GamepadDeck';
import {
  BattleSceneNative,
  COMBAT_CONSUMABLES,
  type CombatConsumableKey,
  type CombatMenuMode,
} from './src/components/BattleSceneNative';
import {
  DialogueModalNative,
  PuzzleModalNative,
} from './src/components/DialogueAndPuzzleModals';
import {
  DefeatModalNative,
  DndEventModalNative,
  TownModalNative,
} from './src/components/GameModalsNative';
import { ForgeModalNative } from './src/components/ForgeModalNative';
import { AdventurerSheetNative } from './src/components/AdventurerSheetNative';
import { DebugOverlayModal } from './src/components/DebugOverlayModal';
import {
  buildDebugReport,
  getDebugSnapshot,
  loadPersistedDebugLogs,
  logCrumb,
  logError,
  subscribeDebugLogs,
} from './src/debugLogger';

const SAVE_KEY = 'thaisgard_native_save_v2';
const DEBUG_KEY = 'thaisgard_debug_logs_v1';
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

function normalizeNativeBundle(raw: unknown): SavedBundle | null {
  try {
    const parsed = raw as SavedBundle;
    if (!parsed?.player?.name || !parsed?.player?.zone || !ZONES[parsed.player.zone]) {
      return null;
    }
    const baseStory = createInitialStory();
    parsed.player.story = {
      ...baseStory,
      ...(parsed.player.story ?? {}),
      flags: Array.isArray(parsed.player.story?.flags) ? parsed.player.story.flags : [],
      traits: parsed.player.story?.traits ?? baseStory.traits,
      clues: Array.isArray(parsed.player.story?.clues) ? parsed.player.story.clues : [],
      puzzlesSolved: Array.isArray(parsed.player.story?.puzzlesSolved)
        ? parsed.player.story.puzzlesSolved
        : [],
      bestiary: parsed.player.story?.bestiary ?? {},
    };
    return parsed;
  } catch {
    return null;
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
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function deltaToMoveDir(dx: number, dy: number): MoveDirection {
  if (dx > 0 && dy > 0) return 'down-right';
  if (dx > 0 && dy < 0) return 'up-right';
  if (dx < 0 && dy > 0) return 'down-left';
  if (dx < 0 && dy < 0) return 'up-left';
  if (dx > 0) return 'right';
  if (dx < 0) return 'left';
  if (dy > 0) return 'down';
  return 'up';
}

/**
 * Lightweight 8-way BFS pathfinder for smooth tap-to-walk navigation around walls/water.
 * Allows ending on an entity or portal tile so tapping an NPC, chest, or exit walks up and interacts.
 */
function findWalkPath(
  zone: (typeof ZONES)[ZoneId],
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  defeatedBosses: string[]
): MoveDirection[] {
  if (startX === goalX && startY === goalY) return [];
  if (goalX < 0 || goalY < 0 || goalX >= zone.width || goalY >= zone.height) return [];

  const isTileBlocked = (tx: number, ty: number) =>
    tx < 0 ||
    ty < 0 ||
    tx >= zone.width ||
    ty >= zone.height ||
    BLOCKING_TILES.has(zone.tiles[ty][tx]);

  const hasSolidEntity = (tx: number, ty: number) =>
    zone.entities.some(
      (e) =>
        e.x === tx &&
        e.y === ty &&
        !((e.kind === 'boss' || e.kind === 'elite') && defeatedBosses.includes(e.id))
    );

  const key = (x: number, y: number) => y * zone.width + x;
  const visited = new Uint8Array(zone.width * zone.height);
  const parent = new Int32Array(zone.width * zone.height).fill(-1);

  const startKey = key(startX, startY);
  const goalKey = key(goalX, goalY);
  const queue: number[] = [startKey];
  visited[startKey] = 1;

  // Prefer cardinal directions slightly ahead of diagonals for natural RPG routing
  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];

  let found = false;
  let head = 0;
  let expanded = 0;

  while (head < queue.length && expanded < 420) {
    const cur = queue[head++];
    expanded++;
    if (cur === goalKey) {
      found = true;
      break;
    }
    const cx = cur % zone.width;
    const cy = Math.floor(cur / zone.width);

    for (let i = 0; i < dirs.length; i++) {
      const [dx, dy] = dirs[i];
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= zone.width || ny >= zone.height) continue;

      const nk = key(nx, ny);
      if (visited[nk]) continue;

      const isGoal = nk === goalKey;
      if (!isGoal) {
        if (isTileBlocked(nx, ny) || hasSolidEntity(nx, ny)) continue;
      } else if (isTileBlocked(nx, ny) && !hasSolidEntity(nx, ny)) {
        continue;
      }

      // Prevent diagonal corner clipping through two solid corners
      if (dx !== 0 && dy !== 0) {
        if (isTileBlocked(cx + dx, cy) && isTileBlocked(cx, cy + dy)) continue;
      }

      visited[nk] = 1;
      parent[nk] = cur;
      queue.push(nk);
    }
  }

  if (!found) return [];

  const steps: MoveDirection[] = [];
  let trace = goalKey;
  while (trace !== startKey && trace !== -1 && steps.length < 28) {
    const prev = parent[trace];
    if (prev === -1) break;
    const tx = trace % zone.width;
    const ty = Math.floor(trace / zone.width);
    const px = prev % zone.width;
    const py = Math.floor(prev / zone.width);
    steps.push(deltaToMoveDir(tx - px, ty - py));
    trace = prev;
  }

  return steps.reverse();
}

function ThaisgardNativeGame() {
  const dims = useWindowDimensions();
  const isLandscape = dims.width > dims.height && dims.height < 580;

  const [saveSlots, setSaveSlots] = useState<(SavedBundle | null)[]>([null, null, null]);
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [player, setPlayer] = useState<PlayerState>(() =>
    createNewPlayer('Aventureiro', 'knight')
  );
  const [omen, setOmen] = useState<ZoneOmen>(() =>
    rollZoneOmen(ZONES.vila.name, true)
  );
  const [walkStep, setWalkStep] = useState(0);
  const [statusBanner, setStatusBanner] = useState(
    'Bem-vindo à Vila de Thaisgard! Fale com o Capitão Aldric na praça.'
  );
  const [combat, setCombat] = useState<CombatState | null>(null);
  const [townModal, setTownModal] = useState<'healer' | 'merchant' | null>(null);
  const [houseStationModal, setHouseStationModal] = useState<
    'forge' | 'bounty' | 'alchemy' | null
  >(null);
  const [eventModal, setEventModal] = useState<ActiveEventModal | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<ActivePuzzleModal | null>(null);
  const [activeDialogue, setActiveDialogue] = useState<ActiveDialogue | null>(null);
  const [diceLog, setDiceLog] = useState<DiceRollEntry[]>([]);
  const [sheetTab, setSheetTab] = useState<SheetTab>('hero');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tapTarget, setTapTarget] = useState<{ x: number; y: number } | null>(null);
  const [combatMenuMode, setCombatMenuMode] = useState<CombatMenuMode>('root');
  const [combatCursor, setCombatCursor] = useState(0);
  const [debugOpen, setDebugOpen] = useState(false);
  const [debugErrorCount, setDebugErrorCount] = useState(0);

  const floatIdRef = useRef(1);
  const logIdRef = useRef(1);
  const stepsSinceEncounterRef = useRef(0);
  const aggroCooldownRef = useRef<Record<string, number>>({});
  const enemyTurnTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveSlotsRef = useRef<(SavedBundle | null)[]>([null, null, null]);
  const activeSlotRef = useRef<number>(0);
  const lastStepAtRef = useRef(0);
  const autoWalkQueueRef = useRef<MoveDirection[]>([]);
  const autoWalkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleWalkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const zone = ZONES[player.zone];
  const derived = useMemo(() => computeDerivedStats(player), [player]);

  const cancelAutoWalk = useCallback(() => {
    autoWalkQueueRef.current = [];
    if (autoWalkTimerRef.current) {
      clearTimeout(autoWalkTimerRef.current);
      autoWalkTimerRef.current = null;
    }
    setTapTarget(null);
  }, []);

  // Load persisted debug logs + 3-slot save store & preserve debug logs during cleanup
  useEffect(() => {
    loadPersistedDebugLogs().catch(() => {});
    setDebugErrorCount(getDebugSnapshot().errorCount);
    const unsubDebug = subscribeDebugLogs(() => {
      setDebugErrorCount(getDebugSnapshot().errorCount);
    });

    AsyncStorage.getAllKeys()
      .then((keys) => {
        const obsolete = keys.filter(
          (k) => k.startsWith('thaisgard_') && k !== SAVE_KEY && k !== DEBUG_KEY
        );
        if (obsolete.length > 0) {
          AsyncStorage.multiRemove(obsolete).catch(() => {});
        }
      })
      .catch((err) => logError('AsyncStorage.getAllKeys', err));

    AsyncStorage.getItem(SAVE_KEY)
      .then((raw) => {
        if (!raw) {
          logCrumb('save', 'Nenhum save salvo encontrado (início limpo).');
          return;
        }
        const parsed = JSON.parse(raw) as Partial<MultiSlotSaveStore> & Partial<SavedBundle>;
        let loaded: (SavedBundle | null)[] = Array.from({ length: SAVE_SLOT_COUNT }, () => null);
        if (Array.isArray(parsed?.slots)) {
          loaded = Array.from({ length: SAVE_SLOT_COUNT }, (_, idx) =>
            normalizeNativeBundle(parsed.slots?.[idx])
          );
        } else {
          // Seamless migration of legacy single-slot save into Slot 1
          const legacy = normalizeNativeBundle(parsed);
          if (legacy) loaded[0] = legacy;
        }
        saveSlotsRef.current = loaded;
        setSaveSlots(loaded);
        logCrumb('save', `Slots carregados: ${loaded.filter(Boolean).length}/3`);
      })
      .catch((err) => logError('save.load', err));

    return () => unsubDebug();
  }, []);

  // Release cached SVG tilemaps & flush active slot cleanly when app goes to background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        const store: MultiSlotSaveStore = {
          version: 2,
          activeSlot: activeSlotRef.current,
          slots: saveSlotsRef.current,
        };
        AsyncStorage.setItem(SAVE_KEY, JSON.stringify(store)).catch(() => {});
        prunePixelCaches(saveSlotsRef.current[activeSlotRef.current]?.player.zone);
      }
    });
    return () => sub.remove();
  }, []);

  // Debounced auto-save to AsyncStorage for the active slot only (never overwrites other players' slots)
  useEffect(() => {
    if (screen !== 'PLAYING' && screen !== 'COMBAT') return;
    const bundle: SavedBundle = { player, omen, savedAt: Date.now() };
    const nextSlots = [...saveSlotsRef.current];
    nextSlots[activeSlot] = bundle;
    saveSlotsRef.current = nextSlots;
    activeSlotRef.current = activeSlot;

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const delayMs = screen === 'COMBAT' ? 250 : 1200;
    saveTimerRef.current = setTimeout(() => {
      const store: MultiSlotSaveStore = {
        version: 2,
        activeSlot,
        slots: saveSlotsRef.current,
      };
      AsyncStorage.setItem(SAVE_KEY, JSON.stringify(store)).catch(() => {});
    }, delayMs);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [player, omen, screen, activeSlot]);

  // Cancel auto-walk immediately whenever combat, modals, or zone changes interrupt exploration
  useEffect(() => {
    if (screen !== 'PLAYING' || townModal || eventModal || activeDialogue || activePuzzle) {
      cancelAutoWalk();
    }
  }, [screen, townModal, eventModal, activeDialogue, activePuzzle, player.zone, cancelAutoWalk]);

  // Reset combat gamepad submenu whenever leaving combat or entering victory/enemy turn
  useEffect(() => {
    if (screen !== 'COMBAT' || !combat || combat.turn !== 'player') {
      setCombatMenuMode('root');
      setCombatCursor(0);
    }
  }, [screen, combat?.turn]);

  useEffect(() => {
    return () => {
      if (enemyTurnTimeoutRef.current) clearTimeout(enemyTurnTimeoutRef.current);
      if (autoWalkTimerRef.current) clearTimeout(autoWalkTimerRef.current);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (idleWalkTimerRef.current) clearTimeout(idleWalkTimerRef.current);
    };
  }, []);

  const appendDiceLog = useCallback(
    (entry: Omit<DiceRollEntry, 'id' | 'timestamp'>) => {
      setDiceLog((prev) => [
        { ...entry, id: logIdRef.current++, timestamp: nowTimeStr() },
        ...prev.slice(0, 34),
      ]);
    },
    []
  );

  const toggleOrientation = async () => {
    nativeFeedback.click();
    try {
      if (isLandscape) {
        await ScreenOrientation.lockAsync(
          ScreenOrientation.OrientationLock.PORTRAIT_UP
        );
      } else {
        await ScreenOrientation.lockAsync(
          ScreenOrientation.OrientationLock.LANDSCAPE
        );
      }
    } catch (err) {
      logError('orientation.lock', err);
    }
  };

  const startCombat = useCallback(
    (templateId: string, sourceEntityId?: string, isRareWild?: boolean) => {
      const tpl = ENEMIES[templateId];
      if (!tpl) {
        logError('startCombat', new Error(`Template de inimigo ausente: ${templateId}`));
        return;
      }
      logCrumb('combat', `Iniciando combate: ${templateId} (${sourceEntityId ?? 'random'})`);

      stepsSinceEncounterRef.current = 0;
      const isRare = Boolean(
        isRareWild || (!sourceEntityId && tpl.encounterRarity === 'rare')
      );
      const scaledMaxHp = Math.max(12, Math.round(tpl.maxHp * omen.enemyHpMult));
      const activeEnemy: ActiveEnemy = {
        ...tpl,
        maxHp: scaledMaxHp,
        hp: scaledMaxHp,
        atkBonus: tpl.atkBonus + omen.enemyAtkMod,
        status: { burnTurns: 0, bleedTurns: 0, poisonTurns: 0 },
        intent: Math.random() < 0.35 ? 'special' : 'attack',
      };

      nativeFeedback.encounter();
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

  const enterZone = useCallback(
    (targetZone: ZoneId, tx: number, ty: number) => {
      const nextZone = ZONES[targetZone];
      if (!nextZone) {
        logError('enterZone', new Error(`Zona inexistente: ${String(targetZone)}`));
        return;
      }
      logCrumb('zone', `Entrando em ${targetZone} (${tx},${ty})`);
      const newOmen = rollZoneOmen(nextZone.name, nextZone.dangerTier === 0);
      stepsSinceEncounterRef.current = 0;
      aggroCooldownRef.current = {};
      prunePixelCaches(targetZone);
      setOmen(newOmen);
      setPlayer((prev) => ({ ...prev, zone: targetZone, x: tx, y: ty }));
      nativeFeedback.dice();
      setStatusBanner(
        nextZone.dangerTier === 0
          ? `Você chegou à ${nextZone.name}. Zona segura com Templo, Forja e Arquivo.`
          : `${nextZone.name} · Presságio d20 [${newOmen.roll}]: ${newOmen.title}!`
      );
      appendDiceLog({
        category: 'environment',
        summary: `Ambiente: ${nextZone.name} — ${newOmen.title}`,
        detail: `d20 [${newOmen.roll}] · ${newOmen.description}`,
        roll: newOmen.roll,
      });
    },
    [appendDiceLog]
  );

  const handleRerollOmen = useCallback(() => {
    if (screen !== 'PLAYING' || zone.dangerTier === 0) return;
    const newOmen = rollZoneOmen(zone.name, false);
    setOmen(newOmen);
    const zoneEntityIds = new Set(zone.entities.map((e) => e.id));
    setPlayer((prev) => ({
      ...prev,
      openedEntities: prev.openedEntities.filter((id) => !zoneEntityIds.has(id)),
    }));
    nativeFeedback.dice();
    setStatusBanner(
      `Novo Presságio (d20: ${newOmen.roll}): ${newOmen.title}! Baús e altares renovados.`
    );
    appendDiceLog({
      category: 'environment',
      summary: `Novo Presságio: ${newOmen.title}`,
      detail: `d20 [${newOmen.roll}] · Loot +${newOmen.lootQualityBonus}%`,
      roll: newOmen.roll,
    });
  }, [screen, zone, appendDiceLog]);

  const interactWithEntity = useCallback(
    (ent: WorldEntity) => {
      if (ent.requiredFlag && !player.story.flags.includes(ent.requiredFlag)) {
        nativeFeedback.miss();
        setStatusBanner(ent.lockedMessage ?? 'Este mecanismo ainda está trancado.');
        return;
      }
      if (ent.kind === 'npc_healer') {
        nativeFeedback.click();
        setTownModal('healer');
        return;
      }
      if (ent.kind === 'npc_merchant') {
        nativeFeedback.click();
        setTownModal('merchant');
        return;
      }
      if (ent.kind === 'forge_anvil') {
        nativeFeedback.click();
        setHouseStationModal('forge');
        return;
      }
      if (ent.kind === 'bounty_board') {
        nativeFeedback.click();
        setHouseStationModal('bounty');
        return;
      }
      if (ent.kind === 'alchemy_bench') {
        nativeFeedback.click();
        setHouseStationModal('alchemy');
        return;
      }
      if (ent.kind === 'bed_rest') {
        nativeFeedback.heal();
        setPlayer((prev) => ({
          ...prev,
          hp: derived.maxHp,
          mp: derived.maxMp,
        }));
        setStatusBanner(
          'Você descansou na Taverna do Javali Dourado! HP e MP 100% restaurados.'
        );
        return;
      }
      if (ent.kind === 'puzzle' && ent.puzzleId) {
        if (player.story.puzzlesSolved.includes(ent.puzzleId)) {
          setStatusBanner(`${ent.name} já foi resolvido!`);
          return;
        }
        nativeFeedback.click();
        setActivePuzzle(buildPuzzleModal(ent.puzzleId, player));
        return;
      }
      if (
        (ent.kind === 'npc_story' || ent.kind === 'lore_stone' || ent.kind === 'clue') &&
        ent.storyId
      ) {
        const dlg = buildStoryDialogue(ent.storyId, player);
        if (dlg) {
          nativeFeedback.click();
          setActiveDialogue(dlg);
          return;
        }
      }
      if (ent.kind === 'sign') {
        nativeFeedback.click();
        setStatusBanner(ent.dialogue ?? 'Placa antiga.');
        return;
      }
      if (ent.kind === 'boss' || ent.kind === 'elite') {
        if (player.defeatedBosses.includes(ent.id)) return;
        if (isBossSealed(ent, player.defeatedBosses)) {
          nativeFeedback.miss();
          setStatusBanner(
            ent.sealMessage ??
              `${ent.name} está protegido por um Selo Rúnico! Derrote o Guardião Elite desta região primeiro.`
          );
          return;
        }
        if (ent.enemyTemplateId) startCombat(ent.enemyTemplateId, ent.id);
        return;
      }
      if (ent.kind === 'chest' || ent.kind === 'shrine') {
        if (player.openedEntities.includes(ent.id)) {
          setStatusBanner('Já saqueado neste ciclo. Role novo Presságio (Y) para renovar.');
          return;
        }
        const statUsed: SkillAttribute =
          ent.checkStat ?? (ent.kind === 'chest' ? 'dex' : 'wis');
        const dc = Math.max(8, (ent.dc ?? zone.baseDC) + omen.dcMod);
        nativeFeedback.click();
        setEventModal({ entity: ent, phase: 'prompt', statUsed, dc });
      }
    },
    [player, zone.baseDC, omen.dcMod, derived.maxHp, derived.maxMp, startCombat]
  );

  const facingEntity = useMemo(() => {
    const isVisibleEntity = (e: WorldEntity) => {
      const isMonster = e.kind === 'boss' || e.kind === 'elite';
      if (
        isMonster &&
        (player.defeatedBosses.includes(e.id) ||
          !player.story.flags.includes(`revealed_${e.id}`))
      ) {
        return false;
      }
      return true;
    };
    const fx = player.x + (player.facing === 'right' ? 1 : player.facing === 'left' ? -1 : 0);
    const fy = player.y + (player.facing === 'down' ? 1 : player.facing === 'up' ? -1 : 0);
    const direct = zone.entities.find((e) => e.x === fx && e.y === fy && isVisibleEntity(e));
    if (direct) return direct;
    // Also detect any orthogonally adjacent visible entity so Button A lights up (never auto-triggers!)
    return (
      zone.entities.find(
        (e) =>
          Math.abs(e.x - player.x) + Math.abs(e.y - player.y) === 1 && isVisibleEntity(e)
      ) ?? null
    );
  }, [player.x, player.y, player.facing, player.defeatedBosses, player.story.flags, zone.entities]);

  const handleInteractAction = useCallback(() => {
    if (
      screen !== 'PLAYING' ||
      townModal ||
      houseStationModal ||
      eventModal ||
      activeDialogue ||
      activePuzzle
    )
      return;
    if (facingEntity) {
      interactWithEntity(facingEntity);
      return;
    }
    const adj = zone.entities.find((e) => {
      const isMonster = e.kind === 'boss' || e.kind === 'elite';
      if (
        isMonster &&
        (player.defeatedBosses.includes(e.id) ||
          !player.story.flags.includes(`revealed_${e.id}`))
      ) {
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
      setStatusBanner('Nada por perto. Aproxime-se e aperte [A] no controle para interagir.');
    }
  }, [
    screen,
    townModal,
    houseStationModal,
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

  const moveStateRef = useRef({
    screen,
    townModal,
    houseStationModal,
    eventModal,
    activeDialogue,
    activePuzzle,
    player,
    zone,
    omen,
    enterZone,
    interactWithEntity,
    startCombat,
    handleInteractAction,
  });
  moveStateRef.current = {
    screen,
    townModal,
    houseStationModal,
    eventModal,
    activeDialogue,
    activePuzzle,
    player,
    zone,
    omen,
    enterZone,
    interactWithEntity,
    startCombat,
    handleInteractAction,
  };

  const executeStep = useCallback((dir: MoveDirection): boolean => {
    const st = moveStateRef.current;
    if (
      st.screen !== 'PLAYING' ||
      st.townModal ||
      st.houseStationModal ||
      st.eventModal ||
      st.activeDialogue ||
      st.activePuzzle
    ) {
      return false;
    }

    const now = Date.now();
    if (now - lastStepAtRef.current < 110) {
      return false;
    }
    lastStepAtRef.current = now;

    const { player: curPlayer, zone: curZone, omen: curOmen } = st;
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
      tx < curZone.width &&
      ty < curZone.height &&
      !BLOCKING_TILES.has(curZone.tiles[ty][tx]);

    const findEntityAt = (tx: number, ty: number) =>
      curZone.entities.find(
        (e) =>
          e.x === tx &&
          e.y === ty &&
          !((e.kind === 'boss' || e.kind === 'elite') && curPlayer.defeatedBosses.includes(e.id))
      );

    let nx = curPlayer.x + dx;
    let ny = curPlayer.y + dy;

    // Smooth corner sliding when walking diagonally alongside walls, water, or trees
    if (dx !== 0 && dy !== 0) {
      const diagPortal = curZone.portals.find((pt) => pt.x === nx && pt.y === ny);
      const diagEntity = findEntityAt(nx, ny);
      const canCutCorner =
        isWalkable(nx, ny) &&
        (isWalkable(curPlayer.x + dx, curPlayer.y) || isWalkable(curPlayer.x, curPlayer.y + dy));
      if (!diagPortal && !diagEntity && !canCutCorner) {
        if (isWalkable(curPlayer.x + dx, curPlayer.y) && !findEntityAt(curPlayer.x + dx, curPlayer.y)) {
          nx = curPlayer.x + dx;
          ny = curPlayer.y;
        } else if (isWalkable(curPlayer.x, curPlayer.y + dy) && !findEntityAt(curPlayer.x, curPlayer.y + dy)) {
          nx = curPlayer.x;
          ny = curPlayer.y + dy;
        }
      }
    }

    if (nx < 0 || ny < 0 || nx >= curZone.width || ny >= curZone.height) {
      if (curPlayer.facing !== facingDir) {
        setPlayer((p) => ({ ...p, facing: facingDir }));
      }
      return false;
    }

    const portal = curZone.portals.find((pt) => pt.x === nx && pt.y === ny);
    if (portal) {
      const missingFlag =
        portal.requiredFlag && !curPlayer.story.flags.includes(portal.requiredFlag);
      const missingFrags =
        portal.requiredFragments && countFragments(curPlayer.story) < portal.requiredFragments;
      const missingClues =
        portal.requiredClues && curPlayer.story.clues.length < portal.requiredClues;
      if (missingFlag || missingFrags || missingClues) {
        nativeFeedback.miss();
        setPlayer((p) => ({ ...p, facing: facingDir }));
        setStatusBanner(portal.lockedMessage ?? 'Caminho selado! Investigue pistas e enigmas.');
        return false;
      }
      st.enterZone(portal.targetZone, portal.targetX, portal.targetY);
      return false;
    }

    const entityAtTarget = findEntityAt(nx, ny);
    if (entityAtTarget) {
      // Monsters stay hidden until collided with and trigger ambush combat on collision;
      // NPCs, chests, clues, puzzles & shrines NEVER auto-interact — only on Gamepad [A]
      if (entityAtTarget.kind === 'boss' || entityAtTarget.kind === 'elite') {
        if (isBossSealed(entityAtTarget, curPlayer.defeatedBosses)) {
          nativeFeedback.miss();
          setPlayer((p) => ({ ...p, facing: facingDir }));
          setStatusBanner(
            entityAtTarget.sealMessage ??
              `${entityAtTarget.name} está protegido por um Selo Rúnico! Derrote o Guardião Elite desta região primeiro.`
          );
          return false;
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
        st.interactWithEntity(entityAtTarget);
        return false;
      }
      if (curPlayer.facing !== facingDir) {
        setPlayer((p) => ({ ...p, facing: facingDir }));
      }
      setStatusBanner(`${entityAtTarget.name} — aperte [A] no controle para interagir.`);
      return false;
    }

    const targetTile = curZone.tiles[ny][nx];
    if (BLOCKING_TILES.has(targetTile)) {
      if (curPlayer.facing !== facingDir) {
        setPlayer((p) => ({ ...p, facing: facingDir }));
      }
      return false;
    }

    // Check if stepping here entered a hidden/hostile monster's expanded contact range (with line-of-sight)
    const hostileMonster = findHostileMonsterInRange(
      curZone,
      nx,
      ny,
      curPlayer.defeatedBosses,
      aggroCooldownRef.current
    );
    if (hostileMonster) {
      const revealFlag = `revealed_${hostileMonster.id}`;
      const wasHidden = !curPlayer.story.flags.includes(revealFlag);
      const faceMonster = getDirectionToward(
        nx,
        ny,
        hostileMonster.x,
        hostileMonster.y,
        facingDir
      );
      nativeFeedback.step();
      setWalkStep((s) => (s + 1) % 4);
      if (idleWalkTimerRef.current) clearTimeout(idleWalkTimerRef.current);
      idleWalkTimerRef.current = setTimeout(() => setWalkStep(0), STEP_DURATION_MS + 45);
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
      st.interactWithEntity(hostileMonster);
      return false;
    }

    nativeFeedback.step();
    setWalkStep((s) => (s + 1) % 4);
    if (idleWalkTimerRef.current) clearTimeout(idleWalkTimerRef.current);
    idleWalkTimerRef.current = setTimeout(() => setWalkStep(0), STEP_DURATION_MS + 45);
    setPlayer((prev) => ({ ...prev, x: nx, y: ny, facing: facingDir }));

    if (curZone.dangerTier > 0 && ENCOUNTER_TILES.has(targetTile)) {
      stepsSinceEncounterRef.current += 1;
      const steps = stepsSinceEncounterRef.current;
      if (steps >= curZone.graceSteps) {
        const pityBoost = steps > 14 ? (steps - 14) * 0.016 : 0;
        const omenMult =
          curOmen.tier === 'cursed' ? 1.18 : curOmen.tier === 'blessed' ? 0.88 : 1.0;
        const effectiveRate = Math.min(0.24, curZone.encounterRate * omenMult + pityBoost);
        if (Math.random() < effectiveRate) {
          const picked = pickWeightedEncounter(curZone, curOmen.tier);
          if (picked) {
            st.startCombat(picked.id, undefined, picked.encounterRarity === 'rare');
            return false;
          }
        }
      }
    }

    return true;
  }, []);

  // Referentially stable handler for Analog Stick — cancels any tap-to-walk queue immediately
  const movePlayer = useCallback(
    (dir: MoveDirection) => {
      if (autoWalkQueueRef.current.length > 0 || autoWalkTimerRef.current) {
        cancelAutoWalk();
      }
      executeStep(dir);
    },
    [cancelAutoWalk, executeStep]
  );

  const advanceAutoWalk = useCallback(() => {
    const next = autoWalkQueueRef.current.shift();
    if (!next) {
      cancelAutoWalk();
      return;
    }
    const moved = executeStep(next);
    if (!moved || autoWalkQueueRef.current.length === 0) {
      cancelAutoWalk();
      return;
    }
    autoWalkTimerRef.current = setTimeout(advanceAutoWalk, STEP_DURATION_MS);
  }, [cancelAutoWalk, executeStep]);

  const handleTileTap = useCallback(
    (tx: number, ty: number) => {
      const st = moveStateRef.current;
      if (
        st.screen !== 'PLAYING' ||
        st.townModal ||
        st.houseStationModal ||
        st.eventModal ||
        st.activeDialogue ||
        st.activePuzzle
      ) {
        return;
      }
      cancelAutoWalk();

      const dx = tx - st.player.x;
      const dy = ty - st.player.y;
      if (dx === 0 && dy === 0) {
        return;
      }

      const path = findWalkPath(
        st.zone,
        st.player.x,
        st.player.y,
        tx,
        ty,
        st.player.defeatedBosses
      );

      if (path.length === 0) {
        // Fallback single directional nudge if destination itself is blocked
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX > 0 && absY > 0 && absX <= absY * 2 && absY <= absX * 2) {
          executeStep(`${dy > 0 ? 'down' : 'up'}-${dx > 0 ? 'right' : 'left'}` as MoveDirection);
        } else if (absX >= absY) {
          executeStep(dx > 0 ? 'right' : 'left');
        } else {
          executeStep(dy > 0 ? 'down' : 'up');
        }
        return;
      }

      setTapTarget({ x: tx, y: ty });
      autoWalkQueueRef.current = path;
      advanceAutoWalk();
    },
    [cancelAutoWalk, executeStep, advanceAutoWalk]
  );

  // --- D&D Event Check ---
  const handleRollEventCheck = () => {
    if (!eventModal || eventModal.phase !== 'prompt') return;
    nativeFeedback.dice();
    const statMod = getModifier(derived.totalAttributes[eventModal.statUsed]);
    const roll = rollD20(omen.hasAdvantageOnChecks ? 'advantage' : 'normal');
    const total = roll.result + statMod;
    const success =
      roll.critical === 'nat20' || (roll.critical !== 'nat1' && total >= eventModal.dc);

    let outcomeText = '';
    let rewardGold = 0;
    let rewardItem: LootItem | null = null;
    let damageTaken = 0;
    let blessingGranted: string | undefined;

    if (eventModal.entity.kind === 'chest') {
      if (success) {
        nativeFeedback.loot();
        rewardGold = Math.round(
          (25 + zone.dangerTier * 22) * omen.goldMult * (roll.critical === 'nat20' ? 1.5 : 1)
        );
        rewardItem = generateProceduralLoot({
          level: Math.max(player.level, zone.dangerTier * 2),
          dangerTier: zone.dangerTier,
          lootQualityBonus:
            omen.lootQualityBonus +
            (roll.critical === 'nat20' ? 35 : 18) +
            (player.blessing?.lootBonus ?? 0),
          guaranteedMinRarity: roll.critical === 'nat20' ? 'rare' : 'uncommon',
        });
        outcomeText = `Baú aberto com sucesso! +${rewardGold} gp e equipamento procedural.`;
      } else {
        nativeFeedback.enemyHit();
        damageTaken = Math.max(4, rollDice(1, 6).total + zone.dangerTier * 3);
        rewardGold = Math.round(10 * omen.goldMult);
        outcomeText = `Armadilha acionada (-${damageTaken} HP), mas você recuperou ${rewardGold} gp.`;
      }
    } else if (success) {
      nativeFeedback.heal();
      blessingGranted = roll.critical === 'nat20' ? 'Aura dos Titãs' : 'Bênção Ancestral';
      const bonus = roll.critical === 'nat20' ? 3 : 2;
      outcomeText = `O santuário concedeu ${blessingGranted} (+${bonus} ATK/CA por 5 batalhas) e cura!`;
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
      nativeFeedback.enemyHit();
      damageTaken = Math.max(3, rollDie(6) + zone.dangerTier * 2);
      outcomeText = `A energia do altar repeliu sua mente (-${damageTaken} HP).`;
    }

    setPlayer((prev) => ({
      ...prev,
      gold: prev.gold + rewardGold,
      hp: Math.max(1, prev.hp - damageTaken),
      inventory:
        rewardItem && prev.inventory.length < 24
          ? [rewardItem, ...prev.inventory]
          : prev.inventory,
      openedEntities: prev.openedEntities.includes(eventModal.entity.id)
        ? prev.openedEntities
        : [...prev.openedEntities, eventModal.entity.id],
    }));

    appendDiceLog({
      category: 'check',
      summary: `${eventModal.entity.name}: ${success ? 'Sucesso' : 'Falha'}`,
      detail: `${ATTRIBUTE_LABELS[eventModal.statUsed].short} d20 [${roll.rolls.join('/')}] ${formatMod(statMod)} = ${total} vs CD ${eventModal.dc}`,
      roll: roll.result,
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

  // --- Combat Loop ---
  const pushFloatingText = (
    current: FloatingText[],
    target: 'player' | 'enemy',
    text: string,
    tone: FloatingText['tone']
  ): FloatingText[] => [
    ...current.slice(-4),
    { id: floatIdRef.current++, target, text, tone },
  ];

  const resolveVictory = useCallback(
    (
      enemy: ActiveEnemy,
      sourceEntityId?: string,
      finalText?: string,
      currentFloats: FloatingText[] = []
    ) => {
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
          story: {
            ...prev.story,
            fragments: {
              emerald: prev.story.fragments.emerald || enemy.id === 'alpha_wolf',
              sapphire: prev.story.fragments.sapphire || enemy.id === 'necromancer',
              ruby: prev.story.fragments.ruby || enemy.id === 'giant_spider',
            },
            bestiary: {
              ...prevBestiary,
              [enemy.id]: {
                kills: (prevEntry?.kills ?? 0) + 1,
                bestDrop: droppedItem?.name ?? prevEntry?.bestDrop,
              },
            },
          },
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

      if (leveledUp) nativeFeedback.levelUp();
      else nativeFeedback.loot();

      appendDiceLog({
        category: 'loot',
        summary: `Vitória vs ${enemy.name}`,
        detail: `+${xpGain} XP · +${goldGain} gp${droppedItem ? ` · ${droppedItem.name}` : ''}`,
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

  const scheduleEnemyTurn = useCallback(
    (snapshotCombat: CombatState, currentPlayerHp: number, currentPlayerMp: number) => {
      if (enemyTurnTimeoutRef.current) clearTimeout(enemyTurnTimeoutRef.current);

      enemyTurnTimeoutRef.current = setTimeout(() => {
        let enemy = { ...snapshotCombat.enemy, status: { ...snapshotCombat.enemy.status } };
        let floats = [...snapshotCombat.floatingTexts];
        let dotDmg = 0;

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
              `${enemy.name} caiu pelo dano contínuo!`,
              floats
            );
            return;
          }
        }

        const isEnraged = Boolean(enemy.enrageName && enemy.hp <= enemy.maxHp * 0.5);
        const effectiveAC =
          derived.ac +
          (snapshotCombat.playerDefending ? 3 : 0) +
          (snapshotCombat.playerShieldTurns > 0 ? 4 : 0);
        const isSpecial = enemy.intent === 'special';
        const d20 = rollD20('normal');
        const totalAttack =
          d20.result + enemy.atkBonus + (isSpecial ? 1 : 0) + (isEnraged ? 2 : 0);
        const isHit =
          d20.critical === 'nat20' || (d20.critical !== 'nat1' && totalAttack >= effectiveAC);

        let nextPlayerHp = currentPlayerHp;
        let nextPoisonTurns = snapshotCombat.playerPoisonTurns;
        let actionSummary = '';

        if (isHit) {
          const baseRoll = rollDice(enemy.damageDice[0], enemy.damageDice[1]);
          let dmg =
            baseRoll.total +
            enemy.damageBonus +
            (isSpecial && enemy.specialEffect === 'heavy' ? 4 : 0);
          if (isEnraged) dmg = Math.round(dmg * 1.25);
          if (d20.critical === 'nat20') dmg = Math.round(dmg * 1.65);
          if (snapshotCombat.playerDefending) dmg = Math.max(1, Math.floor(dmg * 0.65));
          nextPlayerHp = Math.max(0, nextPlayerHp - dmg);
          nativeFeedback.enemyHit();
          floats = pushFloatingText(
            floats,
            'player',
            d20.critical === 'nat20' ? `CRÍT -${dmg}` : `-${dmg}`,
            d20.critical === 'nat20' ? 'crit' : 'damage'
          );
          if (isSpecial && enemy.specialEffect === 'poison') nextPoisonTurns = 2;
          if (isSpecial && enemy.specialEffect === 'drain') {
            const healE = Math.max(3, Math.floor(dmg * 0.45));
            enemy.hp = Math.min(enemy.maxHp, enemy.hp + healE);
          }
          const ragePrefix = isEnraged ? `[${enemy.enrageName}] ` : '';
          actionSummary = `${ragePrefix}${enemy.name} usou ${isSpecial ? enemy.specialName : 'Ataque'} (d20 [${d20.result}] + ${enemy.atkBonus + (isEnraged ? 2 : 0)} = ${totalAttack} vs CA ${effectiveAC}) e causou ${dmg} de dano!`;
        } else {
          nativeFeedback.miss();
          floats = pushFloatingText(floats, 'player', 'ESQUIVOU', 'miss');
          actionSummary = `${enemy.name} errou (d20 [${d20.result}] + ${enemy.atkBonus + (isEnraged ? 2 : 0)} = ${totalAttack} vs CA ${effectiveAC})!`;
        }

        if (nextPoisonTurns > 0 && nextPlayerHp > 0) {
          const pDmg = Math.max(2, 2 + zone.dangerTier);
          nextPlayerHp = Math.max(0, nextPlayerHp - pDmg);
          nextPoisonTurns -= 1;
        }

        const nextCooldowns: Record<string, number> = {};
        for (const [k, v] of Object.entries(snapshotCombat.cooldowns)) {
          if (v > 1) nextCooldowns[k] = v - 1;
        }
        enemy.intent = Math.random() < (isEnraged ? 0.56 : 0.38) ? 'special' : 'attack';

        setPlayer((p) => ({ ...p, hp: nextPlayerHp, mp: currentPlayerMp }));

        if (nextPlayerHp <= 0) {
          nativeFeedback.defeat();
          setCombat((prev) =>
            prev ? { ...prev, enemy, turn: 'defeat', lastActionText: actionSummary } : null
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
                playerShieldTurns: Math.max(0, snapshotCombat.playerShieldTurns - 1),
                playerPoisonTurns: nextPoisonTurns,
                cooldowns: nextCooldowns,
                animState: 'idle',
                lastActionText: actionSummary,
                floatingTexts: floats,
              }
            : null
        );
      }, 540);
    },
    [derived.ac, player.level, zone.dangerTier, resolveVictory]
  );

  const handleBasicAttack = () => {
    if (!combat || combat.turn !== 'player') return;
    const buildFx = evaluateWeaponBuildEffect(player.equipment.weapon, combat.enemy);
    const statMod = getModifier(derived.totalAttributes[derived.primaryStat]);
    const d20 = rollD20(combat.combo >= 3 ? 'advantage' : 'normal');
    const total = d20.result + derived.atkBonus + buildFx.accuracyBonus;
    const isCrit = d20.result >= derived.critThreshold;
    const isHit = isCrit || (d20.critical !== 'nat1' && total >= combat.enemy.ac);

    let enemy = { ...combat.enemy, status: { ...combat.enemy.status } };
    let floats = [...combat.floatingTexts];
    let nextHp = player.hp;
    let nextMp = Math.min(derived.maxMp, player.mp + 3);
    let nextCombo = combat.combo;
    let msg = '';

    if (isHit) {
      let dmg = Math.max(2, rollDice(1, 8).total + derived.weaponAtk + statMod);
      dmg = Math.max(2, Math.round(dmg * buildFx.damageMultiplier));
      if (isCrit) {
        dmg = Math.round(dmg * 1.85);
        nativeFeedback.crit();
        floats = pushFloatingText(floats, 'enemy', `CRÍT -${dmg}!`, 'crit');
      } else {
        nativeFeedback.slash();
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
      const totalStealPct = derived.lifeStealPct + Math.round(buildFx.bonusHealPct * 100);
      if (totalStealPct > 0) {
        const stolen = Math.max(1, Math.round((dmg * totalStealPct) / 100));
        nextHp = Math.min(derived.maxHp, nextHp + stolen);
      }
      const fxNote = buildFx.callout ? ` [${buildFx.callout}]` : '';
      msg = `${isCrit ? 'CRÍTICO! ' : ''}Ataque acertou (${total} vs CA ${enemy.ac}) causando ${dmg} de dano!${fxNote}`;
    } else {
      nativeFeedback.miss();
      floats = pushFloatingText(floats, 'enemy', 'ERROU', 'miss');
      msg = `Seu golpe errou (${total} vs CA ${enemy.ac}).`;
    }

    setPlayer((p) => ({ ...p, hp: nextHp, mp: nextMp }));
    if (enemy.hp <= 0) {
      resolveVictory(enemy, combat.sourceEntityId, msg, floats);
      return;
    }
    const updated: CombatState = {
      ...combat,
      enemy,
      turn: 'enemy',
      combo: nextCombo,
      animState: isHit ? 'player_attack' : 'idle',
      lastActionText: msg,
      floatingTexts: floats,
    };
    setCombat(updated);
    scheduleEnemyTurn(updated, nextHp, nextMp);
  };

  const handleUseSkill = (skill: SkillDefinition) => {
    if (!combat || combat.turn !== 'player' || player.mp < skill.mpCost) return;
    if ((combat.cooldowns[skill.id] ?? 0) > 0) return;
    if (skill.comboRequired && combat.combo < skill.comboRequired) return;

    const nextMp = player.mp - skill.mpCost;
    let nextHp = player.hp;
    const nextCombo = skill.comboRequired ? 0 : Math.min(3, combat.combo + 1);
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

    if (skill.type === 'heal') {
      const amount = Math.max(8, rollDice(skill.diceCount, skill.diceSides).total + statMod * 2 + player.level * 2);
      nextHp = Math.min(derived.maxHp, nextHp + amount);
      if (skill.id === 'exura_san') nextPoison = 0;
      nativeFeedback.heal();
      floats = pushFloatingText(floats, 'player', `+${amount} HP`, 'heal');
      msg = `"${skill.tibiaIncantation}!" Restaurou ${amount} HP.`;
    } else if (skill.type === 'buff') {
      nextShield = 3;
      nativeFeedback.spell();
      floats = pushFloatingText(floats, 'player', '+4 CA', 'mana');
      msg = `"${skill.tibiaIncantation}!" +4 CA por 3 turnos.`;
    } else {
      const buildFx = evaluateWeaponBuildEffect(player.equipment.weapon, enemy);
      const d20 = rollD20('normal');
      const hitTotal = d20.result + derived.atkBonus + 1 + buildFx.accuracyBonus;
      const isCrit = !skill.autoHit && d20.result >= derived.critThreshold;
      const isHit = skill.autoHit || isCrit || (d20.critical !== 'nat1' && hitTotal >= enemy.ac);
      if (isHit) {
        let dmg =
          rollDice(skill.diceCount, skill.diceSides).total +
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
        nativeFeedback.crit();
        floats = pushFloatingText(floats, 'enemy', `-${dmg}`, isCrit ? 'crit' : 'damage');
        if (buildFx.callout) {
          floats = pushFloatingText(floats, 'enemy', buildFx.callout, 'status');
        }
        const fxNote = buildFx.callout ? ` [${buildFx.callout}]` : '';
        msg = `"${skill.tibiaIncantation}!" ${skill.name} causou ${dmg} de dano!${fxNote}`;
      } else {
        nativeFeedback.miss();
        floats = pushFloatingText(floats, 'enemy', 'ERROU', 'miss');
        msg = `"${skill.tibiaIncantation}!" errou o alvo.`;
      }
    }

    setPlayer((p) => ({ ...p, hp: nextHp, mp: nextMp }));
    if (enemy.hp <= 0) {
      resolveVictory(enemy, combat.sourceEntityId, msg, floats);
      return;
    }
    const updated: CombatState = {
      ...combat,
      enemy,
      turn: 'enemy',
      combo: nextCombo,
      playerShieldTurns: nextShield,
      playerPoisonTurns: nextPoison,
      cooldowns: nextCooldowns,
      lastActionText: msg,
      floatingTexts: floats,
    };
    setCombat(updated);
    scheduleEnemyTurn(updated, nextHp, nextMp);
  };

  const handleUseConsumable = (
    itemType: 'healthPotion' | 'manaPotion' | 'suddenDeathRune' | 'antidote'
  ) => {
    if (!combat || combat.turn !== 'player' || player.consumables[itemType] <= 0) return;
    let nextHp = player.hp;
    let nextMp = player.mp;
    let nextPoison = combat.playerPoisonTurns;
    let enemy = { ...combat.enemy };
    let floats = [...combat.floatingTexts];
    let msg = '';

    if (itemType === 'healthPotion') {
      const heal = Math.round(derived.maxHp * 0.35) + 18;
      nextHp = Math.min(derived.maxHp, nextHp + heal);
      nativeFeedback.heal();
      floats = pushFloatingText(floats, 'player', `+${heal} HP`, 'heal');
      msg = `Poção de Vida: +${heal} HP!`;
    } else if (itemType === 'manaPotion') {
      const mana = Math.round(derived.maxMp * 0.45) + 14;
      nextMp = Math.min(derived.maxMp, nextMp + mana);
      nativeFeedback.spell();
      floats = pushFloatingText(floats, 'player', `+${mana} MP`, 'mana');
      msg = `Poção de Mana: +${mana} MP!`;
    } else if (itemType === 'antidote') {
      nextPoison = 0;
      nextHp = Math.min(derived.maxHp, nextHp + 12);
      nativeFeedback.heal();
      floats = pushFloatingText(floats, 'player', '+12 HP', 'heal');
      msg = 'Antídoto usado! Veneno curado e +12 HP.';
    } else {
      const dmg = rollDice(3, 10).total + player.level * 2;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      nativeFeedback.crit();
      floats = pushFloatingText(floats, 'enemy', `SD -${dmg}!`, 'crit');
      msg = `Runa Morte Súbita causou ${dmg} de dano arcano garantido!`;
    }

    setPlayer((p) => ({
      ...p,
      hp: nextHp,
      mp: nextMp,
      consumables: { ...p.consumables, [itemType]: p.consumables[itemType] - 1 },
    }));
    if (enemy.hp <= 0) {
      resolveVictory(enemy, combat.sourceEntityId, msg, floats);
      return;
    }
    const updated: CombatState = {
      ...combat,
      enemy,
      turn: 'enemy',
      playerPoisonTurns: nextPoison,
      lastActionText: msg,
      floatingTexts: floats,
    };
    setCombat(updated);
    scheduleEnemyTurn(updated, nextHp, nextMp);
  };

  const handleDefend = () => {
    if (!combat || combat.turn !== 'player') return;
    nativeFeedback.click();
    const nextMp = Math.min(derived.maxMp, player.mp + 5);
    setPlayer((p) => ({ ...p, mp: nextMp }));
    const updated: CombatState = {
      ...combat,
      turn: 'enemy',
      playerDefending: true,
      lastActionText: 'Postura defensiva (+3 CA, dano reduzido, +5 MP).',
      floatingTexts: pushFloatingText(combat.floatingTexts, 'player', 'DEF +3', 'mana'),
    };
    setCombat(updated);
    scheduleEnemyTurn(updated, player.hp, nextMp);
  };

  const handleFlee = () => {
    if (!combat || combat.turn !== 'player') return;
    nativeFeedback.dice();
    const dexMod = getModifier(derived.totalAttributes.dex);
    const d20 = rollD20('normal');
    const dc = combat.enemy.tier === 'boss' ? 15 : 11;
    const total = d20.result + dexMod;
    if (total >= dc || d20.critical === 'nat20') {
      stepsSinceEncounterRef.current = 0;
      if (combat.sourceEntityId) {
        aggroCooldownRef.current[combat.sourceEntityId] = Date.now() + 4500;
      }
      setCombat(null);
      setScreen('PLAYING');
      setStatusBanner(
        combat.sourceEntityId
          ? `Você escapou de ${combat.enemy.name}! Afaste-se antes que ataque novamente.`
          : `Você escapou de ${combat.enemy.name}!`
      );
    } else {
      const updated: CombatState = {
        ...combat,
        turn: 'enemy',
        lastActionText: `Falha ao fugir (${total} vs CD ${dc})!`,
      };
      setCombat(updated);
      scheduleEnemyTurn(updated, player.hp, player.mp);
    }
  };

  const handleFinishCombat = () => {
    nativeFeedback.click();
    stepsSinceEncounterRef.current = 0;
    const defeatedId = combat?.enemy.id;
    setCombat(null);
    setScreen('PLAYING');
    if (defeatedId) {
      const bossStory = buildBossVictoryDialogue(defeatedId, player.name);
      if (bossStory) {
        setActiveDialogue(bossStory);
        return;
      }
    }
    setStatusBanner('Batalha concluída! Confira sua Mochila.');
  };

  // --- Dialogue & Puzzle ---
  const commitNodeRewards = (nodeId: string, dlg: ActiveDialogue) => {
    const node = dlg.nodes[nodeId];
    if (!node || (!node.grantFlag && !node.journalEntry && !node.grantClue)) return;
    setPlayer((prev) => ({
      ...prev,
      story: {
        ...prev.story,
        flags:
          node.grantFlag && !prev.story.flags.includes(node.grantFlag)
            ? [...prev.story.flags, node.grantFlag]
            : prev.story.flags,
        journal:
          node.journalEntry && !prev.story.journal.some((j) => j.id === node.journalEntry!.id)
            ? [node.journalEntry, ...prev.story.journal]
            : prev.story.journal,
        clues:
          node.grantClue && !prev.story.clues.some((c) => c.id === node.grantClue!.id)
            ? [node.grantClue, ...prev.story.clues]
            : prev.story.clues,
      },
    }));
  };

  const handleDialogueAdvance = () => {
    if (!activeDialogue) return;
    const node = activeDialogue.nodes[activeDialogue.currentNodeId];
    if (!node) return setActiveDialogue(null);
    nativeFeedback.click();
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
    if (currentNode) commitNodeRewards(currentNode.id, activeDialogue);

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
        if (choice.grantFlag && !nextFlags.includes(choice.grantFlag)) nextFlags.push(choice.grantFlag);
        if (choice.completeEnding && !nextFlags.includes(choice.completeEnding.flag)) {
          nextFlags.push(choice.completeEnding.flag);
        }
        const nextCons = { ...prev.consumables };
        if (choice.grantItem) nextCons[choice.grantItem] += 1;
        const nextTraits = choice.grantTrait
          ? { ...prev.story.traits, [choice.grantTrait]: prev.story.traits[choice.grantTrait] + 1 }
          : prev.story.traits;
        const nextClues =
          choice.grantClue && !prev.story.clues.some((c) => c.id === choice.grantClue!.id)
            ? [choice.grantClue, ...prev.story.clues]
            : prev.story.clues;
        return {
          ...prev,
          gold: Math.max(0, prev.gold + (choice.grantGold ?? 0) - (choice.costGold ?? 0)),
          consumables: nextCons,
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
      nativeFeedback.loot();
    }

    if (choice.check) {
      nativeFeedback.dice();
      const mod = getModifier(derived.totalAttributes[choice.check.stat]);
      const roll = rollD20('normal');
      const total = roll.result + mod;
      const success =
        roll.critical === 'nat20' || (roll.critical !== 'nat1' && total >= choice.check.dc);
      setActiveDialogue({
        ...activeDialogue,
        currentNodeId: success ? choice.check.successNodeId : choice.check.failNodeId,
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

  const handleSolvePuzzle = (modal: ActivePuzzleModal) => {
    nativeFeedback.levelUp();
    setPlayer((prev) => ({
      ...prev,
      gold: prev.gold + (modal.rewardGold ?? 0),
      story: {
        ...prev.story,
        flags: prev.story.flags.includes(modal.rewardFlag)
          ? prev.story.flags
          : [...prev.story.flags, modal.rewardFlag],
        puzzlesSolved: prev.story.puzzlesSolved.includes(modal.puzzleId)
          ? prev.story.puzzlesSolved
          : [...prev.story.puzzlesSolved, modal.puzzleId],
        clues:
          modal.grantClue && !prev.story.clues.some((c) => c.id === modal.grantClue!.id)
            ? [modal.grantClue, ...prev.story.clues]
            : prev.story.clues,
      },
    }));
    setStatusBanner(`Enigma resolvido! ${modal.rewardText}`);
  };

  // --- Quick Heal, Hero & Town Services ---
  const handleQuickHealOutside = () => {
    if (screen !== 'PLAYING' || player.consumables.healthPotion <= 0) return;
    if (player.hp >= derived.maxHp) {
      setStatusBanner('Sua vida já está completa.');
      return;
    }
    const heal = Math.round(derived.maxHp * 0.35) + 18;
    nativeFeedback.heal();
    setPlayer((p) => ({
      ...p,
      hp: Math.min(derived.maxHp, p.hp + heal),
      consumables: { ...p.consumables, healthPotion: p.consumables.healthPotion - 1 },
    }));
    setStatusBanner(`Poção de Vida usada (+${heal} HP).`);
  };

  const handleAllocateStat = (stat: SkillAttribute) => {
    if (player.statPoints <= 0) return;
    nativeFeedback.click();
    setPlayer((prev) => {
      const next: PlayerState = {
        ...prev,
        statPoints: prev.statPoints - 1,
        attributes: { ...prev.attributes, [stat]: prev.attributes[stat] + 1 },
      };
      const d = computeDerivedStats(next);
      return { ...next, maxHp: d.maxHp, maxMp: d.maxMp };
    });
  };

  const handleEquipItem = (item: LootItem) => {
    if (screen === 'COMBAT') return;
    nativeFeedback.click();
    setPlayer((prev) => {
      const cur = prev.equipment[item.slot];
      const nextInv = prev.inventory.filter((i) => i.id !== item.id);
      if (cur) nextInv.unshift(cur);
      const nextP: PlayerState = {
        ...prev,
        equipment: { ...prev.equipment, [item.slot]: item },
        inventory: nextInv,
      };
      const d = computeDerivedStats(nextP);
      return {
        ...nextP,
        maxHp: d.maxHp,
        maxMp: d.maxMp,
        hp: Math.min(d.maxHp, nextP.hp),
        mp: Math.min(d.maxMp, nextP.mp),
      };
    });
  };

  const handleUnequipSlot = (slot: EquipmentSlot) => {
    if (screen === 'COMBAT') return;
    const cur = player.equipment[slot];
    if (!cur || player.inventory.length >= 24) return;
    nativeFeedback.click();
    setPlayer((prev) => {
      const nextP: PlayerState = {
        ...prev,
        equipment: { ...prev.equipment, [slot]: null },
        inventory: [cur, ...prev.inventory],
      };
      const d = computeDerivedStats(nextP);
      return {
        ...nextP,
        maxHp: d.maxHp,
        maxMp: d.maxMp,
        hp: Math.min(d.maxHp, nextP.hp),
        mp: Math.min(d.maxMp, nextP.mp),
      };
    });
  };

  const handleStartNewGame = (slotIndex: number, name: string, vocation: VocationId) => {
    const fresh = createNewPlayer(name, vocation);
    const startOmen = rollZoneOmen(ZONES.vila.name, true);
    stepsSinceEncounterRef.current = 0;
    activeSlotRef.current = slotIndex;
    setActiveSlot(slotIndex);
    setPlayer(fresh);
    setOmen(startOmen);
    setCombat(null);
    setTownModal(null);
    setEventModal(null);
    setActivePuzzle(null);
    setDiceLog([]);
    const nextSlots = [...saveSlotsRef.current];
    nextSlots[slotIndex] = { player: fresh, omen: startOmen, savedAt: Date.now() };
    saveSlotsRef.current = nextSlots;
    setSaveSlots(nextSlots);
    AsyncStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ version: 2, activeSlot: slotIndex, slots: nextSlots } satisfies MultiSlotSaveStore)
    ).catch(() => {});
    setScreen('PLAYING');
    setActiveDialogue(buildIntroDialogue(fresh.name));
  };

  const handleContinueSlot = (slotIndex: number) => {
    const chosen = saveSlotsRef.current[slotIndex] ?? saveSlots[slotIndex];
    if (!chosen) return;
    stepsSinceEncounterRef.current = 0;
    activeSlotRef.current = slotIndex;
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
    const nextSlots = [...saveSlotsRef.current];
    nextSlots[slotIndex] = null;
    saveSlotsRef.current = nextSlots;
    setSaveSlots(nextSlots);
    AsyncStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 2,
        activeSlot: activeSlotRef.current,
        slots: nextSlots,
      } satisfies MultiSlotSaveStore)
    ).catch(() => {});
  };

  const handleRespawnTown = () => {
    nativeFeedback.heal();
    const penalty = Math.floor(player.gold * 0.15);
    setOmen(rollZoneOmen(ZONES.vila.name, true));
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

  const openTab = useCallback((tab: SheetTab) => {
    setSheetTab(tab);
    setSheetOpen(true);
  }, []);

  const isCombatScreen = screen === 'COMBAT' && Boolean(combat);
  const isPlayerCombatTurn = Boolean(combat && combat.turn === 'player');
  const isCombatVictory = Boolean(combat && combat.turn === 'victory');
  const activeVoc = VOCATIONS[player.vocation];

  const handleCombatAnalog = useCallback(
    (dir: MoveDirection) => {
      if (!isCombatScreen || !isPlayerCombatTurn) return;
      if (combatMenuMode === 'root') return;
      const itemCount =
        combatMenuMode === 'skills' ? activeVoc.skills.length : COMBAT_CONSUMABLES.length;
      if (itemCount <= 1) return;

      setCombatCursor((prev) => {
        const col = prev % 2;
        const row = Math.floor(prev / 2);
        let nextCol = col;
        let nextRow = row;
        if (dir.includes('right')) nextCol = 1;
        if (dir.includes('left')) nextCol = 0;
        if (dir.includes('down')) nextRow = 1;
        if (dir.includes('up')) nextRow = 0;
        let nextIdx = nextRow * 2 + nextCol;
        if (nextIdx >= itemCount) nextIdx = itemCount - 1;
        if (nextIdx !== prev) {
          nativeFeedback.click();
        }
        return nextIdx;
      });
    },
    [isCombatScreen, isPlayerCombatTurn, combatMenuMode, activeVoc.skills.length]
  );

  const debugContext = {
    screen,
    zone: player.zone,
    x: player.x,
    y: player.y,
    lv: player.level,
    hp: `${player.hp}/${derived.maxHp}`,
    slot: activeSlot + 1,
    modal: houseStationModal ?? townModal ?? (activeDialogue ? 'dialogue' : activePuzzle ? 'puzzle' : null),
    inCombat: Boolean(combat),
  };

  if (screen === 'TITLE_MENU') {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="light" />
        <TitleScreenNative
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
          debugErrorCount={debugErrorCount}
          onOpenDebug={() => setDebugOpen(true)}
        />
        <DebugOverlayModal
          visible={debugOpen}
          onClose={() => setDebugOpen(false)}
          context={debugContext}
        />
      </SafeAreaView>
    );
  }

  const quest = getCurrentQuestObjective(player.story);
  const crownCount = countFragments(player.story);
  const interactShortLabel = facingEntity
    ? facingEntity.kind === 'npc_healer'
      ? 'TEMPLO'
      : facingEntity.kind === 'npc_merchant'
      ? 'LOJA'
      : facingEntity.kind === 'forge_anvil'
      ? 'BIGORNA'
      : facingEntity.kind === 'bounty_board'
      ? 'CAÇA'
      : facingEntity.kind === 'alchemy_bench'
      ? 'ALQUIMIA'
      : facingEntity.kind === 'bed_rest'
      ? 'DORMIR'
      : facingEntity.kind === 'npc_story'
      ? 'FALAR'
      : facingEntity.kind === 'clue'
      ? 'PISTA'
      : facingEntity.kind === 'puzzle'
      ? 'ENIGMA'
      : facingEntity.kind === 'chest'
      ? 'BAÚ'
      : facingEntity.kind === 'boss' || facingEntity.kind === 'elite'
      ? 'LUTAR'
      : 'LER'
    : 'AÇÃO';

  const handleConfirmCombatCursor = () => {
    if (!combat || combat.turn !== 'player') return;
    if (combatMenuMode === 'skills') {
      const sk = activeVoc.skills[combatCursor];
      if (!sk) return;
      const cd = combat.cooldowns[sk.id] ?? 0;
      const noMp = player.mp < sk.mpCost;
      const noCombo = Boolean(sk.comboRequired && combat.combo < sk.comboRequired);
      if (cd > 0 || noMp || noCombo) {
        nativeFeedback.miss();
        return;
      }
      setCombatMenuMode('root');
      handleUseSkill(sk);
      return;
    }
    if (combatMenuMode === 'items') {
      const item = COMBAT_CONSUMABLES[combatCursor];
      if (!item || player.consumables[item.key] <= 0) {
        nativeFeedback.miss();
        return;
      }
      setCombatMenuMode('root');
      handleUseConsumable(item.key);
    }
  };

  const handleSelectSkillDirect = (sk: SkillDefinition, idx: number) => {
    setCombatCursor(idx);
    if (!combat || combat.turn !== 'player') return;
    const cd = combat.cooldowns[sk.id] ?? 0;
    const noMp = player.mp < sk.mpCost;
    const noCombo = Boolean(sk.comboRequired && combat.combo < sk.comboRequired);
    if (cd > 0 || noMp || noCombo) {
      nativeFeedback.miss();
      return;
    }
    setCombatMenuMode('root');
    handleUseSkill(sk);
  };

  const handleSelectConsumableDirect = (key: CombatConsumableKey, idx: number) => {
    setCombatCursor(idx);
    if (!combat || combat.turn !== 'player' || player.consumables[key] <= 0) {
      nativeFeedback.miss();
      return;
    }
    setCombatMenuMode('root');
    handleUseConsumable(key);
  };

  const activeAnalogHandler = isCombatScreen ? handleCombatAnalog : movePlayer;

  const gamepadActions: GamepadActionMap = isCombatScreen
    ? isCombatVictory
      ? {
          analogHintIdle: 'VITÓRIA!',
          analogHintActive: 'VITÓRIA!',
          analogStepMs: 220,
          btnA: {
            subLabel: 'SEGUIR',
            onPress: handleFinishCombat,
            highlight: true,
            borderColor: COLORS.emerald,
            bgColor: 'rgba(16,185,129,0.34)',
            letterColor: COLORS.emeraldLight,
          },
          btnB: { subLabel: '—', onPress: () => {}, disabled: true },
          btnX: { subLabel: '—', onPress: () => {}, disabled: true },
          btnY: { subLabel: '—', onPress: () => {}, disabled: true },
          selectLabel: 'DADOS',
          onSelect: () => openTab('dice'),
          startLabel: 'TRAMA',
          onStart: () => openTab('map'),
        }
      : combatMenuMode === 'root'
      ? {
          analogHintIdle: 'COMBATE',
          analogHintActive: 'COMBATE',
          analogStepMs: 220,
          btnA: {
            subLabel: 'ATACAR',
            onPress: handleBasicAttack,
            disabled: !isPlayerCombatTurn,
            highlight: true,
            borderColor: COLORS.amberLight,
            bgColor: 'rgba(245,158,11,0.34)',
            letterColor: '#fef08a',
          },
          btnX: {
            subLabel: 'MAGIAS',
            onPress: () => {
              setCombatMenuMode('skills');
              setCombatCursor(0);
            },
            disabled: !isPlayerCombatTurn,
            borderColor: COLORS.sky,
            bgColor: 'rgba(14,165,233,0.22)',
            letterColor: COLORS.skyLight,
          },
          btnY: {
            subLabel: 'DEFESA',
            onPress: handleDefend,
            disabled: !isPlayerCombatTurn,
            borderColor: COLORS.violet,
            bgColor: 'rgba(168,85,247,0.24)',
            letterColor: COLORS.violetLight,
          },
          btnB: {
            subLabel: 'ITENS',
            onPress: () => {
              setCombatMenuMode('items');
              setCombatCursor(0);
            },
            disabled: !isPlayerCombatTurn,
            borderColor: COLORS.rose,
            bgColor: 'rgba(244,63,94,0.24)',
            letterColor: COLORS.roseLight,
          },
          selectLabel: 'FUGIR',
          onSelect: handleFlee,
          selectDisabled: !isPlayerCombatTurn,
          startLabel: 'DADOS',
          onStart: () => openTab('dice'),
        }
      : {
          analogHintIdle: 'ESCOLHER',
          analogHintActive: 'CURSOR',
          analogStepMs: 220,
          btnA: {
            subLabel: 'USAR',
            onPress: handleConfirmCombatCursor,
            disabled: !isPlayerCombatTurn,
            highlight: true,
            borderColor: COLORS.emerald,
            bgColor: 'rgba(16,185,129,0.34)',
            letterColor: COLORS.emeraldLight,
          },
          btnB: {
            subLabel: 'VOLTAR',
            onPress: () => setCombatMenuMode('root'),
            borderColor: COLORS.rose,
            bgColor: 'rgba(244,63,94,0.22)',
            letterColor: COLORS.roseLight,
          },
          btnX: {
            subLabel: 'MAGIAS',
            onPress: () => {
              setCombatMenuMode('skills');
              setCombatCursor(0);
            },
            disabled: !isPlayerCombatTurn,
            borderColor: combatMenuMode === 'skills' ? COLORS.amberLight : COLORS.sky,
            bgColor:
              combatMenuMode === 'skills' ? 'rgba(245,158,11,0.3)' : 'rgba(14,165,233,0.18)',
            letterColor: combatMenuMode === 'skills' ? '#fef08a' : COLORS.skyLight,
          },
          btnY: {
            subLabel: 'ITENS',
            onPress: () => {
              setCombatMenuMode('items');
              setCombatCursor(0);
            },
            disabled: !isPlayerCombatTurn,
            borderColor: combatMenuMode === 'items' ? COLORS.amberLight : COLORS.violet,
            bgColor:
              combatMenuMode === 'items' ? 'rgba(245,158,11,0.3)' : 'rgba(168,85,247,0.18)',
            letterColor: combatMenuMode === 'items' ? '#fef08a' : COLORS.violetLight,
          },
          selectLabel: 'FUGIR',
          onSelect: handleFlee,
          selectDisabled: !isPlayerCombatTurn,
          startLabel: 'DADOS',
          onStart: () => openTab('dice'),
        }
    : {
        analogHintIdle: 'TOQUE E ARRASTE',
        analogHintActive: 'MOVENDO',
        analogStepMs: STEP_DURATION_MS,
        btnA: {
          subLabel: interactShortLabel,
          onPress: handleInteractAction,
          highlight: Boolean(facingEntity),
        },
        btnB: {
          subLabel: `HP ${player.consumables.healthPotion}`,
          onPress: () => {
            nativeFeedback.heal();
            handleQuickHealOutside();
          },
          disabled: player.consumables.healthPotion <= 0,
        },
        btnX: {
          subLabel: 'MAPA',
          onPress: () => openTab('map'),
        },
        btnY: {
          subLabel: 'd20',
          onPress: () => {
            nativeFeedback.dice();
            handleRerollOmen();
          },
          disabled: zone.dangerTier === 0,
        },
        selectLabel: 'DADOS',
        onSelect: () => openTab('dice'),
        startLabel: 'TRAMA',
        onStart: () => openTab('map'),
      };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />

      {/* Compact Top HUD Bar */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.topZone} numberOfLines={1}>
            {zone.name} ·{' '}
            <Text style={{ color: OMEN_COLORS[omen.tier] }}>
              d20 [{omen.roll}]
            </Text>
          </Text>
          <Text style={styles.topVitals}>
            HP {player.hp}/{derived.maxHp} · MP {player.mp}/{derived.maxMp} · {player.gold}gp · Nv.
            {player.level}
          </Text>
        </View>
        <Pressable
          onPress={() => setDebugOpen(true)}
          style={[
            styles.topBtn,
            debugErrorCount > 0 && { borderColor: COLORS.rose, backgroundColor: COLORS.roseBg },
          ]}
        >
          <Text
            style={[
              styles.topBtnText,
              debugErrorCount > 0 && { color: COLORS.roseLight },
            ]}
          >
            {debugErrorCount > 0 ? `🐞${debugErrorCount}` : '🐞'}
          </Text>
        </Pressable>
        <Pressable onPress={toggleOrientation} style={styles.topBtn}>
          <Text style={styles.topBtnText}>{isLandscape ? 'Em pé' : 'Deitado'}</Text>
        </Pressable>
        <Pressable
          onPress={() => {
            const nextSlots = [...saveSlotsRef.current];
            nextSlots[activeSlotRef.current] = { player, omen, savedAt: Date.now() };
            saveSlotsRef.current = nextSlots;
            setSaveSlots(nextSlots);
            AsyncStorage.setItem(
              SAVE_KEY,
              JSON.stringify({
                version: 2,
                activeSlot: activeSlotRef.current,
                slots: nextSlots,
              } satisfies MultiSlotSaveStore)
            ).catch(() => {});
            prunePixelCaches();
            setScreen('TITLE_MENU');
          }}
          style={styles.topBtn}
        >
          <Text style={styles.topBtnText}>Menu</Text>
        </Pressable>
      </View>

      {/* Unified Console Shell (Exploration + Combat BOTH driven by the Gamepad!) */}
      {isLandscape ? (
        <View style={styles.landscapeRow}>
          <LandscapeLeftGripNative
            onMove={activeAnalogHandler}
            onOpenTab={openTab}
            actions={gamepadActions}
            statPoints={player.statPoints}
          />
          <View style={styles.landscapeCenter}>
            {isCombatScreen && combat ? (
              <BattleSceneNative
                player={player}
                combat={combat}
                omen={omen}
                menuMode={combatMenuMode}
                cursorIndex={combatCursor}
                compactLandscape
                onSelectSkill={handleSelectSkillDirect}
                onSelectConsumable={handleSelectConsumableDirect}
                onFinishCombat={handleFinishCombat}
              />
            ) : (
              <>
                <WorldMapView
                  zone={zone}
                  player={player}
                  walkStep={walkStep}
                  onTileTap={handleTileTap}
                  tapTarget={tapTarget}
                  compactLandscape
                />
                <Text style={styles.landscapeStatus} numberOfLines={1}>
                  {statusBanner}
                </Text>
              </>
            )}
          </View>
          <LandscapeRightGripNative
            onOpenTab={openTab}
            actions={gamepadActions}
            bagCount={player.inventory.length}
          />
        </View>
      ) : (
        <View style={styles.portraitCol}>
          {isCombatScreen && combat ? (
            <BattleSceneNative
              player={player}
              combat={combat}
              omen={omen}
              menuMode={combatMenuMode}
              cursorIndex={combatCursor}
              onSelectSkill={handleSelectSkillDirect}
              onSelectConsumable={handleSelectConsumableDirect}
              onFinishCombat={handleFinishCombat}
            />
          ) : (
            <>
              {/* Active Quest Strip */}
              <Pressable onPress={() => openTab('map')} style={styles.questStrip}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.questAct}>
                    {quest.actLabel} · {quest.targetZone}
                  </Text>
                  <Text style={styles.questTitle} numberOfLines={1}>
                    {quest.title}
                  </Text>
                </View>
                <Text style={styles.crownTag}>Coroa {crownCount}/3</Text>
              </Pressable>

              {/* Native Pixel Art World Viewport */}
              <WorldMapView
                zone={zone}
                player={player}
                walkStep={walkStep}
                onTileTap={handleTileTap}
                tapTarget={tapTarget}
              />

              {/* Status Message Strip */}
              <View style={styles.statusStrip}>
                <Text style={styles.statusText} numberOfLines={2}>
                  {statusBanner}
                </Text>
              </View>
            </>
          )}

          {/* Authentic Console Gamepad Deck — drives Exploration AND Combat */}
          <GamepadDeck
            onMove={activeAnalogHandler}
            onOpenTab={openTab}
            actions={gamepadActions}
            statPoints={player.statPoints}
            bagCount={player.inventory.length}
          />
        </View>
      )}

      {/* Adventurer Sheet Drawer */}
      <AdventurerSheetNative
        visible={sheetOpen}
        activeTab={sheetTab}
        onTabChange={setSheetTab}
        onClose={() => setSheetOpen(false)}
        player={player}
        omen={omen}
        diceLog={diceLog}
        inCombat={screen === 'COMBAT'}
        onAllocateStat={handleAllocateStat}
        onEquipItem={handleEquipItem}
        onUnequipSlot={handleUnequipSlot}
        onDiscardItem={(id) =>
          setPlayer((p) => ({ ...p, inventory: p.inventory.filter((i) => i.id !== id) }))
        }
        onTeleportTown={() => {
          setSheetOpen(false);
          enterZone('vila', 13, 11);
        }}
        onRerollOmen={() => {
          setSheetOpen(false);
          handleRerollOmen();
        }}
      />

      {/* Interactive Modals */}
      {townModal && (
        <TownModalNative
          mode={townModal}
          player={player}
          onClose={() => setTownModal(null)}
          onHealFree={() => {
            nativeFeedback.heal();
            setPlayer((p) => ({ ...p, hp: derived.maxHp, mp: derived.maxMp }));
            setStatusBanner('Vida e Mana restauradas pela Sacerdotisa Lyra!');
          }}
          onBuyBlessing={() => {
            if (player.gold < 45) return;
            nativeFeedback.levelUp();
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
          }}
          onBuyConsumable={(item, cost) => {
            if (player.gold < cost) return;
            nativeFeedback.loot();
            setPlayer((p) => ({
              ...p,
              gold: p.gold - cost,
              consumables: { ...p.consumables, [item]: p.consumables[item] + 1 },
            }));
          }}
          onBuyMysteryGear={() => {
            if (player.gold < 75 || player.inventory.length >= 24) return;
            const forged = generateProceduralLoot({
              level: player.level,
              dangerTier: Math.max(1, Math.min(4, Math.ceil(player.level / 2))),
              lootQualityBonus: 22,
              guaranteedMinRarity: 'uncommon',
            });
            nativeFeedback.levelUp();
            setPlayer((p) => ({
              ...p,
              gold: p.gold - 75,
              inventory: [forged, ...p.inventory],
            }));
            setStatusBanner(`Forjado: ${forged.name}!`);
          }}
          onSellItem={(itemId) => {
            const target = player.inventory.find((i) => i.id === itemId);
            if (!target) return;
            nativeFeedback.loot();
            setPlayer((p) => ({
              ...p,
              gold: p.gold + target.value,
              inventory: p.inventory.filter((i) => i.id !== itemId),
            }));
          }}
          onSellAllCommon={() => {
            const commons = player.inventory.filter((i) => i.rarity === 'common');
            if (commons.length === 0) return;
            const totalGold = commons.reduce((s, i) => s + i.value, 0);
            nativeFeedback.loot();
            setPlayer((p) => ({
              ...p,
              gold: p.gold + totalGold,
              inventory: p.inventory.filter((i) => i.rarity !== 'common'),
            }));
          }}
        />
      )}

      {houseStationModal && (
        <ForgeModalNative
          mode={houseStationModal}
          player={player}
          onClose={() => setHouseStationModal(null)}
          onCraftRecipe={(recipe: ForgeRecipe) => {
            if (
              player.gold < recipe.goldCost ||
              !hasMaterials(player.materials, recipe.materials)
            )
              return;
            nativeFeedback.loot();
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
            if (
              !plan ||
              player.gold < plan.goldCost ||
              !hasMaterials(player.materials, plan.materials)
            )
              return;
            nativeFeedback.levelUp();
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
            if (
              !current ||
              player.gold < rune.goldCost ||
              !hasMaterials(player.materials, rune.materials)
            )
              return;
            nativeFeedback.spell();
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
            if (
              player.gold < recipe.goldCost ||
              !hasMaterials(player.materials, recipe.materials)
            )
              return;
            nativeFeedback.heal();
            setPlayer((prev) => ({
              ...prev,
              gold: prev.gold - recipe.goldCost,
              materials: spendMaterials(prev.materials, recipe.materials),
              consumables: {
                ...prev.consumables,
                [recipe.consumableKey]:
                  prev.consumables[recipe.consumableKey] + recipe.quantity,
              },
            }));
            setStatusBanner(`Alquimia concluída: ${recipe.name} adicionadas à mochila!`);
          }}
          onClaimContract={(contract: HuntContract) => {
            if ((player.bountiesClaimed ?? []).includes(contract.id)) return;
            if (getContractProgress(player, contract) < contract.targetKills) return;
            nativeFeedback.levelUp();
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

      {eventModal && (
        <DndEventModalNative
          modal={eventModal}
          player={player}
          omen={omen}
          onRoll={handleRollEventCheck}
          onClose={() => setEventModal(null)}
        />
      )}

      {activePuzzle && (
        <PuzzleModalNative
          puzzle={activePuzzle}
          onSolve={handleSolvePuzzle}
          onClose={() => setActivePuzzle(null)}
        />
      )}

      {activeDialogue && (
        <DialogueModalNative
          dialogue={activeDialogue}
          player={player}
          onAdvance={handleDialogueAdvance}
          onChoice={handleDialogueChoice}
        />
      )}

      {screen === 'GAME_OVER' && (
        <DefeatModalNative player={player} onRespawn={handleRespawnTown} />
      )}

      <DebugOverlayModal
        visible={debugOpen}
        onClose={() => setDebugOpen(false)}
        context={debugContext}
      />
    </SafeAreaView>
  );
}

class NativeErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string; stack: string; componentStack: string; debugOpen: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      stack: '',
      componentStack: '',
      debugOpen: false,
    };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error?.message || 'Erro inesperado',
      stack: error?.stack || '',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const compStack = info?.componentStack || '';
    this.setState({ componentStack: compStack });
    logError('ErrorBoundary', error, { fatal: true, componentStack: compStack });
  }

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={[styles.safe, { padding: 16, gap: 10, justifyContent: 'center' }]}>
          <Text style={{ color: COLORS.roseLight, fontSize: 16, fontWeight: '900', textAlign: 'center' }}>
            🐞 Erro Detectado no APK
          </Text>
          <Text style={{ color: COLORS.amberLight, fontSize: 12, fontWeight: '700', textAlign: 'center' }} selectable>
            {this.state.message}
          </Text>
          <ScrollView
            style={{
              maxHeight: 280,
              backgroundColor: COLORS.surface,
              borderWidth: 1,
              borderColor: COLORS.rose,
              borderRadius: 10,
              padding: 10,
            }}
          >
            <Text style={{ color: '#fecdd3', fontSize: 10, fontFamily: 'monospace' }} selectable>
              {this.state.stack || '(sem stack trace)'}
              {this.state.componentStack ? `\n\n${this.state.componentStack}` : ''}
            </Text>
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
            <Pressable
              onPress={() => {
                Share.share({
                  title: 'Crash Log - Crônicas de Thaisgard',
                  message: buildDebugReport({ boundaryMessage: this.state.message }),
                }).catch(() => {});
              }}
              style={{
                backgroundColor: COLORS.amber,
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderRadius: 10,
              }}
            >
              <Text style={{ color: '#0f172a', fontWeight: '900', fontSize: 12 }}>
                📤 Copiar / Enviar Log
              </Text>
            </Pressable>
            <Pressable
              onPress={() => this.setState({ debugOpen: true })}
              style={{
                backgroundColor: COLORS.surfaceAlt,
                borderWidth: 1,
                borderColor: COLORS.border,
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderRadius: 10,
              }}
            >
              <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 12 }}>
                Abrir Debug
              </Text>
            </Pressable>
          </View>
          <Pressable
            onPress={() =>
              this.setState({
                hasError: false,
                message: '',
                stack: '',
                componentStack: '',
                debugOpen: false,
              })
            }
            style={{
              alignSelf: 'center',
              backgroundColor: COLORS.surfaceRaised,
              paddingHorizontal: 18,
              paddingVertical: 9,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: COLORS.border,
            }}
          >
            <Text style={{ color: COLORS.text, fontWeight: '800', fontSize: 12 }}>
              Tentar Novamente
            </Text>
          </Pressable>
          <DebugOverlayModal
            visible={this.state.debugOpen}
            onClose={() => this.setState({ debugOpen: false })}
          />
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <NativeErrorBoundary>
        <ThaisgardNativeGame />
      </NativeErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  topZone: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },
  topVitals: {
    color: COLORS.amberLight,
    fontSize: 11,
    fontFamily: 'monospace',
  },
  topBtn: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  topBtnText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '700',
  },
  bodyPad: {
    flex: 1,
    padding: 10,
  },
  portraitCol: {
    flex: 1,
    padding: 10,
    gap: 8,
    justifyContent: 'space-between',
  },
  questStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 7,
    gap: 8,
  },
  questAct: {
    color: COLORS.amberLight,
    fontSize: 10,
    fontWeight: '800',
  },
  questTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  crownTag: {
    color: COLORS.amberLight,
    fontSize: 11,
    fontFamily: 'monospace',
    fontWeight: '800',
  },
  statusStrip: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  statusText: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 16,
  },
  landscapeRow: {
    flex: 1,
    flexDirection: 'row',
    padding: 6,
    gap: 8,
    alignItems: 'center',
  },
  landscapeCenter: {
    flex: 1,
    height: '100%',
    gap: 4,
  },
  landscapeStatus: {
    color: COLORS.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
});
