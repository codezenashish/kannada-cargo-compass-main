import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import postgres from "postgres";

const STATE_FILE = process.env["E2E_STATE_FILE"] ?? path.join(os.tmpdir(), "spm-e2e-postgres.json");

function getDbConnection(): postgres.Sql {
  const raw = fs.readFileSync(STATE_FILE, "utf8");
  const { dbUrl } = JSON.parse(raw) as { dbUrl: string };
  return postgres(dbUrl, { prepare: false, max: 1 });
}

test.describe("Shrinidhi Packers & Movers E2E", () => {
  test("loads page cleanly, verifies SEO/security/performance signals, images, map embed, FAQ, and accessibility", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const legacyRequests: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("request", (req) => {
      const url = req.url();
      if (/supabase\.co|lovable\.(cloud|dev)/i.test(url)) {
        legacyRequests.push(url);
      }
    });

    const response = await page.goto("/");
    expect(response?.status()).toBe(200);

    // Performance & above-the-fold layout: no horizontal overflow and hero image loaded cleanly.
    const metrics = await page.evaluate(() => {
      const heroImg = document.querySelector(".hero-bg") as HTMLImageElement | null;
      return {
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        h1Count: document.querySelectorAll("h1").length,
        hasMain: Boolean(document.querySelector("main#main-content")),
        hasHeader: Boolean(document.querySelector("header")),
        hasFooter: Boolean(document.querySelector("footer")),
        heroComplete: Boolean(heroImg?.complete && heroImg.naturalWidth > 0),
        title: document.title,
      };
    });

    expect(metrics.overflowX).toBe(false);
    expect(metrics.h1Count).toBe(1);
    expect(metrics.hasMain).toBe(true);
    expect(metrics.hasHeader).toBe(true);
    expect(metrics.hasFooter).toBe(true);
    expect(metrics.heroComplete).toBe(true);
    expect(metrics.title).toContain("Shrinidhi Packers & Movers");

    // SEO metadata & static files
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(jsonLd).toContain('"MovingCompany"');
    expect(jsonLd).toContain("15.3409655");

    const robotsRes = await page.request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const faviconRes = await page.request.get("/favicon.png");
    expect(faviconRes.status()).toBe(200);

    // API health & security headers through Vite proxy -> Hono
    const healthRes = await page.request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    expect(healthRes.headers()["x-content-type-options"]).toBe("nosniff");
    expect(healthRes.headers()["cache-control"]).toBe("no-store");
    expect(healthRes.headers()["x-frame-options"]).toBe("DENY");

    // Keyboard accessibility: skip link focuses cleanly onto main content anchor.
    await page.keyboard.press("Tab");
    const focusedClass = await page.evaluate(() => document.activeElement?.className ?? "");
    expect(focusedClass).toBe("skip-link");

    // IntersectionObserver mounts the Google Map iframe lazily when scrolling near contact section.
    const mapPanel = page.locator(".map-panel");
    await mapPanel.scrollIntoViewIfNeeded();
    await expect(mapPanel).toHaveAttribute("data-map-state", "ready");
    await expect(mapPanel.locator("iframe")).toHaveAttribute("src", /google\.com\/maps\/embed/);

    // FAQ toggle updates aria-expanded accurately.
    const firstFaq = page.locator(".faq button").first();
    await expect(firstFaq).toHaveAttribute("aria-expanded", "false");
    await firstFaq.click();
    await expect(firstFaq).toHaveAttribute("aria-expanded", "true");

    expect(legacyRequests).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test("toggles English and Kannada translations and mobile navigation drawer safely", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toContainText("Moving Made Easy.");

    if (isMobile) {
      const menuBtn = page.locator(".menu-btn");
      await expect(menuBtn).toBeVisible();
      await menuBtn.click();
      await expect(menuBtn).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await expect(menuBtn).toHaveAttribute("aria-expanded", "false");
    }

    await page.getByRole("button", { name: "ಕನ್ನಡ" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "kn");
    await expect(page.locator("h1")).toContainText("ಸ್ಥಳಾಂತರ ಸುಲಭ.");

    await page.getByRole("button", { name: "English" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("h1")).toContainText("Moving Made Easy.");
  });

  test("validates phone numbers, opens WhatsApp synchronously, persists to PostgreSQL, and prevents duplicate DB inserts via Idempotency-Key", async ({
    page,
  }) => {
    // Capture synchronous window.open calls deterministically without leaving blank tabs.
    await page.addInitScript(() => {
      const opened: Array<{ url: string; target?: string; features?: string }> = [];
      (window as unknown as { __openedUrls: typeof opened }).__openedUrls = opened;
      window.open = ((url?: string | URL, target?: string, features?: string) => {
        opened.push({
          url: String(url ?? ""),
          ...(target !== undefined ? { target } : {}),
          ...(features !== undefined ? { features } : {}),
        });
        return null;
      }) as typeof window.open;
    });

    await page.goto("/");

    const uniquePhone = `98${String(Math.floor(10000000 + Math.random() * 89999999))}`;
    await page.getByLabel("Full Name").fill("E2E Customer");
    // Browser HTML5 pattern rejects non-[6-9] start; verify invalid form does not call WhatsApp or /api/enquiries.
    await page.getByLabel("10-digit Mobile Number").fill("5123456789");
    await page.getByLabel("Moving From").fill("Hubballi");
    await page.getByLabel("Moving To").fill("Bengaluru");
    await page.getByLabel("Moving Date").fill("2026-12-29");
    await page.getByLabel("Service Required").selectOption("Household shifting");
    await page.getByRole("button", { name: /Send Enquiry/i }).click();

    const openedBeforeFix = await page.evaluate(
      () => (window as unknown as { __openedUrls: Array<{ url: string }> }).__openedUrls,
    );
    expect(openedBeforeFix).toHaveLength(0);

    await page.getByLabel("10-digit Mobile Number").fill(uniquePhone);

    const postPromise = page.waitForResponse(
      (res) => res.url().includes("/api/enquiries") && res.request().method() === "POST",
    );
    await page.getByRole("button", { name: /Send Enquiry/i }).click();
    const firstResponse = await postPromise;

    expect(firstResponse.status()).toBe(201);
    const firstJson = (await firstResponse.json()) as { ok: boolean; id: string };
    expect(firstJson.ok).toBe(true);
    expect(firstJson.id).toBeTruthy();

    const openedAfterFirst = await page.evaluate(
      () =>
        (window as unknown as { __openedUrls: Array<{ url: string; target?: string }> })
          .__openedUrls,
    );
    expect(openedAfterFirst).toHaveLength(1);
    expect(openedAfterFirst[0]?.url).toMatch(/^https:\/\/wa\.me\/919900373149\?text=/);
    expect(openedAfterFirst[0]?.url).toContain(encodeURIComponent("E2E Customer"));
    expect(openedAfterFirst[0]?.target).toBe("_blank");

    await expect(page.getByRole("status")).toContainText("WhatsApp enquiry prepared");

    // Verify PostgreSQL row persistence.
    const sql = getDbConnection();
    try {
      const rows = await sql<{ id: string; phone: string; moving_from: string }[]>`
        SELECT id, phone, moving_from
        FROM public.moving_enquiries
        WHERE id = ${firstJson.id}
      `;
      expect(rows).toHaveLength(1);
      expect(rows[0]?.phone).toBe(uniquePhone);

      // Re-submitting identical form inputs reuses Idempotency-Key -> 200 deduplicated, still 1 DB row.
      const replayPromise = page.waitForResponse(
        (res) => res.url().includes("/api/enquiries") && res.request().method() === "POST",
      );
      await page.getByRole("button", { name: /Send Enquiry/i }).click();
      const replayResponse = await replayPromise;
      expect(replayResponse.status()).toBe(200);
      expect(await replayResponse.json()).toMatchObject({
        ok: true,
        id: firstJson.id,
        deduplicated: true,
      });

      const countAfterReplay = await sql<{ count: string }[]>`
        SELECT count(*)::text AS count
        FROM public.moving_enquiries
        WHERE phone = ${uniquePhone}
      `;
      expect(countAfterReplay[0]?.count).toBe("1");
    } finally {
      await sql.end({ timeout: 5 });
    }
  });
});
