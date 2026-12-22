import processPacking from "@/assets/img/process-packing-floor.webp";
import type { Translate } from "@/features/language/useLanguage";

export function MovingProcess({ t }: { t: Translate }) {
  return (
    <section className="process">
      <div className="container">
        <div className="section-head">
          <div className="kicker">{t("SIMPLE ENQUIRY PROCESS", "ಸರಳ ವಿಚಾರಣೆ ಪ್ರಕ್ರಿಯೆ")}</div>
          <h2>{t("Four Steps to Get Your Move Started", "ನಿಮ್ಮ ಸ್ಥಳಾಂತರ ಆರಂಭಿಸಲು ನಾಲ್ಕು ಹಂತಗಳು")}</h2>
          <p>
            {t(
              "A clear starting point for discussing your relocation.",
              "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ಬಗ್ಗೆ ಚರ್ಚಿಸಲು ಸ್ಪಷ್ಟ ಆರಂಭಿಕ ಹಂತಗಳು.",
            )}
          </p>
        </div>
        <div className="section-banner">
          <img
            src={processPacking}
            width={736}
            height={552}
            loading="lazy"
            alt="Team members packing and labelling cartons at a packing table in a busy warehouse"
          />
        </div>
        <div className="steps">
          <div className="step">
            <div className="step-no">01</div>
            <h3>{t("Share Your Requirements", "ನಿಮ್ಮ ಅಗತ್ಯಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ")}</h3>
            <p>
              {t(
                "Tell us your moving locations, date and service needs.",
                "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ಸ್ಥಳಗಳು, ದಿನಾಂಕ ಮತ್ತು ಸೇವೆಯ ಅಗತ್ಯಗಳನ್ನು ತಿಳಿಸಿ.",
              )}
            </p>
          </div>
          <div className="step">
            <div className="step-no">02</div>
            <h3>{t("Discuss the Move", "ಸ್ಥಳಾಂತರದ ಬಗ್ಗೆ ಚರ್ಚಿಸಿ")}</h3>
            <p>
              {t(
                "Our team can understand the items and details involved.",
                "ನಮ್ಮ ತಂಡ ಸಾಗಿಸಬೇಕಾದ ವಸ್ತುಗಳು ಮತ್ತು ವಿವರಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತದೆ.",
              )}
            </p>
          </div>
          <div className="step">
            <div className="step-no">03</div>
            <h3>{t("Receive a Quotation", "ದರದ ಅಂದಾಜು ಪಡೆಯಿರಿ")}</h3>
            <p>
              {t(
                "Review the quotation based on your actual requirements.",
                "ನಿಮ್ಮ ನಿಜವಾದ ಅಗತ್ಯಗಳ ಆಧಾರದ ಮೇಲೆ ದರದ ಅಂದಾಜನ್ನು ಪರಿಶೀಲಿಸಿ.",
              )}
            </p>
          </div>
          <div className="step">
            <div className="step-no">04</div>
            <h3>{t("Plan Your Relocation", "ಸ್ಥಳಾಂತರವನ್ನು ಯೋಜಿಸಿ")}</h3>
            <p>
              {t(
                "Confirm the details and coordinate the moving plan.",
                "ವಿವರಗಳನ್ನು ದೃಢೀಕರಿಸಿ ಸ್ಥಳಾಂತರ ಯೋಜನೆಯನ್ನು ಸಂಯೋಜಿಸಿ.",
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
