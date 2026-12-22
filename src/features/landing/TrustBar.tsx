import type { Translate } from "@/features/language/useLanguage";

export function TrustBar({ t }: { t: Translate }) {
  return (
    <div className="trustbar">
      <div className="container trustgrid">
        <div className="trustitem">
          <div className="trusticon" aria-hidden="true">
            ⌂
          </div>
          <div>
            <b>{t("Household Moving", "ಮನೆ ಸ್ಥಳಾಂತರ")}</b>
            <small>{t("Home shifting enquiries", "ಮನೆ ಸ್ಥಳಾಂತರ ವಿಚಾರಣೆಗಳು")}</small>
          </div>
        </div>
        <div className="trustitem">
          <div className="trusticon" aria-hidden="true">
            ▦
          </div>
          <div>
            <b>{t("Office Relocation", "ಕಚೇರಿ ಸ್ಥಳಾಂತರ")}</b>
            <small>{t("Business moving enquiries", "ವ್ಯಾಪಾರ ಸ್ಥಳಾಂತರ ವಿಚಾರಣೆಗಳು")}</small>
          </div>
        </div>
        <div className="trustitem">
          <div className="trusticon" aria-hidden="true">
            ♧
          </div>
          <div>
            <b>{t("Packing Assistance", "ಪ್ಯಾಕಿಂಗ್ ಸಹಾಯ")}</b>
            <small>{t("Goods and appliance packing", "ವಸ್ತುಗಳು ಮತ್ತು ಉಪಕರಣಗಳ ಪ್ಯಾಕಿಂಗ್")}</small>
          </div>
        </div>
        <div className="trustitem">
          <div className="trusticon" aria-hidden="true">
            ☎
          </div>
          <div>
            <b>{t("Direct Contact", "ನೇರ ಸಂಪರ್ಕ")}</b>
            <small>{t("Call or WhatsApp the team", "ತಂಡಕ್ಕೆ ಕರೆ ಅಥವಾ ವಾಟ್ಸಾಪ್ ಮಾಡಿ")}</small>
          </div>
        </div>
      </div>
    </div>
  );
}
