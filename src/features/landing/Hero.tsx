import heroDesktop from "@/assets/img/hero-desktop.webp";
import heroMobile from "@/assets/img/hero-mobile.webp";
import { Clock3, ShieldCheck, Users } from "lucide-react";
import type { ReactNode } from "react";
import type { Translate } from "@/features/language/useLanguage";

export function Hero({ t, children }: { t: Translate; children: ReactNode }) {
  return (
    <section className="hero-v2" id="home">
      <div className="container hero-inner">
        <div className="hero-text">
          <h1>
            {t("Moving Made Easy.", "ಸ್ಥಳಾಂತರ ಸುಲಭ.")}
            <span>{t("With Care.", "ಕಾಳಜಿಯೊಂದಿಗೆ.")}</span>
          </h1>
          <svg className="hero-swoosh" viewBox="0 0 300 30" aria-hidden="true">
            <path d="M4 26 C 80 4, 190 0, 296 14 C 200 8, 100 12, 4 26 Z" />
          </svg>
          <p className="hero-sub">
            {t(
              "Packers and movers based in Hubballi, serving homes and offices all over India.",
              "ಹುಬ್ಬಳ್ಳಿಯಲ್ಲಿರುವ ಪ್ಯಾಕರ್ಸ್ ಮತ್ತು ಮೂವರ್ಸ್ — ಭಾರತದಾದ್ಯಂತ ಮನೆ ಮತ್ತು ಕಚೇರಿ ಸ್ಥಳಾಂತರ ಸೇವೆ.",
            )}
          </p>
          <ul className="hero-features">
            <li>
              <ShieldCheck aria-hidden="true" />
              {t("Safe & Secure Relocation", "ಸುರಕ್ಷಿತ ಸ್ಥಳಾಂತರ")}
            </li>
            <li>
              <Clock3 aria-hidden="true" />
              {t("On-Time Delivery", "ಸಮಯಕ್ಕೆ ಸರಿಯಾದ ವಿತರಣೆ")}
            </li>
            <li>
              <Users aria-hidden="true" />
              {t("Professional Team", "ವೃತ್ತಿಪರ ತಂಡ")}
            </li>
          </ul>
        </div>
        <picture className="hero-pic">
          <source media="(max-width: 1080px)" srcSet={heroMobile} width={602} height={574} />
          <img
            className="hero-bg"
            src={heroDesktop}
            width={3200}
            height={941}
            fetchPriority="high"
            alt="Shrinidhi Packers & Movers truck parked outside a modern home"
          />
        </picture>
        {children}
      </div>
      <svg
        className="hero-wave"
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path className="wave-orange" d="M0 8 C 170 30 330 100 500 160 L 0 160 Z" />
        <path className="wave-navy" d="M0 36 C 150 54 300 112 430 160 L 0 160 Z" />
        <path
          className="wave-white"
          d="M0 112 C 220 84 420 150 640 152 C 920 156 1220 146 1440 104 L 1440 160 L 0 160 Z"
        />
      </svg>
    </section>
  );
}
