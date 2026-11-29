/**
 * Single source of truth for analytics + conversion tracking.
 *
 * Configured via Vite env vars (set in Netlify environment variables):
 *   VITE_GA4_ID                   — e.g. "G-XXXXXXXXXX"
 *   VITE_META_PIXEL_ID            — e.g. "2084193635490617"
 *   VITE_GOOGLE_ADS_ID            — e.g. "AW-1234567890"
 *   VITE_GOOGLE_ADS_LEAD_LABEL    — conversion action label for the "Lead" event,
 *                                   formatted as "AW-1234567890/AbCdEfGhIj"
 *   VITE_CLARITY_ID               — Microsoft Clarity project ID, e.g. "qxz1abc2de"
 *                                   Enables session recordings + heatmaps.
 *
 * Production builds keep the live IDs in this module even when env injection
 * is missing, so the post-deploy guard can still see them. Dev builds stay
 * dark unless the env vars are set. Every function no-ops cleanly when the
 * relevant ID is missing.
 *
 * Clarity and the Meta Pixel wait for the first interaction or ~3s. Analytics
 * (GA4 storage and Clarity) runs unless the visitor declined; ad storage and
 * the Meta Pixel wait for Accept. The document head only sets Consent Mode.
 * gtag.js loads on the first input or browser idle, whichever
 * comes first, and always within ~2.5s so a visitor who leaves without
 * touching the page is still counted. Lead and call events are not consent-gated
 * here — Consent Mode decides storage. A conversion that happens before the
 * script arrives is queued on dataLayer and the script is requested then.
 * An engagement event fired earlier is held here instead: gtag.js drops any
 * event queued ahead of its config. Only a real visitor on the live host
 * reaches any tag at all (trackingGate.ts).
 *
 * GA4 is configured with send_page_view:false and one explicit page_view per
 * page. The Ads container sends one page_view on config and ignores
 * send_page_view:false, so the first view does not also send an Ads event.
 * Later views send one explicit page_view to each tag. The container's
 * history listener would add a second hit (Ads with an empty title, and a
 * GA4 hit that keeps the first page's title), so that listener is removed.
 */

import { pushPage, pushClick, getBehaviorFields } from './behavior';
import { onInteractOrSoon } from './defer';
import { shouldFireLeadConversion, type LeadFormFields } from './leadQualification';
import { decideTracking } from './trackingGate';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    clarity?: (...args: unknown[]) => void;
    __gmAnalyticsTest?: boolean;
  }
}

const CONSENT_KEY = 'gm-consent';

/** Live IDs. Kept as literals so production bundles contain them. */
const GA4_ID =
  (import.meta.env.VITE_GA4_ID as string | undefined)?.trim() ||
  (import.meta.env.PROD ? 'G-1BRTV91W3Z' : '');
const META_PIXEL_ID =
  (import.meta.env.VITE_META_PIXEL_ID as string | undefined)?.trim() ||
  (import.meta.env.PROD ? '2084193635490617' : '');
const GOOGLE_ADS_ID =
  (import.meta.env.VITE_GOOGLE_ADS_ID as string | undefined)?.trim() ||
  (import.meta.env.PROD ? 'AW-10839158941' : '');
const GOOGLE_ADS_LEAD_LABEL =
  (import.meta.env.VITE_GOOGLE_ADS_LEAD_LABEL as string | undefined)?.trim() || '';
// Click to call — CID 513-052-1150. Do not use the page-load Contact label.
const GOOGLE_ADS_CALL_LABEL =
  (import.meta.env.VITE_GOOGLE_ADS_CALL_LABEL as string | undefined)?.trim() ||
  'AW-10839158941/0CDHCIO2iPEbEJ3hwbAo';
const CLARITY_ID =
  (import.meta.env.VITE_CLARITY_ID as string | undefined)?.trim() ||
  (import.meta.env.PROD ? 'wisgcj7yvw' : '');

const isDev = import.meta.env.DEV === true;
const isBrowser = typeof window !== 'undefined';

export type ConsentChoice = 'granted' | 'denied';

type ConsentState = 'granted' | 'denied';

/** The consent banner's root class; a press inside it decides consent and must not start trackers first. */
export const CONSENT_BANNER_CLASS = 'gm-consent';

/** Analytics runs unless the visitor declined; ad storage waits for Accept. */
const consentFor = (choice: ConsentChoice | null) => {
  const ads: ConsentState = choice === 'granted' ? 'granted' : 'denied';
  const analytics: ConsentState = choice === 'denied' ? 'denied' : 'granted';
  return { ad_storage: ads, analytics_storage: analytics, ad_user_data: ads, ad_personalization: ads };
};

