import { Resend } from "resend";

import { redactSensitiveError, validateEmailEnv } from "../config/env";
import type { EmailNotifier, OwnerEmailPayload } from "./contracts";

const DEFAULT_EMAIL_TIMEOUT_MS = 5_000;

export interface ResendSendClient {
  send(
    payload: {
      from: string;
      to: string | string[];
      subject: string;
      html: string;
      text: string;
    },
    options: {
      idempotencyKey: string;
      signal: AbortSignal;
    },
  ): Promise<{
    data: { id: string } | null;
    error: { name?: string; message: string; statusCode?: number | null } | null;
  }>;
}

export interface ResendEmailNotifierOptions {
  env?: Record<string, string | undefined>;
  clientFactory?: (apiKey: string) => ResendSendClient;
  timeoutMs?: number;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "`": "&#96;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"'`]/g, (char) => HTML_ESCAPE_MAP[char] ?? char);
}

export function renderOwnerEnquiryEmail(payload: OwnerEmailPayload): {
  subject: string;
  html: string;
  text: string;
} {
  const movingDateDisplay = payload.date || "Not specified";
  const languageDisplay = payload.lang === "kn" ? "Kannada (kn)" : "English (en)";
  const safeDigits = payload.phone.replace(/\D/g, "");

  const subject = "New moving enquiry from the website";

  const text = [
    "New Moving Enquiry — Shrinidhi Packers & Movers",
    "",
    `Enquiry ID: ${payload.id}`,
    `Customer Name: ${payload.name}`,
    `Mobile Number: ${payload.phone}`,
    `Pickup Location: ${payload.from}`,
    `Destination: ${payload.to}`,
    `Moving Date: ${movingDateDisplay}`,
    `Service Required: ${payload.service}`,
    `Form Language: ${languageDisplay}`,
  ].join("\n");

  const rows: ReadonlyArray<readonly [string, string, boolean?]> = [
    ["Customer Name", escapeHtml(payload.name)],
    ["Mobile Number", escapeHtml(payload.phone), true],
    ["Pickup Location", escapeHtml(payload.from)],
    ["Destination", escapeHtml(payload.to)],
    ["Moving Date", escapeHtml(movingDateDisplay)],
    ["Service Required", escapeHtml(payload.service)],
    ["Language", escapeHtml(languageDisplay)],
    ["Reference ID", escapeHtml(payload.id)],
  ];

  const htmlRows = rows
    .map(([label, safeValue, isPhone]) => {
      const renderedValue =
        isPhone && safeDigits.length === 10
          ? `<a href="tel:+91${safeDigits}" style="color:#1769d2;text-decoration:none;font-weight:600;">${safeValue}</a>`
          : safeValue;
      return `<tr>
        <td style="padding:10px 14px;border-bottom:1px solid #e5eaf2;color:#64748b;font-size:13px;font-weight:600;width:38%;vertical-align:top;">${label}</td>
        <td style="padding:10px 14px;border-bottom:1px solid #e5eaf2;color:#17243a;font-size:14px;word-break:break-word;">${renderedValue}</td>
      </tr>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f5f7fb;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#17243a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f5f7fb;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5eaf2;">
            <tr>
              <td style="background-color:#102d68;padding:20px 24px;border-bottom:4px solid #f47b20;">
                <div style="color:#ffb36f;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">Shrinidhi Packers &amp; Movers</div>
                <h1 style="margin:6px 0 0;color:#ffffff;font-size:20px;line-height:1.3;">New Website Moving Enquiry</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 24px;">
                <p style="margin:0 0 16px;color:#475569;font-size:14px;line-height:1.5;">
                  A visitor submitted a moving quotation request via the website. Details are below:
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e5eaf2;border-radius:8px;border-collapse:collapse;">
                  ${htmlRows}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:14px 24px;background-color:#f8fafc;border-top:1px solid #e5eaf2;color:#64748b;font-size:12px;">
                Stored safely in <code>moving_enquiries</code> · Hubballi, Karnataka
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

function defaultClientFactory(apiKey: string): ResendSendClient {
  const resend = new Resend(apiKey);
  return {
    send(payload, options) {
      return resend.emails.send(payload, options);
    },
  };
}

/**
 * Creates a production EmailNotifier backed by the Resend SDK with:
 * - Lazy validation of RESEND_API_KEY, EMAIL_FROM, and OWNER_EMAIL
 * - Idempotency key (`enquiry-<id>`) to prevent duplicate notifications
 * - AbortController + Promise.race request timeout enforcement
 */
export function createResendEmailNotifier(options: ResendEmailNotifierOptions = {}): EmailNotifier {
  const clientFactory = options.clientFactory ?? defaultClientFactory;
  const timeoutMs = options.timeoutMs ?? DEFAULT_EMAIL_TIMEOUT_MS;

  let cachedApiKey: string | undefined;
  let cachedClient: ResendSendClient | undefined;

  return {
    async notifyOwner(payload: OwnerEmailPayload) {
      const envConfig = validateEmailEnv(options.env ?? process.env);

      if (!cachedClient || cachedApiKey !== envConfig.resendApiKey) {
        cachedClient = clientFactory(envConfig.resendApiKey);
        cachedApiKey = envConfig.resendApiKey;
      }

      const rendered = renderOwnerEnquiryEmail(payload);
      const idempotencyKey = `enquiry-${payload.id}`;
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;

      try {
        const timeoutPromise = new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            const timeoutErr = new Error(`Resend request timed out after ${timeoutMs}ms`);
            controller.abort(timeoutErr);
            reject(timeoutErr);
          }, timeoutMs);
        });

        const sendPromise = cachedClient.send(
          {
            from: envConfig.emailFrom,
            to: envConfig.ownerEmail,
            subject: rendered.subject,
            html: rendered.html,
            text: rendered.text,
          },
          {
            idempotencyKey,
            signal: controller.signal,
          },
        );
        // Prevent unhandled rejection if timeoutPromise wins the race and sendPromise rejects later.
        sendPromise.catch(() => {});

        const result = await Promise.race([sendPromise, timeoutPromise]);

        if (result.error) {
          throw new Error(
            `Resend API error (${result.error.statusCode ?? "unknown"}): ${redactSensitiveError(result.error.message)}`,
          );
        }
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }
    },
  };
}
