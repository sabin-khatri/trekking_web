import { useEffect, useRef } from 'react';

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
let scriptPromise;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(window.turnstile);
      script.onerror = () => reject(new Error('Security check could not load.'));
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export default function TurnstileWidget({ onVerify, resetKey = 0 }) {
  const container = useRef(null);
  useEffect(() => {
    if (!SITE_KEY || !container.current) return undefined;
    let widgetId;
    let active = true;
    loadTurnstile().then((turnstile) => {
      if (!active || !container.current) return;
      widgetId = turnstile.render(container.current, {
        sitekey: SITE_KEY,
        callback: (token) => onVerify(token),
        'expired-callback': () => onVerify(''),
        'error-callback': () => onVerify(''),
        'refresh-expired': 'auto',
        theme: 'light',
      });
    }).catch(() => onVerify(''));
    return () => {
      active = false;
      onVerify('');
      if (widgetId !== undefined) window.turnstile?.remove(widgetId);
    };
  }, [onVerify, resetKey]);

  if (!SITE_KEY) return null;
  return <div ref={container} className="min-h-[65px]" role="group" aria-label="Security verification" />;
}
