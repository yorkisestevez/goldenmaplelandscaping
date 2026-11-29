import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { applyConsent, CONSENT_BANNER_CLASS, readStoredConsent, type ConsentChoice } from '../utils/analytics';

/**
 * Notice with a choice. Analytics runs until the visitor declines; Accept also
 * allows ad cookies. The banner is fixed so it does not shift page content. A
 * stored choice is applied in the document head before gtag config; this only
 * shows when there is no choice yet.
 */
export function ConsentBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const visible = readStoredConsent() === null;
    setOpen(visible);
    document.documentElement.classList.toggle('gm-consent-open', visible);
    return () => document.documentElement.classList.remove('gm-consent-open');
  }, []);

  if (!open) return null;

  const choose = (choice: ConsentChoice) => {
    applyConsent(choice);
    document.documentElement.classList.remove('gm-consent-open');
    setOpen(false);
  };

  return (
    <div
      className={CONSENT_BANNER_CLASS}
      role="dialog"
      aria-labelledby="gm-consent-title"
    >
      <p id="gm-consent-title">
        We measure visits to improve this site. Ad cookies only if you accept.{' '}
        <Link to="/privacy">Privacy</Link>
      </p>
      <div className="gm-consent-actions">
        <button type="button" className="gm-consent-decline" onClick={() => choose('denied')}>
          Decline
        </button>
        <button type="button" className="gm-consent-accept" onClick={() => choose('granted')}>
          Accept
        </button>
      </div>
    </div>
  );
}
