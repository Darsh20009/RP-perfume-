export interface PixelConfig {
  facebookPixelId?: string;
  tiktokPixelId?: string;
  snapchatPixelId?: string;
  twitterPixelId?: string;
  gtmId?: string;
}

export function initPixels(_config: PixelConfig) {
  // Third-party analytics are disabled so they cannot create tracking cookies.
}

export interface PixelEventData {
  value?: number;
  currency?: string;
  contentId?: string;
  contentName?: string;
  contentCategory?: string;
  numItems?: number;
  orderId?: string;
  contents?: Array<{ id: string; quantity: number; price?: number }>;
}

type PixelEvent = "PageView" | "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase";

export function trackPixelEvent(event: PixelEvent, data: PixelEventData = {}) {
  // Keep the existing local diagnostic history, but never send it to a
  // third-party script.
  logPixelEvent(event, data);
}

const PIXEL_LOG_KEY = "rf_pixel_log";
const MAX_LOG = 50;

export interface PixelLogEntry {
  event: string;
  value?: number;
  orderId?: string;
  contentName?: string;
  at: number;
}

export function logPixelEvent(event: string, data: PixelEventData = {}) {
  try {
    const existing: PixelLogEntry[] = JSON.parse(localStorage.getItem(PIXEL_LOG_KEY) || "[]");
    existing.unshift({ event, value: data.value, orderId: data.orderId, contentName: data.contentName, at: Date.now() });
    localStorage.setItem(PIXEL_LOG_KEY, JSON.stringify(existing.slice(0, MAX_LOG)));
  } catch {}
}

export function getPixelLog(): PixelLogEntry[] {
  try {
    return JSON.parse(localStorage.getItem(PIXEL_LOG_KEY) || "[]");
  } catch {
    return [];
  }
}

export function clearPixelLog() {
  try { localStorage.removeItem(PIXEL_LOG_KEY); } catch {}
}
