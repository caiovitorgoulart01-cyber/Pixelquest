import { Dimensions, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type DebugLogLevel = 'info' | 'warn' | 'error' | 'fatal' | 'crumb';

export interface DebugLogEntry {
  id: number;
  ts: string;
  level: DebugLogLevel;
  source: string;
  message: string;
  stack?: string;
  componentStack?: string;
}

interface PersistedDebugStore {
  version: 1;
  savedAt: number;
  lastCrash: DebugLogEntry | null;
  entries: DebugLogEntry[];
}

const DEBUG_STORAGE_KEY = 'thaisgard_debug_logs_v1';
const MAX_ENTRIES = 120;

let nextId = 1;
let installed = false;
let entries: DebugLogEntry[] = [];
let lastCrash: DebugLogEntry | null = null;
let loadedFromDisk = false;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function timeNow(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

function safeStringify(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function notify() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Never crash inside logger listener
    }
  });
}

function persistNow() {
  const payload: PersistedDebugStore = {
    version: 1,
    savedAt: Date.now(),
    lastCrash,
    entries: entries.slice(0, MAX_ENTRIES),
  };
  AsyncStorage.setItem(DEBUG_STORAGE_KEY, JSON.stringify(payload)).catch(() => {});
}

function schedulePersist(immediate = false) {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (immediate) {
    persistNow();
    return;
  }
  persistTimer = setTimeout(() => {
    persistTimer = null;
    persistNow();
  }, 350);
}

export function subscribeDebugLogs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDebugSnapshot(): {
  entries: DebugLogEntry[];
  lastCrash: DebugLogEntry | null;
  errorCount: number;
} {
  let errorCount = lastCrash ? 1 : 0;
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].level === 'error' || entries[i].level === 'fatal') {
      errorCount += 1;
    }
  }
  return { entries: [...entries], lastCrash, errorCount };
}

