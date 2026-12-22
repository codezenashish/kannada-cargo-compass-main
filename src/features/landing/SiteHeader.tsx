import logoMark from "@/assets/img/spm-logo-mark.webp";
import { Globe, Menu } from "lucide-react";
import { useEffect, useState } from "react";
import type { Lang } from "@/shared/language";
import type { Translate } from "@/features/language/useLanguage";

export function SiteHeader({
  t,
  lang,
  toggleLanguage,
}: {
  t: Translate;
  lang: Lang;
  toggleLanguage: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header className="site-header">
      <div className="container nav-pill">
        <a className="brand" href="#home" aria-label="Shrinidhi Packers and Movers home">
          <img src={logoMark} width={104} height={52} alt="SPM Shrinidhi Packers and Movers logo" />
          <span className="brand-name">
            SHRINIDHI
            <br />
            PACKERS & MOVERS<small>HUBBALLI · KARNATAKA</small>
          </span>
        </a>
        <nav
          className={menuOpen ? "navlinks show" : "navlinks"}
          id="navlinks"
          aria-label={t("Primary navigation", "ಮುಖ್ಯ ನ್ಯಾವಿಗೇಷನ್")}
          onClick={() => setMenuOpen(false)}
        >
          <a href="#home">{t("Home", "ಮುಖಪುಟ")}</a>
          <a href="#services">{t("Services", "ಸೇವೆಗಳು")}</a>
          <a href="#about">{t("Why Us", "ನಮ್ಮನ್ನು ಏಕೆ ಆಯ್ಕೆ ಮಾಡಬೇಕು")}</a>
          <a href="#contact">{t("Contact", "ಸಂಪರ್ಕಿಸಿ")}</a>
        </nav>
        <div className="nav-actions">
          <button className="lang" type="button" onClick={toggleLanguage}>
            {lang === "en" ? "ಕನ್ನಡ" : "English"}
            <Globe size={18} aria-hidden="true" />
          </button>
          <button
            className="menu-btn"
            type="button"
            aria-label="Open navigation"
            aria-controls="navlinks"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Menu size={22} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