/** The same choice in Clarity's consentv2 shape (its keys are case-sensitive). */
const clarityConsentFor = (choice: ConsentChoice | null) => {
  const google = consentFor(choice);
  return { ad_Storage: google.ad_storage, analytics_Storage: google.analytics_storage };
};

/** The choice made on this page load, kept in memory so Decline holds when the browser blocks storage. */
let choiceThisVisit: ConsentChoice | null = null;

export function readStoredConsent(): ConsentChoice | null {
  if (!isBrowser) return null;
  if (choiceThisVisit) return choiceThisVisit;
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    if (value === 'granted' || value === 'denied') return value;
  } catch {
    /* private mode */
  }
  return null;
}

let initialized = false;
let googleTagLoaded = false;
let googleTagLoading = false;
let queuedViews: { path: string; title?: string }[] = [];
let queuedEvents: { action: string; label?: string }[] = [];
let tracked: boolean | null = null;
let metaArmed = false;
let pixelScriptRequested = false;
let clarityScriptRequested = false;
let deferredArmed = false;
let deferredStarted = false;

type FbqStub = NonNullable<Window['fbq']> & {
  queue: unknown[];
  loaded?: boolean;
  version?: string;
  push?: FbqStub;
  callMethod?: (...args: unknown[]) => void;
};

/**
 * Meta's snippet. Callers use `fbq?.()`, and an optional call does not bind
 * `this` to the function, so `this.queue` throws and takes the page down.
 * The queue lives on the function object (`n.queue`), the same way Meta writes it.
 */
function installFbqStub(): void {
  if (!isBrowser || window.fbq) return;
  let n: FbqStub;
  n = function fbq() {
    // eslint-disable-next-line prefer-rest-params
    const args = arguments;
    if (typeof n.callMethod === 'function') n.callMethod.apply(n, args as unknown as unknown[]);
    else n.queue.push(args);
  } as FbqStub;
  window.fbq = n;
  if (!window._fbq) window._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = '2.0';
  n.queue = [];
}

/** Decided once per page load (trackingGate.ts); `?notrack=` is stored on the way. */
function trackingOn(): boolean {
  if (!isBrowser) return false;
  if (tracked === null) {
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      /* blocked site data */
    }
    tracked = decideTracking({
      search: window.location.search,
      hostname: window.location.hostname,
      webdriver: navigator.webdriver === true,
      testOptIn: window.__gmAnalyticsTest === true,
      storage,
    });
    dropNoTrackParam();
    if (isDev && !tracked) console.log('[analytics] off: not the live host, an automated browser, or ?notrack');
  }
  return tracked;
}

/**
 * A link copied with `?notrack=` must not opt out whoever opens it, so the parameter leaves the address bar once read.
 * The router keeps its own copy of that first location, so the first page view of an owner's visit still shows it.
 */
function dropNoTrackParam(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('notrack')) return;
  url.searchParams.delete('notrack');
  try {
    History.prototype.replaceState.call(history, history.state, '', url);
  } catch {
    /* a sandboxed frame: the parameter stays in the address bar */
  }
}

const sendEngagement = (action: string, label?: string) => window.gtag?.('event', action, { event_label: label });

/** A tracker failure must not reject the React render. */
function guardAnalytics(run: () => void): void {
  try {
    run();
  } catch (error) {
    if (isDev) console.warn('[analytics] swallowed', error);
  }
}

/** Queue Meta events immediately once consent is granted; the network script waits. */
function armMeta(): void {
  if (!isBrowser || !META_PIXEL_ID || metaArmed) return;
  metaArmed = true;
  installFbqStub();
  window.fbq?.('init', META_PIXEL_ID);
}

function loadMetaScript(): void {
  if (!isBrowser || !metaArmed || pixelScriptRequested) return;
  pixelScriptRequested = true;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);
}

function loadClarity(): void {
  if (!isBrowser || !CLARITY_ID || clarityScriptRequested) return;
  clarityScriptRequested = true;
  /* eslint-disable */
  // Queue on c[a], not `this`. Optional calls do not bind the function.
  (function (c: any, l: Document, a: string, r: string, i: string) {
    c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
    const t = l.createElement(r) as HTMLScriptElement;
    t.async = true;
    t.src = 'https://www.clarity.ms/tag/' + i;
    const y = l.getElementsByTagName(r)[0];
    y.parentNode!.insertBefore(t, y);
  })(window, document, 'clarity', 'script', CLARITY_ID);
  /* eslint-enable */
  window.clarity?.('consentv2', clarityConsentFor(readStoredConsent()));
}