export async function loadPersistedDebugLogs(): Promise<void> {
  if (loadedFromDisk) return;
  loadedFromDisk = true;
  try {
    const raw = await AsyncStorage.getItem(DEBUG_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<PersistedDebugStore>;
    const prevCrash = parsed.lastCrash ?? null;
    const prevEntries = Array.isArray(parsed.entries) ? parsed.entries : [];

    // Preserve previous session crash so a force-closed APK shows why it crashed on next open
    if (prevCrash && !lastCrash) {
      lastCrash = prevCrash;
    }
    if (prevEntries.length > 0) {
      const marker: DebugLogEntry = {
        id: nextId++,
        ts: timeNow(),
        level: 'info',
        source: 'session',
        message: '--- Sessão anterior carregada do disco ---',
      };
      const merged = [
        ...entries,
        marker,
        ...prevEntries.map((e) => ({ ...e, id: nextId++ })),
      ];
      entries = merged.slice(0, MAX_ENTRIES);
    }
    notify();
  } catch {
    // Ignore storage corruption inside debug logger
  }
}

export function logDebug(
  level: DebugLogLevel,
  source: string,
  message: string,
  extra?: { stack?: string; componentStack?: string }
): DebugLogEntry {
  const entry: DebugLogEntry = {
    id: nextId++,
    ts: timeNow(),
    level,
    source,
    message: message.slice(0, 1200),
    stack: extra?.stack?.slice(0, 3500),
    componentStack: extra?.componentStack?.slice(0, 2000),
  };
  entries = [entry, ...entries].slice(0, MAX_ENTRIES);
  if (level === 'fatal' || level === 'error') {
    if (level === 'fatal' || !lastCrash) {
      lastCrash = entry;
    }
  }
  notify();
  schedulePersist(level === 'fatal' || level === 'error');
  return entry;
}

export function logCrumb(source: string, message: string): void {
  logDebug('crumb', source, message);
}

export function logError(
  source: string,
  error: unknown,
  options?: { fatal?: boolean; componentStack?: string }
): DebugLogEntry {
  const isErr = error instanceof Error;
  const msg = isErr
    ? `${error.name || 'Error'}: ${error.message || '(sem mensagem)'}`
    : safeStringify(error);
  const stack = isErr ? error.stack : undefined;
  return logDebug(options?.fatal ? 'fatal' : 'error', source, msg, {
    stack,
    componentStack: options?.componentStack,
  });
}

export function clearDebugLogs(): void {
  entries = [];
  lastCrash = null;
  notify();
  AsyncStorage.removeItem(DEBUG_STORAGE_KEY).catch(() => {});
}

export function installGlobalDebugHandlers(): void {
  if (installed) return;
  installed = true;

  const win = Dimensions.get('window');
  const hermesActive = Boolean((globalThis as Record<string, unknown>).HermesInternal);
  logDebug(
    'info',
    'boot',
    `App iniciado · Android ${Platform.Version} · ${Math.round(win.width)}x${Math.round(
      win.height
    )} · Hermes=${hermesActive ? 'ON' : 'OFF'} · DEV=${__DEV__ ? 'ON' : 'OFF'}`
  );

  // Intercept console.error and console.warn non-destructively
  const origError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      const msg = args.map(safeStringify).join(' ');
      if (msg && !msg.includes('DEBUG_LOGGER_INTERNAL')) {
        const firstErr = args.find((a) => a instanceof Error) as Error | undefined;
        logDebug('error', 'console.error', msg, { stack: firstErr?.stack });
      }
    } catch {
      // ignore
    }
    origError(...args);
  };

  const origWarn = console.warn.bind(console);
  console.warn = (...args: unknown[]) => {
    try {
      const msg = args.map(safeStringify).join(' ');
      if (msg) {
        logDebug('warn', 'console.warn', msg);
      }
    } catch {
      // ignore
    }
    origWarn(...args);
  };

  // Capture global JS exceptions (even fatal crashes outside React)
  const errorUtils = (
    globalThis as {
      ErrorUtils?: {
        getGlobalHandler?: () => (err: unknown, isFatal?: boolean) => void;
        setGlobalHandler?: (fn: (err: unknown, isFatal?: boolean) => void) => void;
      };
    }
  ).ErrorUtils;

  if (errorUtils?.setGlobalHandler) {
    const prevHandler = errorUtils.getGlobalHandler?.();
    errorUtils.setGlobalHandler((err: unknown, isFatal?: boolean) => {
      try {
        logError(isFatal ? 'GlobalFatal' : 'GlobalJS', err, { fatal: Boolean(isFatal) });
        // Force immediate disk flush before RN terminates the process
        persistNow();
      } catch {
        // ignore
      }
      if (prevHandler) {
        prevHandler(err, isFatal);
      }
    });
  }

  // Capture unhandled promise rejections when supported by the runtime
  const g = globalThis as {
    onunhandledrejection?: ((ev: { reason?: unknown }) => void) | null;
  };
  const prevRejection = g.onunhandledrejection;
  g.onunhandledrejection = (ev: { reason?: unknown }) => {
    try {
      logError('UnhandledPromise', ev?.reason ?? 'Promise rejection sem motivo');
    } catch {
      // ignore
    }
    if (typeof prevRejection === 'function') {
      prevRejection(ev);
    }
  };
}

export function buildDebugReport(context?: Record<string, unknown>): string {
  const win = Dimensions.get('window');
  const hermesActive = Boolean((globalThis as Record<string, unknown>).HermesInternal);
  const lines: string[] = [
    '=== CRÔNICAS DE THAISGARD — RELATÓRIO DE DEBUG APK ===',
    `Data: ${new Date().toISOString()}`,
    `OS: ${Platform.OS} ${Platform.Version}`,
    `Tela: ${Math.round(win.width)}x${Math.round(win.height)} (scale ${win.scale})`,
    `Hermes: ${hermesActive ? 'SIM' : 'NÃO'} | __DEV__: ${__DEV__ ? 'SIM' : 'NÃO'}`,
  ];

  if (context) {
    lines.push(`Estado: ${safeStringify(context)}`);
  }

  if (lastCrash) {
    lines.push('');
    lines.push('--- ÚLTIMO ERRO / CRASH ---');
    lines.push(`[${lastCrash.ts}] [${lastCrash.level.toUpperCase()}] ${lastCrash.source}`);
    lines.push(lastCrash.message);
    if (lastCrash.stack) {
      lines.push('Stack:');
      lines.push(lastCrash.stack);
    }
    if (lastCrash.componentStack) {
      lines.push('ComponentStack:');
      lines.push(lastCrash.componentStack);
    }
  }

  lines.push('');
  lines.push(`--- LOGS RECENTES (${entries.length}) ---`);
  for (const e of entries.slice(0, 60)) {
    lines.push(`[${e.ts}] [${e.level.toUpperCase()}] ${e.source}: ${e.message}`);
  }

  return lines.join('\n');
}
