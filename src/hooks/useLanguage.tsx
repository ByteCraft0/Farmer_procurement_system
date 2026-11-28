/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { type SupportedLanguage, LANGUAGES, getTranslation } from "@/lib/i18n";

interface LanguageContextType {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: string) => string;
  languages: typeof LANGUAGES;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: () => {},
  t: (key: string) => key,
  languages: LANGUAGES,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>("en");

  useEffect(() => {
    const saved = localStorage.getItem("agronex_lang") as SupportedLanguage;
    if (saved && LANGUAGES.some((l) => l.code === saved)) {
      setLanguageState(saved);
    } else {
      // Default to Hindi or English based on browser language
      const browserLang = navigator.language?.split("-")[0] as SupportedLanguage;
      if (LANGUAGES.some((l) => l.code === browserLang)) {
        setLanguageState(browserLang);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dir = language === "ur" ? "rtl" : "ltr";
    }
  }, [language]);

  function setLanguage(lang: SupportedLanguage) {
    setLanguageState(lang);
    localStorage.setItem("agronex_lang", lang);

    // If user is authenticated, sync with backend
    const token = localStorage.getItem("agronex_token");
    if (token) {
      fetch("http://localhost:5000/api/auth/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ preferred_language: lang }),
      }).catch(() => {});
    }
  }

  function t(key: string): string {
    return getTranslation(language, key);
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, languages: LANGUAGES }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
