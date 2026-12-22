import { useEffect, useState } from "react";
import type { Lang } from "@/shared/language";

export type Translate = (en: string, kn: string) => string;

export function useLanguage() {
  const [lang, setLang] = useState<Lang>("en");
  const t: Translate = (en, kn) => (lang === "en" ? en : kn);
  const toggleLanguage = () => setLang((current) => (current === "en" ? "kn" : "en"));

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  return { lang, t, toggleLanguage };
}
