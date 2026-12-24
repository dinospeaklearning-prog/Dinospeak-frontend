import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { radii } from './tokens';

export interface LeaveConfirmationSpec {
  title: string;
  message: string;
  stayLabel?: string;
  leaveLabel?: string;
}

interface BackStepEntry {
  id: string;
  onBack: () => void;
  confirmLeave?: () => LeaveConfirmationSpec | null;
}

export interface NavigationHistoryContextValue {
  depth: number;
  goBack: () => boolean;
  registerStep: (
    id: string,
    onBack: () => void,
    confirmLeave?: () => LeaveConfirmationSpec | null
  ) => () => void;
}

const NavigationHistoryContext = createContext<NavigationHistoryContextValue | null>(null);

export function NavigationHistoryProvider({ children }: { children: React.ReactNode }) {
  const stackRef = useRef<BackStepEntry[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<{
    entry: BackStepEntry;
    spec: LeaveConfirmationSpec;
    openedFromPopState: boolean;
  } | null>(null);

  const ignorePopCountRef = useRef(0);
  const suppressPushUntilRef = useRef(0);

  const executePopEntry = useCallback((entry: BackStepEntry) => {
    stackRef.current = stackRef.current.filter((item) => item.id !== entry.id);
    entry.onBack();
  }, []);

  const handleSystemPop = useCallback(
    (fromPopState = false): boolean => {
      if (stackRef.current.length === 0) return false;
      const top = stackRef.current[stackRef.current.length - 1];
      const spec = top.confirmLeave?.() ?? null;
      if (spec) {
        setPendingConfirm({ entry: top, spec, openedFromPopState: fromPopState });
        return true;
      }
      if (fromPopState) {
        suppressPushUntilRef.current = Date.now() + 120;
      }
      executePopEntry(top);
      return true;
    },
    [executePopEntry]
  );

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onPopState = () => {
        if (ignorePopCountRef.current > 0) {
          ignorePopCountRef.current -= 1;
          return;
        }
        void handleSystemPop(true);
      };
      window.addEventListener('popstate', onPopState);
      return () => window.removeEventListener('popstate', onPopState);
    }

    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      return handleSystemPop(false);
    });
    return () => sub.remove();
  }, [handleSystemPop]);

  const registerStep = useCallback(
    (
      id: string,
      onBack: () => void,
      confirmLeave?: () => LeaveConfirmationSpec | null
    ): (() => void) => {
      const existingIdx = stackRef.current.findIndex((s) => s.id === id);
      if (existingIdx >= 0) {
        stackRef.current[existingIdx] = { id, onBack, confirmLeave };
      } else {
        stackRef.current.push({ id, onBack, confirmLeave });
        const shouldPushWeb =
          Platform.OS === 'web' &&
          typeof window !== 'undefined' &&
          Date.now() > suppressPushUntilRef.current;
        if (shouldPushWeb) {
          try {
            const curState = window.history.state as { dinoIndex?: number } | null;
            const prevIdx =
              curState && typeof curState.dinoIndex === 'number' ? curState.dinoIndex : 0;
            const nextIdx = prevIdx + 1;
            window.history.pushState(
              { dinoIndex: nextIdx },
              '',
              window.location.href
            );
          } catch {
            // ignore restricted history hosts
          }
        }
      }

      return () => {
        const idx = stackRef.current.findIndex((s) => s.id === id);
        if (idx === -1) return;
        stackRef.current.splice(idx, 1);
      };
    },
    []
  );

  const goBack = useCallback((): boolean => {
    if (stackRef.current.length === 0) return false;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const curState = window.history.state as { dinoIndex?: number } | null;
      if (curState && typeof curState.dinoIndex === 'number' && curState.dinoIndex > 0) {
        window.history.back();
        return true;
      }
    }
    return handleSystemPop(false);
  }, [handleSystemPop]);

  // Keep provider value reference completely stable so nested useRegisterBackStep
  // effects never tear down and re-register out of parent->child order.
  const contextValue = useMemo<NavigationHistoryContextValue>(
    () => ({
      depth: 0,
      goBack,
      registerStep,
    }),
    [goBack, registerStep]
  );

  return (
    <NavigationHistoryContext.Provider value={contextValue}>
      {children}
      <Modal
        visible={Boolean(pendingConfirm)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          const target = pendingConfirm;
          setPendingConfirm(null);
          if (target?.openedFromPopState && Platform.OS === 'web' && typeof window !== 'undefined') {
            ignorePopCountRef.current += 1;
            try {
              window.history.forward();
            } catch {
              ignorePopCountRef.current = Math.max(0, ignorePopCountRef.current - 1);
            }
          }
        }}
      >
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <Text style={styles.title}>{pendingConfirm?.spec.title}</Text>
            <Text style={styles.msg}>{pendingConfirm?.spec.message}</Text>
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const target = pendingConfirm;
                  setPendingConfirm(null);
                  if (
                    target?.openedFromPopState &&
                    Platform.OS === 'web' &&
                    typeof window !== 'undefined'
                  ) {
                    ignorePopCountRef.current += 1;
                    try {
                      window.history.forward();
                    } catch {
                      ignorePopCountRef.current = Math.max(0, ignorePopCountRef.current - 1);
                    }
                  }
                }}
                style={styles.stayBtn}
              >
                <Text style={styles.stayTxt}>
                  {pendingConfirm?.spec.stayLabel || 'Stay'}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const target = pendingConfirm;
                  setPendingConfirm(null);
                  if (target) {
                    if (target.openedFromPopState) {
                      suppressPushUntilRef.current = Date.now() + 120;
                    }
                    executePopEntry(target.entry);
                  }
                }}
                style={styles.leaveBtn}
              >
                <Text style={styles.leaveTxt}>
                  {pendingConfirm?.spec.leaveLabel || 'Leave'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </NavigationHistoryContext.Provider>
  );
}

export function useNavigationHistory(): NavigationHistoryContextValue | null {
  return useContext(NavigationHistoryContext);
}

/** Hook for screens/nested views to join the single-step Back navigation stack automatically. */
export function useRegisterBackStep(
  active: boolean,
  stepId: string,
  onBack: () => void,
  confirmLeave?: () => LeaveConfirmationSpec | null
) {
  const ctx = useNavigationHistory();
  const onBackRef = useRef(onBack);
  const confirmRef = useRef(confirmLeave);
  onBackRef.current = onBack;
  confirmRef.current = confirmLeave;

  useEffect(() => {
    if (!ctx || !active) return;
    return ctx.registerStep(
      stepId,
      () => onBackRef.current(),
      confirmRef.current ? () => confirmRef.current?.() ?? null : undefined
    );
  }, [ctx, active, stepId]);
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: radii.xl,
    borderWidth: 2,
    borderColor: '#FDE68A',
    padding: 18,
    gap: 12,
  },
  title: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  msg: { fontSize: 13.5, fontWeight: '600', color: '#475569', lineHeight: 19 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  stayBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  stayTxt: { fontSize: 13, fontWeight: '800', color: '#1E293B' },
  leaveBtn: {
    backgroundColor: '#DC2626',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  leaveTxt: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
});
