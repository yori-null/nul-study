import { useEffect, useState } from 'react';
import {
  MATCHING_TIMES,
  canNotify,
  isMatchingTime,
  minuteLabel,
  nextMatch,
  notificationsSupported,
  prepareLoveWorker,
  readLoveCount,
  recordLove,
  sendLoveNotification,
} from '../../lib/loveClock';
import './LoveClock.css';

type Perm = NotificationPermission | 'unsupported';

const readPermission = (): Perm => (notificationsSupported() ? Notification.permission : 'unsupported');

const isIOS = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
const isHomeScreenApp = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export default function LoveClock() {
  const [now, setNow] = useState(() => new Date());
  const [count, setCount] = useState(() => readLoveCount());
  const [perm, setPerm] = useState<Perm>(readPermission);

  // Tick every second, but only re-render when the minute changes.
  useEffect(() => {
    prepareLoveWorker();
    let lastMinute = '';

    const check = () => {
      const d = new Date();
      const key = minuteLabel(d);
      if (key === lastMinute) return;
      lastMinute = key;
      setNow(d);
      // Only a sent notification counts, so the count only moves when one goes out.
      if (isMatchingTime(d) && canNotify() && recordLove(d)) {
        sendLoveNotification(key);
        setCount(readLoveCount());
      }
    };

    check();
    const timer = window.setInterval(check, 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    // Another open tab may have counted a time; keep this tab's number in step.
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith('little.sky.loveClock')) setCount(readLoveCount());
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const label = minuteLabel(now);
  const isNowMatch = isMatchingTime(now);
  const next = nextMatch(now);

  const askForPermission = () => {
    if (!notificationsSupported()) return;
    Notification.requestPermission().then(setPerm, () => setPerm(readPermission()));
  };

  return (
    <section className="chapter lovec" id="love-clock" aria-labelledby="lovec-title">
      <div className="chapter__inner">
        <header className="section-head reveal">
          <span className="eyebrow">A little extra</span>
          <h2 id="lovec-title">The sky clock</h2>
          <p>Keep this page open in a tab. At each of its matching times, a little notification arrives.</p>
        </header>

        <div className={`lovec__card glass reveal ${isNowMatch ? 'is-love' : ''}`}>
          <time className="lovec__clock" dateTime={label}>
            {label}
          </time>

          <p className="lovec__next">
            {next ? (
              <>
                Next “I love you” at <strong>{next.label}</strong>, in {next.minutes}{' '}
                {next.minutes === 1 ? 'minute' : 'minutes'}
              </>
            ) : (
              'No matching times today.'
            )}
          </p>

          <div className="lovec__counter">
            <span className="lovec__counter-label">I love yous</span>
            <span className="lovec__counter-num" key={count}>
              {count}
            </span>
          </div>

          <div className="lovec__notify">
            {perm === 'default' && (
              <button type="button" className="btn" onClick={askForPermission}>
                Turn on notifications
              </button>
            )}
            {perm === 'granted' && <p className="lovec__status">Notifications are on 💙</p>}
            {perm === 'denied' && (
              <p className="lovec__status lovec__status--warn">
                Notifications are blocked for this site. To allow them, open your browser's site settings
                (the padlock or site icon in the address bar), find <em>Notifications</em>, change it to{' '}
                <em>Allow</em>, then reload this page.
              </p>
            )}
            {perm === 'unsupported' && (
              <p className="lovec__status lovec__status--warn">
                {isIOS() && !isHomeScreenApp()
                  ? 'On iPhone, add this page to your Home Screen, open it from there and allow notifications.'
                  : "This browser can't show notifications, but the clock and counter still work while the page is open."}
              </p>
            )}
          </div>

          <details className="lovec__details">
            <summary>All {MATCHING_TIMES.length} matching times</summary>
            <ul className="lovec__list">
              {MATCHING_TIMES.map((t) => (
                <li
                  key={t}
                  className={t === label ? 'is-now' : t === next?.label ? 'is-next' : undefined}
                  aria-current={t === label ? 'time' : undefined}
                >
                  {t}
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>
    </section>
  );
}
