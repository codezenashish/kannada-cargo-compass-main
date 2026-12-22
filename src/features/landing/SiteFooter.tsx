import logoFull from "@/assets/img/spm-logo-full.webp";
import type { Translate } from "@/features/language/useLanguage";

export function SiteFooter({ t }: { t: Translate }) {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <a className="footer-logo" href="#home" aria-label="Shrinidhi Packers and Movers home">
            <img
              src={logoFull}
              width={640}
              height={412}
              loading="lazy"
              alt="SPM Shrinidhi Packers & Movers, Transport"
            />
          </a>
          <strong>SHRINIDHI PACKERS & MOVERS</strong>
          <br />
          <span>
            {t(
              "Hubballi, Karnataka · Packing & moving services all over India",
              "ಹುಬ್ಬಳ್ಳಿ, ಕರ್ನಾಟಕ · ಭಾರತದಾದ್ಯಂತ ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ಸ್ಥಳಾಂತರ ಸೇವೆ",
            )}
          </span>
        </div>
        <div className="footer-links">
          <a href="#home">{t("Home", "ಮುಖಪುಟ")}</a>
          <a href="#services">{t("Services", "ಸೇವೆಗಳು")}</a>
          <a href="#contact">{t("Contact", "ಸಂಪರ್ಕಿಸಿ")}</a>
          <a href="mailto:shrinidhipackersmovers@gmail.com">Email</a>
        </div>
        <div>© {new Date().getFullYear()} Shrinidhi Packers & Movers</div>
      </div>
    </footer>
  );
}
