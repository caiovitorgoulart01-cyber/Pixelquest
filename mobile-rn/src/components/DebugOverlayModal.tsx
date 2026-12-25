import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  buildDebugReport,
  clearDebugLogs,
  getDebugSnapshot,
  logDebug,
  subscribeDebugLogs,
  type DebugLogEntry,
  type DebugLogLevel,
} from '../debugLogger';
import { COLORS } from '../theme';

interface DebugOverlayModalProps {
  visible: boolean;
  onClose: () => void;
  context?: Record<string, unknown>;
}

const LEVEL_COLORS: Record<DebugLogLevel, string> = {
  fatal: '#fb7185',
  error: '#f87171',
  warn: '#fcd34d',
  info: '#7dd3fc',
  crumb: '#94a3b8',
};

const LEVEL_BG: Record<DebugLogLevel, string> = {
  fatal: 'rgba(244,63,94,0.22)',
  error: 'rgba(239,68,68,0.14)',
  warn: 'rgba(245,158,11,0.12)',
  info: 'rgba(56,189,248,0.1)',
  crumb: 'rgba(148,163,184,0.06)',
};

export const DebugOverlayModal: React.FC<DebugOverlayModalProps> = ({
  visible,
  onClose,
  context,
}) => {
  const [snap, setSnap] = useState(() => getDebugSnapshot());
  const [filter, setFilter] = useState<'all' | 'errors' | 'crumbs'>('all');
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    setSnap(getDebugSnapshot());
    return subscribeDebugLogs(() => setSnap(getDebugSnapshot()));
  }, [visible]);

  const filtered = snap.entries.filter((e: DebugLogEntry) => {
    if (filter === 'errors') return e.level === 'error' || e.level === 'fatal' || e.level === 'warn';
    if (filter === 'crumbs') return e.level === 'crumb' || e.level === 'info';
    return true;
  });

  const handleShare = async () => {
    try {
      const report = buildDebugReport(context);
      await Share.share({
        title: 'Relatório Debug - Crônicas de Thaisgard',
        message: report,
      });
      setShareNote('Relatório aberto para compartilhar/copiar.');
    } catch {
      setShareNote('Não foi possível abrir o compartilhamento.');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>🐞 Console Debug Offline</Text>
              <Text style={styles.sub}>
                {snap.entries.length} eventos · {snap.errorCount} erro(s)/aviso(s) fatal
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          {/* Actions Row */}
          <View style={styles.actionsRow}>
            <Pressable onPress={handleShare} style={[styles.actBtn, styles.shareBtn]}>
              <Text style={styles.shareBtnText}>📤 Exportar / Copiar</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                logDebug('info', 'debug-test', 'Teste manual de captura offline OK.');
                setShareNote('Log de teste registrado e salvo no celular.');
              }}
              style={styles.actBtn}
            >
              <Text style={styles.actBtnText}>Testar</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                clearDebugLogs();
                setShareNote('Logs limpos.');
              }}
              style={styles.actBtn}
            >
              <Text style={[styles.actBtnText, { color: COLORS.roseLight }]}>Limpar</Text>
            </Pressable>
          </View>

          {shareNote && <Text style={styles.noteText}>{shareNote}</Text>}

          {/* Filter Pills */}
          <View style={styles.filterRow}>
            {(
              [
                { id: 'all', label: `Tudo (${snap.entries.length})` },
                { id: 'errors', label: 'Erros & Avisos' },
                { id: 'crumbs', label: 'Ações' },
              ] as const
            ).map((f) => (
              <Pressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[styles.filterBtn, filter === f.id && styles.filterBtnActive]}
              >
                <Text
                  style={[
                    styles.filterText,
                    filter === f.id && { color: COLORS.amberLight },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {/* Highlighted Last Crash */}
            {snap.lastCrash && (
              <View style={styles.crashBox}>
                <Text style={styles.crashTitle}>
                  ⚠ ÚLTIMO CRASH ({snap.lastCrash.ts} · {snap.lastCrash.source})
                </Text>
                <Text style={styles.crashMsg} selectable>
                  {snap.lastCrash.message}
                </Text>
                {snap.lastCrash.stack ? (
                  <Text style={styles.stackText} selectable>
                    {snap.lastCrash.stack}
                  </Text>
                ) : null}
                {snap.lastCrash.componentStack ? (
                  <Text style={styles.stackText} selectable>
                    {snap.lastCrash.componentStack}
                  </Text>
                ) : null}
              </View>
            )}

            {/* Current Context */}
            {context && (
              <View style={styles.ctxBox}>
                <Text style={styles.ctxText} selectable>
                  Estado atual: {JSON.stringify(context)}
                </Text>
              </View>
            )}

            {/* Log List */}
            {filtered.length === 0 ? (
              <Text style={styles.emptyText}>Nenhum registro neste filtro.</Text>
            ) : (
              filtered.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.logRow,
                    {
                      backgroundColor: LEVEL_BG[item.level],
                      borderColor: LEVEL_COLORS[item.level],
                    },
                  ]}
                >
                  <Text style={[styles.logMeta, { color: LEVEL_COLORS[item.level] }]}>
                    [{item.ts}] {item.level.toUpperCase()} · {item.source}
                  </Text>
                  <Text style={styles.logMsg} selectable>
                    {item.message}
                  </Text>
                  {item.stack ? (
                    <Text style={styles.stackMini} selectable>
                      {item.stack}
                    </Text>
                  ) : null}
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 6, 12, 0.9)',
    justifyContent: 'center',
    padding: 10,
  },
  panel: {
    height: '90%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.amber,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  title: {
    color: COLORS.amberLight,
    fontSize: 14,
    fontWeight: '900',
  },
  sub: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '800',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  actBtn: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: 'center',
  },
  shareBtn: {
    flex: 1,
    backgroundColor: COLORS.amber,
    borderColor: COLORS.amber,
  },
  shareBtnText: {
    color: '#0d1117',
    fontSize: 11.5,
    fontWeight: '900',
  },
  actBtnText: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '800',
  },
  noteText: {
    color: COLORS.emeraldLight,
    fontSize: 10.5,
    paddingHorizontal: 12,
    paddingTop: 5,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  filterBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: 'center',
  },
  filterBtnActive: {
    borderColor: COLORS.amber,
    backgroundColor: COLORS.amberBg,
  },
  filterText: {
    color: COLORS.textMuted,
    fontSize: 10.5,
    fontWeight: '800',
  },
  body: {
    padding: 12,
    gap: 8,
    paddingBottom: 24,
  },
  crashBox: {
    backgroundColor: 'rgba(136,19,55,0.35)',
    borderWidth: 1.5,
    borderColor: COLORS.rose,
    borderRadius: 10,
    padding: 10,
    gap: 5,
  },
  crashTitle: {
    color: COLORS.roseLight,
    fontSize: 11,
    fontWeight: '900',
  },
  crashMsg: {
    color: '#ffe4e6',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  stackText: {
    color: '#fecdd3',
    fontSize: 9.5,
    fontFamily: 'monospace',
    lineHeight: 13,
  },
  ctxBox: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 8,
    padding: 8,
  },
  ctxText: {
    color: COLORS.skyLight,
    fontSize: 10,
    fontFamily: 'monospace',
  },
  logRow: {
    borderLeftWidth: 3,
    borderRadius: 7,
    padding: 8,
    gap: 2,
  },
  logMeta: {
    fontSize: 9.5,
    fontWeight: '800',
    fontFamily: 'monospace',
  },
  logMsg: {
    color: COLORS.text,
    fontSize: 10.5,
    lineHeight: 14,
    fontFamily: 'monospace',
  },
  stackMini: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontFamily: 'monospace',
    marginTop: 2,
  },
  emptyText: {
    color: COLORS.textDim,
    fontSize: 12,
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 18,
  },
});
