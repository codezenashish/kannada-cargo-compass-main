import { Navigation } from "lucide-react";
import { GoogleMapEmbed } from "./GoogleMapEmbed";
import { MAP_DIRECTIONS_URL, MAP_EMBED_URL } from "./location";
import type { Translate } from "@/features/language/useLanguage";

export function Contact({ t }: { t: Translate }) {
  return (
    <section className="contact" id="contact">
      <div className="container">
        <div className="section-head">
          <div className="kicker">{t("FIND US IN HUBBALLI", "ಹುಬ್ಬಳ್ಳಿಯಲ್ಲಿ ನಮ್ಮನ್ನು ಭೇಟಿಯಾಗಿ")}</div>
          <h2>{t("Our Location & Contact Details", "ನಮ್ಮ ಸ್ಥಳ ಮತ್ತು ಸಂಪರ್ಕ ವಿವರಗಳು")}</h2>
          <p>
            {t(
              "Call, email or visit the business address. You can also send your moving details through WhatsApp.",
              "ಕರೆ ಮಾಡಿ, ಇಮೇಲ್ ಕಳುಹಿಸಿ ಅಥವಾ ವ್ಯವಹಾರದ ವಿಳಾಸಕ್ಕೆ ಭೇಟಿ ನೀಡಿ. ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ವಿವರಗಳನ್ನು ವಾಟ್ಸಾಪ್ ಮೂಲಕವೂ ಕಳುಹಿಸಬಹುದು.",
            )}
          </p>
        </div>
        <div className="contact-grid">
          <div className="contact-panel">
            <h3>Shrinidhi Packers & Movers</h3>
            <p>
              {t(
                "Your local contact for packing and moving enquiries.",
                "ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ಸ್ಥಳಾಂತರ ವಿಚಾರಣೆಗಳಿಗೆ ನಿಮ್ಮ ಸ್ಥಳೀಯ ಸಂಪರ್ಕ.",
              )}
            </p>
            <div className="contact-detail">
              <span className="ico" aria-hidden="true">
                ☎
              </span>
              <div>
                <b>{t("Call us", "ಕರೆ ಮಾಡಿ")}</b>
                <small>
                  <a href="tel:+919900373149">+91 99003 73149</a>
                  <br />
                  <a href="tel:+919113561262">+91 91135 61262</a>
                </small>
              </div>
            </div>
            <div className="contact-detail">
              <span className="ico" aria-hidden="true">
                ✉
              </span>
              <div>
                <b>Email</b>
                <small>
                  <a href="mailto:shrinidhipackersmovers@gmail.com">
                    shrinidhipackersmovers@gmail.com
                  </a>
                </small>
              </div>
            </div>
            <div className="contact-detail">
              <span className="ico" aria-hidden="true">
                ⌖
              </span>
              <div>
                <b>{t("Business address", "ವ್ಯವಹಾರದ ವಿಳಾಸ")}</b>
                <small>
                  1st Floor, Shri Sai Sindgi, Sona Bazar Complex, Sheelavantar Oni, Hubballi –
                  580020.
                </small>
              </div>
            </div>
            <div className="contact-detail">
              <span className="ico" aria-hidden="true">
                ▣
              </span>
              <div>
                <b>GSTIN</b>
                <small>29BJAPK0429B1Z0</small>
              </div>
            </div>
            <div style={{ marginTop: 25 }}>
              <a
                className="btn btn-primary"
                href="https://wa.me/919900373149"
                target="_blank"
                rel="noopener"
              >
                <span aria-hidden="true">◉</span>{" "}
                <span>{t("CHAT ON WHATSAPP", "ವಾಟ್ಸಾಪ್ ಚಾಟ್ ಮಾಡಿ")}</span>
              </a>
              <a className="btn btn-ghost" href={MAP_DIRECTIONS_URL} target="_blank" rel="noopener">
                <Navigation size={16} aria-hidden="true" />
                {t("GET DIRECTIONS", "ದಾರಿ ತೋರಿಸಿ")}
              </a>
            </div>
          </div>
          <GoogleMapEmbed
            title="Map showing Shrinidhi Packers and Movers business address in Hubballi"
            src={MAP_EMBED_URL}
            fallbackHref={MAP_DIRECTIONS_URL}
            fallbackLabel={t("Open in Google Maps", "ಗೂಗಲ್ ಮ್ಯಾಪ್ಸ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ")}
          />
        </div>
      </div>
    </section>
  );
}
