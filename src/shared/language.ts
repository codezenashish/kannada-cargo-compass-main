export const LANGUAGES = ["en", "kn"] as const;
export type Lang = (typeof LANGUAGES)[number];
