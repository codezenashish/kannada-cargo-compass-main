import { useEffect, useRef, useState, type FormEvent } from "react";
import { isValidIndianMobile } from "@/shared/enquiry";
import type { Lang } from "@/shared/language";
import type { Translate } from "@/features/language/useLanguage";
import { buildEnquiryMessage, whatsappUrl } from "./whatsapp";

const createSubmissionKey = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

export function useEnquiryForm(lang: Lang, t: Translate) {
  const [toast, setToast] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const mountedRef = useRef(true);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idempotencyRef = useRef<{ signature: string; key: string } | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 4500);
  };

  const showSaveFailure = () =>
    showToast(
      t(
        "WhatsApp opened, but saving a backup copy failed. Please complete sending on WhatsApp.",
        "ವಾಟ್ಸಾಪ್ ತೆರೆಯಲಾಗಿದೆ, ಆದರೆ ಬ್ಯಾಕಪ್ ಪ್ರತಿ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಕಳುಹಿಸುವುದನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ.",
      ),
    );

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const d = new FormData(form);
    const field = (name: string) => String(d.get(name) ?? "");
    const phone = field("phone").replace(/\D/g, "");
    if (!isValidIndianMobile(phone)) {
      showToast(
        t(
          "Please enter a valid 10-digit Indian mobile number.",
          "ದಯವಿಟ್ಟು ಸರಿಯಾದ 10 ಅಂಕಿಯ ಭಾರತೀಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.",
        ),
      );
      return;
    }
    const enquiry = {
      name: field("name"),
      phone,
      from: field("from"),
      to: field("to"),
      date: field("date"),
      service: field("service"),
    };
    const trap = field("website");
    const signature = JSON.stringify({ ...enquiry, lang });
    const idempotencyKey =
      idempotencyRef.current?.signature === signature
        ? idempotencyRef.current.key
        : createSubmissionKey();
    idempotencyRef.current = { signature, key: idempotencyKey };

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    // Save a copy, but never block WhatsApp on it: the popup must open in the click.
    window.open(whatsappUrl(buildEnquiryMessage(lang, enquiry)), "_blank", "noopener");
    showToast(
      t(
        "WhatsApp enquiry prepared. Please press Send in WhatsApp.",
        "ವಾಟ್ಸಾಪ್ ವಿಚಾರಣೆ ಸಿದ್ಧವಾಗಿದೆ. ದಯವಿಟ್ಟು ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ Send ಒತ್ತಿರಿ.",
      ),
    );

    const apiBase = import.meta.env.VITE_API_URL ?? "";
    void fetch(`${apiBase}/api/enquiries`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      keepalive: true,
      body: JSON.stringify({ ...enquiry, lang, trap }),
    })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as { ok?: unknown } | null;
        if (response.ok && body?.ok === true) return;
        if (!mountedRef.current) return;
        if (response.status === 429) {
          showToast(
            t(
              "Too many enquiries sent. Please continue on WhatsApp or try again shortly.",
              "ಹಲವು ವಿಚಾರಣೆಗಳನ್ನು ಕಳುಹಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಮುಂದುವರಿಯಿರಿ ಅಥವಾ ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
            ),
          );
          return;
        }
        showSaveFailure();
      })
      .catch((err) => {
        console.error("Enquiry background save failed:", err);
        if (!mountedRef.current) return;
        showSaveFailure();
      })
      .finally(() => {
        isSubmittingRef.current = false;
        if (mountedRef.current) {
          setIsSubmitting(false);
        }
      });
  };

  return { handleSubmit, isSubmitting, toast };
}
