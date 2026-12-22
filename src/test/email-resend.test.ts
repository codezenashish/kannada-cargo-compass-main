import { describe, expect, it, vi } from "vitest";

import { createApp } from "../server/app";
import {
  createResendEmailNotifier,
  escapeHtml,
  renderOwnerEnquiryEmail,
  type ResendSendClient,
} from "../server/services/email";
import { redactSensitiveError, validateEmailEnv } from "../server/config/env";
import type { DatabaseService } from "../server/services/contracts";

const VALID_ENV = {
  RESEND_API_KEY: "re_test_1234567890",
  EMAIL_FROM: "Shrinidhi Packers & Movers <noreply@shrinidhipackers.example>",
  OWNER_EMAIL: "owner@shrinidhipackers.example",
};

const VALID_BODY = {
  name: "Kavya Rao",
  phone: "9900373149",
  from: "Hubballi",
  to: "Bengaluru",
  date: "2026-12-28",
  service: "Household shifting",
  lang: "en" as const,
  trap: "",
};

function createMockDb(): {
  db: DatabaseService;
  ping: ReturnType<typeof vi.fn<DatabaseService["ping"]>>;
  insertEnquiry: ReturnType<typeof vi.fn<DatabaseService["insertEnquiry"]>>;
} {
  const ping = vi.fn<DatabaseService["ping"]>().mockResolvedValue(undefined);
  const insertEnquiry = vi.fn<DatabaseService["insertEnquiry"]>().mockResolvedValue(undefined);
  return { db: { ping, insertEnquiry }, ping, insertEnquiry };
}

