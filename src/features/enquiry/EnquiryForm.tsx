import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Headset,
  MapPin,
  Phone,
  Send,
  User,
} from "lucide-react";
import type { FormEventHandler } from "react";
import type { Translate } from "@/features/language/useLanguage";

const SERVICE_OPTIONS = [
  "Household shifting",
  "Office relocation",
  "Local shifting",
  "Intercity relocation",
  "Packing and unpacking",
  "Furniture / appliance moving",
  "Other",
] as const;

export function EnquiryForm({
  t,
  handleSubmit,
  isSubmitting,
}: {
  t: Translate;
  handleSubmit: FormEventHandler<HTMLFormElement>;
  isSubmitting: boolean;
}) {
  return (
    <div className="touch-card" id="quote">
      <div className="touch-head">
        <span className="touch-icon">
          <Headset aria-hidden="true" />
        </span>
        <div>
          <h2>{t("Get in Touch", "ಸಂಪರ್ಕದಲ್ಲಿರಿ")}</h2>
          <p>{t("We're here to help you move better.", "ನಿಮ್ಮ ಸ್ಥಳಾಂತರವನ್ನು ಸುಲಭಗೊಳಿಸಲು ನಾವಿದ್ದೇವೆ.")}</p>
        </div>
      </div>
      <form className="touch-form" id="quoteForm" onSubmit={handleSubmit}>
        <label className="input-row">
          <User aria-hidden="true" />
          <input
            name="name"
            required
            autoComplete="name"
            aria-label={t("Full Name", "ಪೂರ್ಣ ಹೆಸರು")}
            placeholder={t("Full Name", "ಪೂರ್ಣ ಹೆಸರು")}
          />
        </label>
        <label className="input-row">
          <Phone aria-hidden="true" />
          <input
            name="phone"
            type="tel"
            inputMode="numeric"
            pattern="[6-9][0-9]{9}"
            maxLength={10}
            required
            autoComplete="tel-national"
            aria-label={t("10-digit Mobile Number", "10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ")}
            placeholder={t("10-digit Mobile Number", "10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ")}
          />
        </label>
        <label className="input-row">
          <MapPin aria-hidden="true" />
          <input
            name="from"
            required
            aria-label={t("Moving From", "ಎಲ್ಲಿಂದ ಸ್ಥಳಾಂತರ")}
            placeholder={t("Moving From", "ಎಲ್ಲಿಂದ ಸ್ಥಳಾಂತರ")}
          />
        </label>
        <label className="input-row">
          <MapPin aria-hidden="true" />
          <input
            name="to"
            required
            aria-label={t("Moving To", "ಎಲ್ಲಿಗೆ ಸ್ಥಳಾಂತರ")}
            placeholder={t("Moving To", "ಎಲ್ಲಿಗೆ ಸ್ಥಳಾಂತರ")}
          />
        </label>
        <label className="input-row">
          <CalendarDays aria-hidden="true" />
          <span className="row-hint">{t("Moving Date", "ಸ್ಥಳಾಂತರ ದಿನಾಂಕ")}</span>
          <input name="date" type="date" aria-label={t("Moving Date", "ಸ್ಥಳಾಂತರ ದಿನಾಂಕ")} />
        </label>
        <label className="input-row">
          <ClipboardList aria-hidden="true" />
          <select
            name="service"
            required
            defaultValue=""
            aria-label={t("Service Required", "ಬೇಕಾದ ಸೇವೆ")}
          >
            <option value="" disabled>
              {t("Service Required", "ಬೇಕಾದ ಸೇವೆ")}
            </option>
            {SERVICE_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>
        <input
          className="trap-field"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
        <button
          className="btn btn-primary touch-submit"
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          <Send size={20} aria-hidden="true" />
          {t("Send Enquiry", "ವಿಚಾರಣೆ ಕಳುಹಿಸಿ")}
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
