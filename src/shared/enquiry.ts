import { z } from "zod";

import { LANGUAGES } from "./language";

/** Indian mobile numbers: 10 digits starting with 6-9. */
const INDIAN_MOBILE = /^[6-9]\d{9}$/;

export function isValidIndianMobile(phone: string): boolean {
  return INDIAN_MOBILE.test(phone);
}

function hasNoControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return false;
  }
  return true;
}

function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

const singleLineText = (maxLen: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxLen)
    .refine(hasNoControlChars, "Must not contain control characters");

/** Shape of an enquiry as the form sends it to be saved. */
export const enquirySchema = z.object({
  name: singleLineText(120),
  phone: z.string().regex(INDIAN_MOBILE),
  from: singleLineText(200),
  to: singleLineText(200),
  date: z.union([
    z.literal(""),
    z.string().refine(isValidCalendarDate, "Invalid calendar date (expected YYYY-MM-DD)"),
  ]),
  service: singleLineText(80),
  lang: z.enum(LANGUAGES),
  /** Hidden field a person leaves empty; bots fill it. */
  trap: z.string().max(200),
});

export type EnquirySubmission = z.infer<typeof enquirySchema>;
export type Enquiry = Omit<EnquirySubmission, "lang" | "trap">;