/** Clarity unless the visitor declined; the Meta Pixel only after Accept. */
function startDeferredTrackers(): void {
  if (readStoredConsent() === 'denied') return;
  loadClarity();
  loadMetaScript();
}

function scheduleDeferredTrackers(): void {
  if (!isBrowser || deferredArmed || readStoredConsent() === 'denied' || !trackingOn()) return;
  deferredArmed = true;
  if (readStoredConsent() === 'granted') armMeta();
  const start = (event?: Event) => {
    guardAnalytics(() => {
      if (deferredStarted) return;
      if (event?.target instanceof Element && event.target.closest(`.${CONSENT_BANNER_CLASS}`)) return;
      deferredStarted = true;
      cleanup();
      startDeferredTrackers();
    });
  };
  const events = ['pointerdown', 'keydown', 'touchstart'] as const;
  const cleanup = () => {
    events.forEach((event) => window.removeEventListener(event, start));
  };
  events.forEach((event) => window.addEventListener(event, start, { passive: true }));
  window.setTimeout(start, 3000);
}

/** Accept adds the Meta Pixel; Clarity is already running or scheduled. */
function grantAdTrackers(): void {
  if (!trackingOn()) return;
  armMeta();
  if (deferredStarted) loadMetaScript();
  else scheduleDeferredTrackers();
}

export function applyConsent(choice: ConsentChoice): void {
  guardAnalytics(() => {
    if (!isBrowser) return;
    choiceThisVisit = choice;
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      /* private mode */
    }
    window.gtag?.('consent', 'update', consentFor(choice));
    window.clarity?.('consentv2', clarityConsentFor(choice));
    if (choice === 'granted') grantAdTrackers();
  });
}

function ensureGtagStub(): boolean {
  const hadStub = typeof window.gtag === 'function';
  window.dataLayer = window.dataLayer || [];
  if (!hadStub) {
    // Push onto window.dataLayer, not `this`. Optional calls do not bind the function.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments as unknown as unknown[]);
    } as Window['gtag'];
  }
  return hadStub;
}

function pagePayload(path: string, title?: string) {
  const page_path = path || `${window.location.pathname}${window.location.search}`;
  const page_location = new URL(page_path, window.location.origin).href;
  return {
    page_path,
    page_title: title || document.title,
    page_location,
  };
}

/**
 * The Google tag wraps history.pushState and then sends its own page_view on
 * every client navigation. Dropping the dataLayer event after that wrap still
 * lets the hit out, because the tag processes the event inside its own push.
 * Restoring the native history methods, and keeping a filter outside the
 * tag's push, stops that second hit. Explicit page_view events do not travel
 * through this history event, so they still send.
 */
function installGoogleHistoryGuard(): void {
  const nativePush = History.prototype.pushState;
  const nativeReplace = History.prototype.replaceState;
  const restoreHistory = () => {
    if (history.pushState !== nativePush) history.pushState = nativePush;
    if (history.replaceState !== nativeReplace) history.replaceState = nativeReplace;
  };
  const keepFilterOuter = () => {
    const layer = window.dataLayer;
    if (!layer) return;
    const current = layer.push as typeof layer.push & { __gmHistoryFilter?: boolean };
    if (current.__gmHistoryFilter) return;
    const inner = current.bind(layer);
    const wrapped = function push(...args: unknown[]) {
      const first = args[0] as { event?: unknown } | undefined;
      if (first && typeof first === 'object' && typeof first.event === 'string' && first.event.includes('history')) {
        return 0;
      }
      return inner(...(args as Parameters<typeof inner>));
    } as typeof layer.push & { __gmHistoryFilter?: boolean };
    wrapped.__gmHistoryFilter = true;
    layer.push = wrapped;
  };
  restoreHistory();
  keepFilterOuter();
  const id = window.setInterval(() => {
    restoreHistory();
    keepFilterOuter();
  }, 25);
  window.setTimeout(() => window.clearInterval(id), 15000);
}

/** One page_view per destination. The first Ads view is the config hit, not this. */
function emitPageView(path: string, title: string | undefined, includeAds: boolean): void {
  const payload = pagePayload(path, title);
  if (GA4_ID) window.gtag?.('event', 'page_view', { ...payload, send_to: GA4_ID });
  if (includeAds && GOOGLE_ADS_ID) window.gtag?.('event', 'page_view', { ...payload, send_to: GOOGLE_ADS_ID });
  window.fbq?.('track', 'PageView');
  pushPage(path, payload.page_title);
  if (isDev) console.log('[analytics] pageview', path, payload.page_title);
}

