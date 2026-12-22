import aboutPacking from "@/assets/img/about-packing.webp";
import type { Translate } from "@/features/language/useLanguage";

export function About({ t }: { t: Translate }) {
  return (
    <section id="about">
      <div className="container why-grid">
        <div className="photo-stack">
          <img
            src={aboutPacking}
            width={736}
            height={981}
            loading="lazy"
            alt="Mover and customer packing glassware and dishes into a carton with bubble wrap"
            style={{ objectPosition: "50% 35%" }}
          />
        </div>
        <div className="why-copy">
          <div className="kicker">{t("A LOCAL TEAM TO TALK TO", "ನಿಮ್ಮೊಂದಿಗೆ ಮಾತನಾಡಲು ಸ್ಥಳೀಯ ತಂಡ")}</div>
          <h2>
            {t(
              "Your Move Deserves Care, Planning and Clear Communication.",
              "ನಿಮ್ಮ ಸ್ಥಳಾಂತರಕ್ಕೆ ಕಾಳಜಿ, ಯೋಜನೆ ಮತ್ತು ಸ್ಪಷ್ಟ ಸಂವಹನ ಅಗತ್ಯ.",
            )}
          </h2>
          <p>
            {t(
              "Every move has different requirements. Share your locations, moving date and the items involved so the Shrinidhi team can understand your needs and discuss the next steps.",
              "ಪ್ರತಿಯೊಂದು ಸ್ಥಳಾಂತರಕ್ಕೂ ವಿಭಿನ್ನ ಅಗತ್ಯಗಳಿರುತ್ತವೆ. ನಿಮ್ಮ ಸ್ಥಳಗಳು, ಸ್ಥಳಾಂತರದ ದಿನಾಂಕ ಮತ್ತು ಸಾಗಿಸಬೇಕಾದ ವಸ್ತುಗಳ ವಿವರಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ. ಶ್ರೀನಿಧಿ ತಂಡ ನಿಮ್ಮ ಅಗತ್ಯಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಂಡು ಮುಂದಿನ ಹಂತಗಳನ್ನು ಚರ್ಚಿಸುತ್ತದೆ.",
            )}
          </p>
          <div className="benefits">
            <div className="benefit">
              <span className="check" aria-hidden="true">
                ✓
              </span>
              <div>
                <b>{t("Local business contact", "ಸ್ಥಳೀಯ ವ್ಯಾಪಾರ ಸಂಪರ್ಕ")}</b>
                <small>{t("Hubballi-based contact details", "ಹುಬ್ಬಳ್ಳಿ ಸಂಪರ್ಕ ವಿವರಗಳು")}</small>
              </div>
            </div>
            <div className="benefit">
              <span className="check" aria-hidden="true">
                ✓
              </span>
              <div>
                <b>{t("Direct communication", "ನೇರ ಸಂವಹನ")}</b>
                <small>{t("Phone and WhatsApp enquiries", "ಫೋನ್ ಮತ್ತು ವಾಟ್ಸಾಪ್ ವಿಚಾರಣೆಗಳು")}</small>
              </div>
            </div>
            <div className="benefit">
              <span className="check" aria-hidden="true">
                ✓
              </span>
              <div>
                <b>{t("Multiple moving needs", "ವಿವಿಧ ಸ್ಥಳಾಂತರ ಅಗತ್ಯಗಳು")}</b>
                <small>{t("Home and office enquiries", "ಮನೆ ಮತ್ತು ಕಚೇರಿ ವಿಚಾರಣೆಗಳು")}</small>
              </div>
            </div>
            <div className="benefit">
              <span className="check" aria-hidden="true">
                ✓
              </span>
              <div>
                <b>{t("Quotation discussion", "ದರದ ಬಗ್ಗೆ ಚರ್ಚೆ")}</b>
                <small>{t("Discuss requirements before booking", "ಬುಕಿಂಗ್ ಮೊದಲು ಅಗತ್ಯಗಳ ಚರ್ಚೆ")}</small>
              </div>
            </div>
          </div>
          <div style={{ marginTop: 25 }}>
            <a className="btn btn-primary" href="#quote">
              {t("DISCUSS YOUR MOVE →", "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ಬಗ್ಗೆ ಚರ್ಚಿಸಿ →")}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
