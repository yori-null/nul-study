import { storage } from './store';

/* ==========================================================================
   The "I love you" clock — pure logic (no React, no DOM except notifications)
   ========================================================================== */

/** The 66 matching times, exactly as given. Each one fires once per day. */
export const MATCHING_TIMES: readonly string[] = [
  // Repeats
  '00:00', '01:01', '02:02', '03:03', '04:04', '05:05', '06:06', '07:07', '08:08', '09:09', '10:10', '11:11',
  '12:12', '13:13', '14:14', '15:15', '16:16', '17:17', '18:18', '19:19', '20:20', '21:21', '22:22', '23:23',
  // Mirrors
  '01:10', '02:20', '03:30', '04:40', '05:50', '10:01', '12:21', '13:31', '14:41', '15:51', '20:02', '21:12', '23:32',
  // Sequences
  '01:23', '02:34', '03:45', '04:56', '05:43', '10:12', '12:34', '13:45', '14:56', '21:09', '21:23', '23:45',
  // Pairs
  '00:11', '00:22', '00:33', '01:11', '02:22', '03:33', '04:44', '05:55', '10:11', '11:22', '12:33', '13:44',
  '14:55', '20:11', '22:33', '23:44', '21:22',
];

const MATCH_SET = new Set(MATCHING_TIMES);

export const LOVE_TITLE = 'I love you 💙';
export const LOVE_STORAGE_KEY = 'little.sky.loveClock.v1';
const MAX_REMEMBERED = 500;

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

/** Local time as HH:MM (24-hour). */
export function minuteLabel(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isMatchingTime(d: Date): boolean {
  return MATCH_SET.has(minuteLabel(d));
}

/**
 * The next matching time strictly after `d`, wrapping past midnight.
 * `minutes` is how long from now until that minute starts (always >= 1).
 */
export function nextMatch(d: Date): { label: string; minutes: number } | null {
  const start = d.getHours() * 60 + d.getMinutes();
  for (let step = 1; step <= 1440; step++) {
    const t = (start + step) % 1440;
    const label = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
    if (MATCH_SET.has(label)) return { label, minutes: step };
  }
  return null;
}

/* ---------------- Counting (once per matching time per day) ---------------- */

type LoveRecord = { count: number; sent: string[] };

function readRecord(): LoveRecord {
  const r = storage.get<Partial<LoveRecord>>(LOVE_STORAGE_KEY, {});
  return {
    count: typeof r.count === 'number' && r.count >= 0 ? r.count : 0,
    sent: Array.isArray(r.sent) ? r.sent.filter((s) => typeof s === 'string') : [],
  };
}

export function readLoveCount(): number {
  return readRecord().count;
}

/**
 * Records a love for this matching minute if it hasn't been recorded yet today.
 * Returns true only when it is new, so the caller knows to notify. Reads the
 * stored record right before writing, so reloads and other open tabs can't
 * count the same minute twice.
 */
export function recordLove(d: Date): boolean {
  const key = `${dayKey(d)} ${minuteLabel(d)}`;
  const rec = readRecord();
  if (rec.sent.includes(key)) return false;
  const sent = [...rec.sent, key].slice(-MAX_REMEMBERED);
  storage.set(LOVE_STORAGE_KEY, { count: rec.count + 1, sent });
  return true;
}

/* ---------------- Notifications ---------------- */

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function canNotify(): boolean {
  return notificationsSupported() && Notification.permission === 'granted';
}

const ICON = `${import.meta.env.BASE_URL}favicon.svg`;
let workerReady: Promise<ServiceWorkerRegistration | null> | null = null;

/** Registers sw.js once (served from the site root) and resolves when it is active. */
function loveWorker(): Promise<ServiceWorkerRegistration | null> {
  if (workerReady) return workerReady;
  const canRegister =
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof location !== 'undefined' &&
    /^https?:$/.test(location.protocol);
  workerReady = canRegister
    ? navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`)
        .then(() => navigator.serviceWorker.ready)
        .catch(() => null)
    : Promise.resolve(null);
  return workerReady;
}

/** Register the worker up front so it is active well before the first matching time. */
export function prepareLoveWorker(): void {
  void loveWorker();
}

/**
 * Sends the "I love you" notification. Phones need it through the service
 * worker (registration.showNotification); desktops fall back to new Notification.
 */
export function sendLoveNotification(label: string): void {
  if (!canNotify()) return;
  const options: NotificationOptions = {
    body: `It's ${label}.`,
    tag: `love-${label}`,
    icon: ICON,
    badge: ICON,
  };
  const viaPage = () => {
    try {
      new Notification(LOVE_TITLE, options);
    } catch {
      /* this browser needs the service worker path */
    }
  };
  loveWorker().then((reg) => {
    if (reg) reg.showNotification(LOVE_TITLE, options).catch(viaPage);
    else viaPage();
  });
}
