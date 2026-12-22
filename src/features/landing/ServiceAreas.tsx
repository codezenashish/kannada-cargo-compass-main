import areasWarehouse from "@/assets/img/areas-warehouse.webp";
import type { Translate } from "@/features/language/useLanguage";

const CITIES = [
  "Hubballi",
  "Dharwad",
  "Belagavi",
  "Bengaluru",
  "Mumbai",
  "Pune",
  "Goa",
  "Hyderabad",
  "Chennai",
  "Delhi NCR",
  "Ahmedabad",
  "Kolkata",
] as const;

export function ServiceAreas({ t }: { t: Translate }) {
  return (
    <section className="areas">
      <div className="container">
        <div className="section-head">
          <div className="kicker" style={{ color: "#ffb36f" }}>
            {t("ALL-INDIA RELOCATION", "ಭಾರತದಾದ್ಯಂತ ಸ್ಥಳಾಂತರ")}
          </div>
          <h2>
            {t(
              "Based in Hubballi. Moving Customers All Over India.",
              "ಹುಬ್ಬಳ್ಳಿಯಲ್ಲಿ ನೆಲೆ. ಭಾರತದಾದ್ಯಂತ ಸ್ಥಳಾಂತರ ಸೇವೆ.",
            )}
          </h2>
          <p>
            {t(
              "Contact us to confirm service availability for your pickup and delivery locations.",
              "ನಿಮ್ಮ ಪಿಕಪ್ ಮತ್ತು ಡೆಲಿವರಿ ಸ್ಥಳಗಳಿಗೆ ಸೇವೆಯ ಲಭ್ಯತೆಯನ್ನು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಲು ನಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಿ.",
            )}
          </p>
        </div>
        <div className="section-banner section-banner-dark">
          <img
            src={areasWarehouse}
            width={736}
            height={552}
            loading="lazy"
            alt="Storage warehouse with racked cartons and a forklift moving a pallet"
          />
        </div>
        <div className="area-chips">
          {CITIES.map((c) => (
            <span className="chip" key={c}>
              {c}
            </span>
          ))}
          <span className="chip chip-strong">{t("+ All over India", "+ ಭಾರತದಾದ್ಯಂತ")}</span>
        </div>
        <p className="area-note">
          {t(
            "City names are examples. We serve routes all over India — contact the team with your pickup and delivery locations.",
            "ನಗರಗಳ ಹೆಸರುಗಳು ಉದಾಹರಣೆಗಳು ಮಾತ್ರ. ನಾವು ಭಾರತದಾದ್ಯಂತ ಸೇವೆ ನೀಡುತ್ತೇವೆ — ನಿಮ್ಮ ಪಿಕಪ್ ಮತ್ತು ಡೆಲಿವರಿ ಸ್ಥಳಗಳೊಂದಿಗೆ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಿ.",
          )}
        </p>
      </div>
    </section>
  );
}
