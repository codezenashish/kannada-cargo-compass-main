import type { Enquiry } from "@/shared/enquiry";
import type { Lang } from "@/shared/language";

export const WHATSAPP_NUMBER = "919900373149";

export function buildEnquiryMessage(lang: Lang, e: Enquiry): string {
  return lang === "en"
    ? `Hello Shrinidhi Packers & Movers, I would like a moving quotation.\nName: ${e.name}\nMobile: ${e.phone}\nMoving from: ${e.from}\nMoving to: ${e.to}\nMoving date: ${e.date || "Not specified"}\nService: ${e.service}`
    : `ನಮಸ್ಕಾರ ಶ್ರೀನಿಧಿ ಪ್ಯಾಕರ್ಸ್ & ಮೂವರ್ಸ್, ಸ್ಥಳಾಂತರದ ದರದ ಅಂದಾಜು ಬೇಕಾಗಿದೆ.\nಹೆಸರು: ${e.name}\nಮೊಬೈಲ್: ${e.phone}\nಎಲ್ಲಿಂದ: ${e.from}\nಎಲ್ಲಿಗೆ: ${e.to}\nದಿನಾಂಕ: ${e.date || "ನಿರ್ದಿಷ್ಟಪಡಿಸಿಲ್ಲ"}\nಸೇವೆ: ${e.service}`;
}

export function whatsappUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
