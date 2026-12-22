import type { Translate } from "@/features/language/useLanguage";

export function CallToAction({ t }: { t: Translate }) {
  return (
    <div className="cta-band">
      <div className="container cta-inner">
        <div>
          <h2>
            {t(
              "Planning Your Next Move? Let's Make It Simple.",
              "ನಿಮ್ಮ ಮುಂದಿನ ಸ್ಥಳಾಂತರದ ಯೋಜನೆಯಿದೆಯೇ? ಅದನ್ನು ಸುಲಭಗೊಳಿಸೋಣ.",
            )}
          </h2>
          <p>
            {t(
              "Talk to Shrinidhi Packers & Movers about your relocation requirements.",
              "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ಅಗತ್ಯಗಳ ಬಗ್ಗೆ ಶ್ರೀನಿಧಿ ಪ್ಯಾಕರ್ಸ್ & ಮೂವರ್ಸ್ ಜೊತೆ ಮಾತನಾಡಿ.",
            )}
          </p>
        </div>
        <a className="btn" href="tel:+919900373149">
          <span aria-hidden="true">☎</span> <span>{t("CALL 9900373149", "ಕರೆ ಮಾಡಿ 9900373149")}</span>
        </a>
      </div>
    </div>
  );
}
