import { useCallback } from 'react';
import { useTournamentStore } from '../store/useTournamentStore';
import { translate, type Language, type TranslationKey } from './translations';

export function useTranslation() {
  const language = useTournamentStore((s) => s.language);
  const setLanguage = useTournamentStore((s) => s.setLanguage);
  const toggleLanguage = useTournamentStore((s) => s.toggleLanguage);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(language, key, params),
    [language]
  );

  return {
    t,
    language,
    setLanguage,
    toggleLanguage,
  } as {
    t: (key: TranslationKey, params?: Record<string, string | number>) => string;
    language: Language;
    setLanguage: (lang: Language) => void;
    toggleLanguage: () => void;
  };
}