describe("Resend email validation, template, and notification service", () => {
  it("validates RESEND_API_KEY, EMAIL_FROM, and OWNER_EMAIL without echoing secrets", () => {
    expect(() => validateEmailEnv({ ...VALID_ENV, RESEND_API_KEY: undefined })).toThrowError(
      "Missing RESEND_API_KEY environment variable.",
    );

    const badKey = "bad_secret_token_999";
    expect(() => validateEmailEnv({ ...VALID_ENV, RESEND_API_KEY: badKey })).toThrowError(
      "Invalid RESEND_API_KEY: expected a valid Resend API key.",
    );

    expect(() => validateEmailEnv({ ...VALID_ENV, EMAIL_FROM: "not-an-email" })).toThrowError(
      "Invalid EMAIL_FROM",
    );

    expect(() =>
      validateEmailEnv({
        ...VALID_ENV,
        EMAIL_FROM: "Shrinidhi <noreply@example.com>\r\nBcc: evil@attacker.com",
      }),
    ).toThrowError("Invalid EMAIL_FROM");

    expect(() => validateEmailEnv({ ...VALID_ENV, OWNER_EMAIL: "bad-owner" })).toThrowError(
      "Invalid OWNER_EMAIL",
    );

    expect(() =>
      validateEmailEnv({ ...VALID_ENV, VITE_RESEND_API_KEY: "re_leaked_123456" }),
    ).toThrowError("VITE_RESEND_API_KEY");

    const plainFrom = validateEmailEnv({
      ...VALID_ENV,
      EMAIL_FROM: "noreply@shrinidhipackers.example",
    });
    expect(plainFrom.emailFrom).toBe("noreply@shrinidhipackers.example");
  });

  it("redacts Resend API keys and Bearer tokens from error logs", () => {
    const redacted = redactSensitiveError(
      new Error("Authorization: Bearer re_live_SecretKey987654 failed"),
    );
    expect(redacted).not.toContain("SecretKey987654");
    expect(redacted).toContain("Bearer [REDACTED]");
    expect(redactSensitiveError(new Error("Invalid key re_live_SecretKey987654"))).toContain(
      "re_[REDACTED]",
    );
  });

  it("renders a responsive HTML and plain-text email with safely escaped customer inputs", () => {
    const xssPayload = {
      id: "enq-1",
      name: '<script>alert("xss")</script> & Co',
      phone: "9900373149",
      from: 'Hubballi "Main" <hub@test>',
      to: "Bengaluru `South`",
      date: "",
      service: "Office's <Relocation>",
      lang: "en" as const,
    };

    expect(escapeHtml(`<&>"'\``)).toBe("&lt;&amp;&gt;&quot;&#39;&#96;");

    const rendered = renderOwnerEnquiryEmail(xssPayload);
    expect(rendered.text).toContain(xssPayload.name);
    expect(rendered.text).toContain("9900373149");
    expect(rendered.text).toContain(xssPayload.from);
    expect(rendered.text).toContain(xssPayload.to);
    expect(rendered.text).toContain("Not specified");
    expect(rendered.text).toContain(xssPayload.service);

    expect(rendered.html).toContain("max-width:600px");
    expect(rendered.html).toContain('href="tel:+919900373149"');
    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; Co");
    expect(rendered.html).toContain("Hubballi &quot;Main&quot; &lt;hub@test&gt;");
    expect(rendered.html).toContain("Bengaluru &#96;South&#96;");
    expect(rendered.html).toContain("Office&#39;s &lt;Relocation&gt;");
  });

  it("delivers owner notification with idempotencyKey after successful DB persistence", async () => {
    const send = vi
      .fn<ResendSendClient["send"]>()
      .mockResolvedValue({ data: { id: "email_123" }, error: null });

    const { db, insertEnquiry } = createMockDb();
    const order: string[] = [];
    insertEnquiry.mockImplementation(async () => {
      order.push("db");
    });
    send.mockImplementation(async () => {
      order.push("email");
      return { data: { id: "email_123" }, error: null };
    });

    const emailNotifier = createResendEmailNotifier({
      env: VALID_ENV,
      clientFactory: () => ({ send }),
    });

    const app = createApp({
      db,
      emailNotifier,
      generateId: () => "id-999",
    });

    const res = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify(VALID_BODY),
    });

    expect(res.status).toBe(201);
    expect(order).toEqual(["db", "email"]);
    expect(send).toHaveBeenCalledTimes(1);

    const [emailArg, reqOpts] = send.mock.calls[0]!;
    expect(emailArg.from).toBe(VALID_ENV.EMAIL_FROM);
    expect(emailArg.to).toBe(VALID_ENV.OWNER_EMAIL);
    expect(emailArg.text).toContain("Kavya Rao");
    expect(emailArg.text).toContain("9900373149");
    expect(emailArg.text).toContain("Hubballi");
    expect(emailArg.text).toContain("Bengaluru");
    expect(emailArg.text).toContain("2026-12-28");
    expect(emailArg.text).toContain("Household shifting");
    expect(reqOpts.idempotencyKey).toBe("enquiry-id-999");
    expect(reqOpts.signal).toBeInstanceOf(AbortSignal);
  });

  it("handles Resend provider errors without affecting DB persistence and redacts logs", async () => {
    const send = vi.fn<ResendSendClient["send"]>().mockResolvedValue({
      data: null,
      error: {
        name: "validation_error",
        statusCode: 422,
        message: "Rejected for key re_live_SensitiveSecret999",
      },
    });

    const { db, insertEnquiry } = createMockDb();
    const emailNotifier = createResendEmailNotifier({
      env: VALID_ENV,
      clientFactory: () => ({ send }),
    });
    const app = createApp({ db, emailNotifier, generateId: () => "id-err-1" });

    const errorLogs: string[] = [];
    const errSpy = vi.spyOn(console, "error").mockImplementation((msg) => {
      errorLogs.push(String(msg));
    });

    const res = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify(VALID_BODY),
    });
    errSpy.mockRestore();

    expect(res.status).toBe(201);
    expect(insertEnquiry).toHaveBeenCalledTimes(1);
    expect(errorLogs.join("\n")).toContain("owner_email_failed");
    expect(errorLogs.join("\n")).toContain("re_[REDACTED]");
    expect(errorLogs.join("\n")).not.toContain("SensitiveSecret999");
  });

  it("aborts and times out slow Resend requests while keeping DB persistence intact", async () => {
    let observedAborted = false;
    const send = vi.fn<ResendSendClient["send"]>((_payload, opts) => {
      return new Promise((_resolve, reject) => {
        opts.signal.addEventListener("abort", () => {
          observedAborted = true;
          reject(opts.signal.reason);
        });
      });
    });

    const { db, insertEnquiry } = createMockDb();
    const emailNotifier = createResendEmailNotifier({
      env: VALID_ENV,
      clientFactory: () => ({ send }),
      timeoutMs: 25,
    });
    const app = createApp({ db, emailNotifier, generateId: () => "id-timeout-1" });

    const errorLogs: string[] = [];
    const errSpy = vi.spyOn(console, "error").mockImplementation((msg) => {
      errorLogs.push(String(msg));
    });

    const res = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify(VALID_BODY),
    });
    errSpy.mockRestore();

    expect(res.status).toBe(201);
    expect(insertEnquiry).toHaveBeenCalledTimes(1);
    expect(observedAborted).toBe(true);
    expect(errorLogs.join("\n")).toContain("Resend request timed out after 25ms");
  });

  it("keeps DB persistence intact when Resend env configuration is missing", async () => {
    const { db, insertEnquiry } = createMockDb();
    const emailNotifier = createResendEmailNotifier({ env: {} });
    const app = createApp({ db, emailNotifier, generateId: () => "id-noconfig-1" });

    const errorLogs: string[] = [];
    const errSpy = vi.spyOn(console, "error").mockImplementation((msg) => {
      errorLogs.push(String(msg));
    });

    const res = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify(VALID_BODY),
    });
    errSpy.mockRestore();

    expect(res.status).toBe(201);
    expect(insertEnquiry).toHaveBeenCalledTimes(1);
    expect(errorLogs.join("\n")).toContain("Missing RESEND_API_KEY environment variable.");
  });

  it("never sends emails for invalid inputs or honeypot submissions", async () => {
    const send = vi.fn<ResendSendClient["send"]>();
    const { db, insertEnquiry } = createMockDb();
    const emailNotifier = createResendEmailNotifier({
      env: VALID_ENV,
      clientFactory: () => ({ send }),
    });
    const app = createApp({ db, emailNotifier });

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const invalidRes = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ ...VALID_BODY, phone: "111" }),
    });
    expect(invalidRes.status).toBe(400);

    const honeypotRes = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ ...VALID_BODY, trap: "https://bot.example" }),
    });
    expect(honeypotRes.status).toBe(400);

    warnSpy.mockRestore();

    expect(insertEnquiry).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
});
