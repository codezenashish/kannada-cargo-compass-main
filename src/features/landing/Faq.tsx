import { useState } from "react";
import type { Translate } from "@/features/language/useLanguage";

const FAQS: ReadonlyArray<readonly [string, string, string, string]> = [
  [
    "Do you provide services outside Hubballi?",
    "ಹುಬ್ಬಳ್ಳಿಯ ಹೊರಗೂ ಸೇವೆ ನೀಡುತ್ತೀರಾ?",
    "Yes. Shrinidhi Packers & Movers is based in Hubballi and provides packing and moving services all over India. Share your pickup and delivery locations to get started.",
    "ಹೌದು. ಶ್ರೀನಿಧಿ ಪ್ಯಾಕರ್ಸ್ & ಮೂವರ್ಸ್ ಹುಬ್ಬಳ್ಳಿಯಲ್ಲಿ ನೆಲೆಸಿದ್ದು, ಭಾರತದಾದ್ಯಂತ ಪ್ಯಾಕಿಂಗ್ ಮತ್ತು ಸ್ಥಳಾಂತರ ಸೇವೆ ನೀಡುತ್ತದೆ. ಪ್ರಾರಂಭಿಸಲು ನಿಮ್ಮ ಪಿಕಪ್ ಮತ್ತು ಡೆಲಿವರಿ ಸ್ಥಳಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.",
  ],
  [
    "Can I enquire about household shifting?",
    "ಮನೆ ಸ್ಥಳಾಂತರದ ಬಗ್ಗೆ ವಿಚಾರಿಸಬಹುದೇ?",
    "Yes. Share your moving locations, date and household details through the enquiry form or WhatsApp.",
    "ಹೌದು. ವಿಚಾರಣೆ ಫಾರ್ಮ್ ಅಥವಾ ವಾಟ್ಸಾಪ್ ಮೂಲಕ ನಿಮ್ಮ ಸ್ಥಳಗಳು, ದಿನಾಂಕ ಮತ್ತು ಮನೆಯ ವಸ್ತುಗಳ ವಿವರಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.",
  ],
  [
    "How can I get a moving quotation?",
    "ಸ್ಥಳಾಂತರದ ದರದ ಅಂದಾಜು ಹೇಗೆ ಪಡೆಯಬಹುದು?",
    "Submit the form with your name, mobile number, moving-from and moving-to locations. The team can contact you to discuss the details.",
    "ನಿಮ್ಮ ಹೆಸರು, ಮೊಬೈಲ್ ಸಂಖ್ಯೆ, ಎಲ್ಲಿಂದ ಮತ್ತು ಎಲ್ಲಿಗೆ ಸ್ಥಳಾಂತರ ಎಂಬ ವಿವರಗಳೊಂದಿಗೆ ಫಾರ್ಮ್ ಸಲ್ಲಿಸಿ. ವಿವರಗಳಿಗಾಗಿ ತಂಡ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಬಹುದು.",
  ],
  [
    "Can I contact the business through WhatsApp?",
    "ವಾಟ್ಸಾಪ್ ಮೂಲಕ ಸಂಪರ್ಕಿಸಬಹುದೇ?",
    "Yes. Use the WhatsApp buttons on this website to start a conversation with the business.",
    "ಹೌದು. ವ್ಯವಹಾರದೊಂದಿಗೆ ಸಂಭಾಷಣೆ ಆರಂಭಿಸಲು ಈ ವೆಬ್‌ಸೈಟ್‌ನ ವಾಟ್ಸಾಪ್ ಬಟನ್‌ಗಳನ್ನು ಬಳಸಿ.",
  ],
  [
    "How early should I contact you before moving?",
    "ಸ್ಥಳಾಂತರಕ್ಕೂ ಎಷ್ಟು ಮುಂಚಿತವಾಗಿ ಸಂಪರ್ಕಿಸಬೇಕು?",
    "Contact the team as soon as your moving date and locations are known so availability can be discussed.",
    "ನಿಮ್ಮ ಸ್ಥಳಾಂತರದ ದಿನಾಂಕ ಮತ್ತು ಸ್ಥಳಗಳು ತಿಳಿದ ತಕ್ಷಣ ತಂಡವನ್ನು ಸಂಪರ್ಕಿಸಿ; ಲಭ್ಯತೆಯ ಬಗ್ಗೆ ಚರ್ಚಿಸಬಹುದು.",
  ],
];

export function Faq({ t }: { t: Translate }) {
  const [openFaqs, setOpenFaqs] = useState<number[]>([]);
  const toggleFaq = (i: number) =>
    setOpenFaqs((open) => (open.includes(i) ? open.filter((x) => x !== i) : [...open, i]));

  return (
    <section>
      <div className="container">
        <div className="section-head">
          <div className="kicker">{t("HELPFUL INFORMATION", "ಉಪಯುಕ್ತ ಮಾಹಿತಿ")}</div>
          <h2>{t("Frequently Asked Questions", "ಪದೇ ಪದೇ ಕೇಳಲಾಗುವ ಪ್ರಶ್ನೆಗಳು")}</h2>
          <p>
            {t(
              "A few things customers commonly want to know before making an enquiry.",
              "ವಿಚಾರಣೆ ಮಾಡುವ ಮೊದಲು ಗ್ರಾಹಕರು ಸಾಮಾನ್ಯವಾಗಿ ತಿಳಿದುಕೊಳ್ಳಲು ಬಯಸುವ ಕೆಲವು ವಿಷಯಗಳು.",
            )}
          </p>
        </div>
        <div className="faq-wrap">
          {FAQS.map(([qEn, qKn, aEn, aKn], i) => (
            <div className={openFaqs.includes(i) ? "faq open" : "faq"} key={qEn}>
              <button
                type="button"
                aria-expanded={openFaqs.includes(i)}
                onClick={() => toggleFaq(i)}
              >
                <span>{t(qEn, qKn)}</span>
                <span>{openFaqs.includes(i) ? "−" : "+"}</span>
              </button>
              <div className="faq-answer">{t(aEn, aKn)}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
