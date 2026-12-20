import { z } from "zod";

export type Lang = "en" | "kn";

export const WHATSAPP_NUMBER = "919900373149";

export type Enquiry = {
  name: string;
  phone: string;
  from: string;
  to: string;
  date: string;
  service: string;
};

/** Indian mobile numbers: 10 digits starting with 6-9. */
export function isValidIndianMobile(phone: string): boolean {
  return /^[6-9]\d{9}$/.test(phone);
}

export function buildEnquiryMessage(lang: Lang, e: Enquiry): string {
  return lang === "en"
    ? `Hello Shrinidhi Packers & Movers, I would like a moving quotation.\nName: ${e.name}\nMobile: ${e.phone}\nMoving from: ${e.from}\nMoving to: ${e.to}\nMoving date: ${e.date || "Not specified"}\nService: ${e.service}`
    : `ನಮಸ್ಕಾರ ಶ್ರೀನಿಧಿ ಪ್ಯಾಕರ್ಸ್ & ಮೂವರ್ಸ್, ಸ್ಥಳಾಂತರದ ದರದ ಅಂದಾಜು ಬೇಕಾಗಿದೆ.\nಹೆಸರು: ${e.name}\nಮೊಬೈಲ್: ${e.phone}\nಎಲ್ಲಿಂದ: ${e.from}\nಎಲ್ಲಿಗೆ: ${e.to}\nದಿನಾಂಕ: ${e.date || "ನಿರ್ದಿಷ್ಟಪಡಿಸಿಲ್ಲ"}\nಸೇವೆ: ${e.service}`;
}

export function whatsappUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/** Shape of an enquiry as the form sends it to be saved. */
export const enquirySchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  from: z.string().trim().min(1).max(200),
  to: z.string().trim().min(1).max(200),
  date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  service: z.string().trim().min(1).max(80),
  lang: z.enum(["en", "kn"]),
  /** Hidden field a person leaves empty; bots fill it. */
  trap: z.string().max(200),
});
