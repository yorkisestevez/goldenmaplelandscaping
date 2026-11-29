import { type ReactNode, useEffect } from 'react';
import { ConsentBanner } from './components/ConsentBanner';
import { HelmetProvider } from 'react-helmet-async';
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from 'react-router';
// Global styles: Tailwind v4 + the @theme brand tokens live here. In RR7 framework
// mode this side-effect import is what makes Vite emit the stylesheet and <Links/>
// link it — without it the whole site renders unstyled. (Regression from the
// main.tsx -> root.tsx migration; main.tsx used to carry this import.)
import './index.css';
import SiteChrome from './components/Layout';
import { initAnalytics, trackPageView } from './utils/analytics';
import { onInteractOrIdle } from './utils/defer';
import { refreshIntent } from './components/home/intentStore';
import { initAttributionCapture } from './utils/utmCapture';
import { initBehaviorCapture } from './utils/behavior';
import { siteGraph } from './utils/schema';

// Canonical entity graph for all routes: #website, the ONE typed #business node
// and (when publishable) the #yorkis-estevez Person. Pages reference these ids
// instead of re-declaring the business — see src/utils/schema.ts.
const businessGraph = siteGraph();

const gscToken = import.meta.env.VITE_SEARCH_CONSOLE_TOKEN as string | undefined;

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="theme-color" content="#F2EEE5" />
        <meta name="msvalidate.01" content="F7FE7E3677ED01FC13ECAF1154E928B8" />
        {gscToken ? <meta name="google-site-verification" content={gscToken} /> : null}
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/favicon-180.png" />
        <link rel="manifest" href="/site.webmanifest" />
        {/* The webfont CSS is not in this head. A media=print stylesheet is
            still fetched at low priority, and Lighthouse then treats that
            Google response as part of the LCP graph. The hero copy uses the
            sized local fallback until App injects this after input or idle.
            display=swap applies the face when it arrives. No-JS gets the
            noscript link. */}
        <noscript>
          <link
            rel="stylesheet"
            href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..600&family=DM+Sans:wght@300..600&display=swap"
          />
        </noscript>
        <Meta />
        <Links />
        {/* Consent Mode before any Google tag: analytics on unless declined, ad
            storage only after Accept (utils/analytics.ts). gtag.js for G-1BRTV91W3Z and
            AW-10839158941 is not in this head: it loads on the first input or
            browser idle, within about 2.5s. The ids stay in this HTML for tag scanners. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.dataLayer=window.dataLayer||[];window.gtag=function gtag(){dataLayer.push(arguments);};var gmConsent=null;try{gmConsent=localStorage.getItem('gm-consent');}catch(e){}gtag('consent','default',{ad_storage:'denied',analytics_storage:gmConsent==='denied'?'denied':'granted',ad_user_data:'denied',ad_personalization:'denied',wait_for_update:500});if(gmConsent==='granted'){gtag('consent','update',{ad_storage:'granted',analytics_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});}window.__gmGoogleTags={ga4:'G-1BRTV91W3Z',ads:'AW-10839158941'};",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(businessGraph) }}
        />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const location = useLocation();

  // Client-only analytics + attribution init (was in App.tsx).
  useEffect(() => {
    try {
      initAttributionCapture();
      initBehaviorCapture();
      initAnalytics();
    } catch {
      /* A tracker must not take the page down. */
    }
    return onInteractOrIdle(() => {
      if (document.getElementById('gm-fonts')) return;
      const link = document.createElement('link');
      link.id = 'gm-fonts';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..600&family=DM+Sans:wght@300..600&display=swap';
      document.head.appendChild(link);
    }, 8000);
  }, []);

  // GA4 + Meta Pixel page_view + scroll-to-top on route change.
  useEffect(() => {
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
    try {
      trackPageView(location.pathname + location.search);
    } catch {
      /* A tracker must not take the page down. */
    }
    // After the page view is on the session trail, so the homepage knows the visitor's interest next time it opens.
    refreshIntent();
  }, [location.pathname, location.search]);

  // The deck designer stays chrome-less. The cost estimator uses the site
  // header so a visitor can reach services, reviews, and contact without
  // leaving the estimate. Its own sticky bars still sit above the page footer.
  // A regex, not a quoted path: the trailing-slash rewrite would turn
  // startsWith('/deck-designer') into startsWith('/deck-designer/'), which
  // misses the prerender path and hydrates a different tree. The cookie
  // banner stays off this page: it is role=dialog, and the designer ignores
  // keyboard shortcuts while a dialog is open.
  const bareApp = /^\/deck-designer(?:\/|$)/.test(location.pathname);

  return (
    <HelmetProvider>
      {bareApp ? (
        <main>
          <Outlet />
        </main>
      ) : (
        <>
          <ConsentBanner />
          <SiteChrome>
            <Outlet />
          </SiteChrome>
        </>
      )}
    </HelmetProvider>
  );
}
