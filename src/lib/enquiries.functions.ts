import { createServerFn } from "@tanstack/react-start";

import { enquirySchema } from "./enquiry";

/** Stores one enquiry and emails the project's owner about it. Public: the form needs no sign-in. */
export const saveEnquiry = createServerFn({ method: "POST" })
  .inputValidator((d) => enquirySchema.parse(d))
  .handler(async ({ data }) => {
    const id = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("moving_enquiries").insert({
      id,
      name: data.name,
      phone: data.phone,
      moving_from: data.from,
      moving_to: data.to,
      moving_date: data.date || null,
      service: data.service,
      language: data.lang,
    });
    if (error) {
      console.error("moving_enquiries insert failed:", error.message);
      return { ok: false };
    }
    if (data.trap) return { ok: true }; // a bot: stored, not emailed

    const { notifyOwner } = await import("@lovable.dev/email-js");
    await notifyOwner(
      {
        subject: "New moving enquiry from the website",
        text: `Name: ${data.name}\nMobile: ${data.phone}\nMoving from: ${data.from}\nMoving to: ${data.to}\nMoving date: ${data.date || "Not specified"}\nService: ${data.service}`,
      },
      { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `enquiry-${id}` },
    );
    return { ok: true };
  });
