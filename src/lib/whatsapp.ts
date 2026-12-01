import type { PaymentDetails, Settings } from "./types";

/**
 * Our own WhatsApp contact (not delegates' numbers). `settings.contact_whatsapp` is the master switch:
 * empty or still a placeholder ("+92 300 0000000", "TBC", …) hides every WhatsApp option on the site,
 * in FAQs, legal pages and emails. Saving a real number in admin brings it all back.
 */
const PLACEHOLDER = /0000000|tbc|example|x{3,}/i;

/** Digits for wa.me (country code first), or null when the value is empty or a placeholder. */
export function realWhatsapp(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  if (!raw || PLACEHOLDER.test(raw)) return null;
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 10 && !/^0+$/.test(digits) ? digits : null;
}

/** The site's contact WhatsApp, or null when hidden. */
export function siteWhatsapp(s: Pick<Settings, "contact_whatsapp">): { display: string; digits: string } | null {
  const digits = realWhatsapp(s.contact_whatsapp);
  return digits ? { display: s.contact_whatsapp.trim(), digits } : null;
}

/** Where receipts go: the dedicated receipts number if set, else the contact number. Null when WhatsApp is hidden. */
export function receiptWhatsapp(s: Pick<Settings, "contact_whatsapp">, bank?: Pick<PaymentDetails, "receipt_whatsapp"> | null): string | null {
  const site = siteWhatsapp(s);
  if (!site) return null;
  return realWhatsapp(bank?.receipt_whatsapp) ?? site.digits;
}

/**
 * Removes "…or send it to us on WhatsApp"-style clauses from admin-authored text (FAQ answers),
 * for when WhatsApp is hidden. Mentions of a delegate's own "WhatsApp number" are left alone.
 */
export function stripWhatsappClauses(text: string): string {
  return text
    .replace(/,?\s+or\s+(?:(?:send|sent|message|text|share|reach|contact)\s+)?(?:(?:it|them|us|to)\s+)*(?:on|via|over|through|by)\s+WhatsApp(?:\s+at\s+[+\d][\d\s-]*\d)?/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
