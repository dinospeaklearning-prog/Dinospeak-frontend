import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';

export type LanguageMode = 'en' | 'ta';

interface LanguageContextValue {
  mode: LanguageMode;
  isTamil: boolean;
  setMode: (next: LanguageMode) => void;
  toggleMode: () => void;
  t: (en: string, ta: string) => string;
}

const STORAGE_KEY = 'dinospeak_lang_mode';

const LanguageContext = createContext<LanguageContextValue>({
  mode: 'en',
  isTamil: false,
  setMode: () => {},
  toggleMode: () => {},
  t: (en) => en,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<LanguageMode>('en');

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved === 'en' || saved === 'ta') {
          setModeState(saved);
        } else if (saved) {
          window.localStorage.setItem(STORAGE_KEY, 'en');
        }
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const setMode = useCallback((next: LanguageMode) => {
    setModeState(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'en' ? 'ta' : 'en');
  }, [mode, setMode]);

  const t = useCallback(
    (en: string, ta: string) => (mode === 'ta' ? ta : en),
    [mode]
  );

  return (
    <LanguageContext.Provider
      value={{
        mode,
        isTamil: mode === 'ta',
        setMode,
        toggleMode,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
