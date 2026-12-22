import { describe, expect, it } from "vitest";
import { enquirySchema, isValidIndianMobile } from "@/shared/enquiry";
import { buildEnquiryMessage, whatsappUrl } from "@/features/enquiry/whatsapp";

describe("enquiry", () => {
  it("accepts only 10-digit Indian mobiles starting 6-9", () => {
    expect(isValidIndianMobile("9900373149")).toBe(true);
    expect(isValidIndianMobile("5900373149")).toBe(false);
    expect(isValidIndianMobile("990037314")).toBe(false);
  });

  it("builds the WhatsApp enquiry for the business number", () => {
    const msg = buildEnquiryMessage("en", {
      name: "Asha",
      phone: "9900373149",
      from: "Hubballi",
      to: "Dharwad",
      date: "",
      service: "Local shifting",
    });
    expect(msg).toContain("Moving date: Not specified");
    expect(msg).toContain("Service: Local shifting");
    expect(whatsappUrl(msg).startsWith("https://wa.me/919900373149?text=Hello%20Shrinidhi")).toBe(
      true,
    );
  });

  it("only saves enquiries with a valid mobile and required fields", () => {
    const base = {
      name: "Asha",
      phone: "9900373149",
      from: "Hubballi",
      to: "Mumbai",
      date: "",
      service: "Intercity relocation",
      lang: "en",
      trap: "",
    };
    expect(enquirySchema.safeParse(base).success).toBe(true);
    expect(enquirySchema.safeParse({ ...base, date: "2026-12-30" }).success).toBe(true);
    expect(enquirySchema.safeParse({ ...base, date: "2026-02-31" }).success).toBe(false);
    expect(enquirySchema.safeParse({ ...base, name: "Bad\u0000Name" }).success).toBe(false);
    expect(enquirySchema.safeParse({ ...base, from: "Line1\nLine2" }).success).toBe(false);
    expect(enquirySchema.safeParse({ ...base, phone: "12345" }).success).toBe(false);
    expect(enquirySchema.safeParse({ ...base, to: "  " }).success).toBe(false);
  });
});