/**
 * Load gtag.js once. Consent default is already queued by the document head
 * when that ran; a head-less boot sets it here before any config or event.
 * Callers that cannot wait for idle (a lead or a call click) invoke this
 * directly; commands issued after it stay on dataLayer until the script runs.
 */
function loadGoogleTag(): void {
  guardAnalytics(loadGoogleTagNow);
}

function loadGoogleTagNow(): void {
  if (!isBrowser || googleTagLoading || googleTagLoaded || !trackingOn()) return;
  if (!GA4_ID && !GOOGLE_ADS_ID) {
    googleTagLoaded = true;
    return;
  }
  googleTagLoading = true;
  installGoogleHistoryGuard();
  const hadStub = ensureGtagStub();
  const primaryId = GA4_ID || GOOGLE_ADS_ID;
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${primaryId}`;
  document.head.appendChild(script);
  if (!hadStub) {
    window.gtag?.('consent', 'default', { ...consentFor(readStoredConsent()), wait_for_update: 500 });
  }
  if (readStoredConsent() === 'granted') window.gtag?.('consent', 'update', consentFor('granted'));
  window.gtag?.('js', new Date());
  const views = queuedViews.splice(0);
  const current = views.length
    ? views[views.length - 1]
    : { path: `${window.location.pathname}${window.location.search}`, title: document.title };
  const currentPayload = pagePayload(current.path, current.title);
  // Ads sends one page_view for this config even with send_page_view:false.
  // Passing the title and location here is what puts them on that hit.
  if (GA4_ID) window.gtag?.('config', GA4_ID, { send_page_view: false, ...currentPayload });
  if (GOOGLE_ADS_ID) window.gtag?.('config', GOOGLE_ADS_ID, { send_page_view: false, ...currentPayload });
  googleTagLoaded = true;
  // Config already sent the Ads page_view for the current URL. GA4 does not,
  // so every queued route still needs its own GA4 event. page_location on
  // that event is kept even if the address bar has since moved. An explicit
  // Ads event here would use the live URL and double the current page.
  const pending = views.length ? views : [current];
  try {
    pending.forEach((view) => {
      emitPageView(view.path, view.title, false);
    });
  } finally {
    queuedEvents.splice(0).forEach(({ action, label }) => sendEngagement(action, label));
  }
}

/** Boot deferred trackers. Call once on app mount. Idempotent. */
export function initAnalytics(): void {
  guardAnalytics(bootAnalytics);
}

function bootAnalytics(): void {
  if (!isBrowser || initialized) return;
  initialized = true;
  if (!trackingOn()) return;

  if (!GA4_ID && !GOOGLE_ADS_ID) googleTagLoaded = true;
  else onInteractOrSoon(loadGoogleTag, 2500);

  scheduleDeferredTrackers();

  if (isDev) {
    // eslint-disable-next-line no-console
    console.log('[analytics] initialized', {
      ga4: GA4_ID || '(none)',
      meta: META_PIXEL_ID || '(none)',
      googleAds: GOOGLE_ADS_ID || '(none)',
      clarity: CLARITY_ID || '(none)',
    });
  }
}

/** One GA4 page_view and, after the first page, one Ads page_view. */
export function trackPageView(path: string, title?: string): void {
  guardAnalytics(() => trackPageViewNow(path, title));
}

function trackPageViewNow(path: string, title?: string): void {
  if (!isBrowser) return;
  const snapshot = title || document.title;
  if (!trackingOn()) {
    pushPage(path, snapshot);
    return;
  }
  if (!googleTagLoaded) {
    queuedViews.push({ path, title: snapshot });
    return;
  }
  emitPageView(path, snapshot, true);
}

/**
 * Form-submission lead event. Fires GA4 generate_lead, Meta Pixel Lead,
 * and Google Ads conversion (if conversion label configured).
 *
 * @param formName — used as the GA4 form_name parameter and Meta content_category
 * @param tier     — funnel position ("high-intent" or "top-of-funnel")
 * @param value    — optional monetary value of the lead, in CAD
 * @param eventId  — UUID shared with the CAPI server-side event for Meta dedup
 * @param identifiers — optional user-provided email/phone for Enhanced
 *   Conversions for Leads. Passed PLAIN; gtag.js normalizes + SHA-256-hashes
 *   them in-browser. Lets Google match this lead — and a later offline "job
 *   won" upload keyed on the same hashed identifier — back to the ad click.
 * @param qualification — form payload used to drop honeypot/spam 200s.
 *   Sophie chat and booking skip this gate by form name.
 */
export function trackLead(
  formName: string,
  tier: 'high-intent' | 'top-of-funnel' = 'high-intent',
  value?: number,
  eventId?: string,
  identifiers?: { email?: string | null; phone?: string | null },
  qualification?: { payload?: LeadFormFields; skipQualification?: boolean },
): void {
  guardAnalytics(() => trackLeadNow(formName, tier, value, eventId, identifiers, qualification));
}

function trackLeadNow(
  formName: string,
  tier: 'high-intent' | 'top-of-funnel',
  value?: number,
  eventId?: string,
  identifiers?: { email?: string | null; phone?: string | null },
  qualification?: { payload?: LeadFormFields; skipQualification?: boolean },
): void {
  if (!isBrowser) return;

  const mergedPayload = {
    ...getBehaviorFields(),
    ...(qualification?.payload ?? {}),
  };
  if (!shouldFireLeadConversion(formName, mergedPayload, qualification?.skipQualification)) {
    if (isDev) console.log('[analytics] trackLead skipped (unqualified)', { formName, eventId });
    return;
  }

  if (!trackingOn()) return;

  // Queue on the stub if the script has not arrived, and request it now so a
  // submit during the idle wait is not dropped.
  loadGoogleTag();

  if (GA4_ID) {
    window.gtag?.('event', 'generate_lead', {
      form_name: formName,
      tier,
      currency: 'CAD',
      value: value || 0,
    });
  }

  window.fbq?.(
    'track',
    'Lead',
    {
      content_name: formName,
      content_category: tier,
      currency: 'CAD',
      value: value || 0,
    },
    eventId ? { eventID: eventId } : undefined,
  );

  // Enhanced Conversions for Leads — set user-provided identifiers BEFORE the
  // conversion event so gtag attaches them to it. Plain values; gtag.js
  // normalizes + SHA-256-hashes them in-browser. Only set fields we have.
  if (GOOGLE_ADS_LEAD_LABEL && identifiers) {
    const ud: { email?: string; phone_number?: string } = {};
    if (identifiers.email && identifiers.email.trim()) ud.email = identifiers.email.trim();
    if (identifiers.phone && identifiers.phone.trim()) ud.phone_number = identifiers.phone.trim();
    if (ud.email || ud.phone_number) window.gtag?.('set', 'user_data', ud);
  }

  if (GOOGLE_ADS_LEAD_LABEL) {
    window.gtag?.('event', 'conversion', {
      send_to: GOOGLE_ADS_LEAD_LABEL,
      value: value || 0,
      currency: 'CAD',
    });
  }

  if (isDev) console.log('[analytics] trackLead', { formName, tier, value, eventId });
}

/**
 * Click-to-call conversion. Fires on configured public telephone-link clicks.
 * send_to is the existing Ads "Click to call" action — do not rename,
 * and do not fire the page-load Contact conversion from here.
 */
export function trackCall(label = 'phone_call'): void {
  guardAnalytics(() => trackCallNow(label));
}

function trackCallNow(label: string): void {
  if (!isBrowser) return;
  if (!trackingOn()) {
    pushClick(label);
    return;
  }
  loadGoogleTag();
  if (GA4_ID) {
    window.gtag?.('event', 'cta_click', { event_label: label });
  }
  if (GOOGLE_ADS_CALL_LABEL) {
    window.gtag?.('event', 'conversion', { send_to: GOOGLE_ADS_CALL_LABEL });
  }
  pushClick(label);
  if (isDev) console.log('[analytics] trackCall', label, GOOGLE_ADS_CALL_LABEL);
}

/**
 * A GA4-only count with no label: for site measurement that Meta has no use
 * for and that must stay off the visitor's click trail (trackEngagement sends
 * to Meta and records its label there).
 */
export function trackMeasure(action: string): void {
  guardAnalytics(() => {
    if (!isBrowser || !GA4_ID || !trackingOn()) return;
    if (googleTagLoaded) sendEngagement(action);
    else queuedEvents.push({ action });
  });
}

/** Generic engagement event for non-lead actions (PDF download, video play, etc). */
export function trackEngagement(action: string, label?: string): void {
  guardAnalytics(() => trackEngagementNow(action, label));
}

function trackEngagementNow(action: string, label?: string): void {
  if (!isBrowser) return;
  if (GA4_ID && trackingOn()) {
    if (googleTagLoaded) sendEngagement(action, label);
    else queuedEvents.push({ action, label });
  }
  window.fbq?.('trackCustom', action, label ? { label } : undefined);
  if (label) pushClick(label);
  if (isDev) console.log('[analytics] engagement', action, label);
}
