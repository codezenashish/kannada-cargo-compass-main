import fs from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "@/App";

function fillValidQuoteForm() {
  fireEvent.change(screen.getByLabelText(/Full Name|ಪೂರ್ಣ ಹೆಸರು/), {
    target: { value: "Asha Kulkarni" },
  });
  fireEvent.change(screen.getByLabelText(/10-digit Mobile Number|10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ/), {
    target: { value: "9900373149" },
  });
  fireEvent.change(screen.getByLabelText(/Moving From|ಎಲ್ಲಿಂದ ಸ್ಥಳಾಂತರ/), {
    target: { value: "Hubballi" },
  });
  fireEvent.change(screen.getByLabelText(/Moving To|ಎಲ್ಲಿಗೆ ಸ್ಥಳಾಂತರ/), {
    target: { value: "Bengaluru" },
  });
  fireEvent.change(screen.getByLabelText(/Service Required|ಬೇಕಾದ ಸೇವೆ/), {
    target: { value: "Household shifting" },
  });
}

describe("Standalone React SPA", () => {
  const originalFetch = globalThis.fetch;
  const originalOpen = window.open;

  beforeEach(() => {
    document.documentElement.lang = "en";
  });

  afterEach(() => {
    cleanup();
    globalThis.fetch = originalFetch;
    window.open = originalOpen;
    vi.restoreAllMocks();
  });

  it("renders landing page sections, toggles English/Kannada, and toggles FAQ items", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Moving Made Easy.");
    expect(document.documentElement.lang).toBe("en");

    const langButton = screen.getByRole("button", { name: "ಕನ್ನಡ" });
    fireEvent.click(langButton);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ಸ್ಥಳಾಂತರ ಸುಲಭ.");
    expect(document.documentElement.lang).toBe("kn");

    const faqButton = screen.getByRole("button", {
      name: /ಹುಬ್ಬಳ್ಳಿಯ ಹೊರಗೂ ಸೇವೆ ನೀಡುತ್ತೀರಾ/i,
    });
    expect(faqButton).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(faqButton);
    expect(faqButton).toHaveAttribute("aria-expanded", "true");
  });

  it("rejects invalid Indian mobile numbers without calling fetch or WhatsApp", () => {
    const fetchMock = vi.fn();
    const openMock = vi.fn();
    globalThis.fetch = fetchMock as typeof fetch;
    window.open = openMock as typeof window.open;

    render(<App />);
    fillValidQuoteForm();
    fireEvent.change(screen.getByLabelText(/10-digit Mobile Number/), {
      target: { value: "5900373149" },
    });

    const form = document.getElementById("quoteForm") as HTMLFormElement;
    // Bypass native pattern validity in jsdom to exercise JS validation guard directly.
    vi.spyOn(form, "reportValidity").mockReturnValue(true);
    fireEvent.submit(form);

    expect(openMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Please enter a valid 10-digit Indian mobile number.",
    );
  });

  it("opens WhatsApp synchronously without waiting for fetch and prevents duplicate submissions", async () => {
    let resolveFetch: ((value: Response) => void) | undefined;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const openMock = vi.fn();
    globalThis.fetch = fetchMock as typeof fetch;
    window.open = openMock as typeof window.open;

    render(<App />);
    fillValidQuoteForm();

    const submitBtn = screen.getByRole("button", { name: /Send Enquiry/i });
    const form = document.getElementById("quoteForm") as HTMLFormElement;
    vi.spyOn(form, "reportValidity").mockReturnValue(true);

    // Submit once: WhatsApp opens immediately while fetch is still pending.
    fireEvent.submit(form);
    expect(openMock).toHaveBeenCalledTimes(1);
    expect(openMock.mock.calls[0]?.[0]).toMatch(/^https:\/\/wa\.me\/919900373149\?text=/);
    expect(openMock.mock.calls[0]?.[1]).toBe("_blank");
    expect(openMock.mock.calls[0]?.[2]).toBe("noopener");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(submitBtn).toBeDisabled();
    expect(submitBtn).toHaveAttribute("aria-busy", "true");

    // Rapid duplicate submit while in-flight is ignored.
    fireEvent.submit(form);
    expect(openMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFetch?.(
        new Response(JSON.stringify({ ok: true, id: "enq-1" }), {
          status: 201,
          headers: { "content-type": "application/json" },
        }),
      );
    });

    await waitFor(() => expect(submitBtn).not.toBeDisabled());
    expect(screen.getByRole("status")).toHaveTextContent(
      "WhatsApp enquiry prepared. Please press Send in WhatsApp.",
    );

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/enquiries");
    expect(init.method).toBe("POST");
    expect(init.keepalive).toBe(true);
    const reqHeaders = init.headers as Record<string, string>;
    expect(reqHeaders["Content-Type"]).toBe("application/json");
    expect(reqHeaders["Idempotency-Key"]).toMatch(/^[A-Za-z0-9._:-]{8,128}$/);
    const firstKey = reqHeaders["Idempotency-Key"];
    expect(JSON.parse(String(init.body))).toEqual({
      name: "Asha Kulkarni",
      phone: "9900373149",
      from: "Hubballi",
      to: "Bengaluru",
      date: "",
      service: "Household shifting",
      lang: "en",
      trap: "",
    });

    // Resubmitting identical fields reuses the same Idempotency-Key; changing a field rotates it.
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ ok: true, id: "enq-1", deduplicated: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    await act(async () => {
      fireEvent.submit(form);
    });
    await waitFor(() => expect(submitBtn).not.toBeDisabled());
    const secondHeaders = (fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1]
      .headers as Record<string, string>;
    expect(secondHeaders["Idempotency-Key"]).toBe(firstKey);

    fireEvent.change(screen.getByLabelText(/Moving To/), { target: { value: "Mysuru" } });
    await act(async () => {
      fireEvent.submit(form);
    });
    await waitFor(() => expect(submitBtn).not.toBeDisabled());
    const thirdHeaders = (fetchMock.mock.calls[2] as unknown as [string, RequestInit])[1]
      .headers as Record<string, string>;
    expect(thirdHeaders["Idempotency-Key"]).not.toBe(firstKey);
  });

  it("shows localized feedback when the background API returns rate limit or server errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error: "Too many requests" }), {
        status: 429,
        headers: { "content-type": "application/json" },
      }),
    );
    const openMock = vi.fn();
    globalThis.fetch = fetchMock as typeof fetch;
    window.open = openMock as typeof window.open;

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    fillValidQuoteForm();

    const form = document.getElementById("quoteForm") as HTMLFormElement;
    vi.spyOn(form, "reportValidity").mockReturnValue(true);
    fireEvent.submit(form);

    expect(openMock).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("ಹಲವು ವಿಚಾರಣೆಗಳನ್ನು ಕಳುಹಿಸಲಾಗಿದೆ."),
    );
  });

  it("preserves SEO meta tags, Open Graph tags, JSON-LD, favicon, and robots.txt", () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf8");
    expect(html).toContain(
      "<title>Shrinidhi Packers &amp; Movers | Packers and Movers in Hubballi</title>",
    );
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('name="twitter:card"');
    expect(html).toContain('rel="icon" href="/favicon.png"');
    expect(html).toContain('"@type": "MovingCompany"');
    expect(html).toContain('"latitude": 15.3409655');

    expect(fs.existsSync(path.resolve(process.cwd(), "public/favicon.png"))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), "public/robots.txt"))).toBe(true);
  });
});
