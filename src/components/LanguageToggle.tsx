import { useEffect, useState } from 'react';

type Lang = 'en' | 'fr';

declare global {
  interface Window {
    google?: any;
    googleTranslateElementInit?: () => void;
  }
}

function readLang(): Lang {
  return /googtrans=\/en\/fr/.test(document.cookie) ? 'fr' : 'en';
}

function setCookie(value: string | null) {
  const host = window.location.hostname;
  const expires = value ? '' : '; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  const v = value ?? '';
  document.cookie = `googtrans=${v}; path=/${expires}`;
  document.cookie = `googtrans=${v}; path=/; domain=${host}${expires}`;
  const root = host.split('.').slice(-2).join('.');
  document.cookie = `googtrans=${v}; path=/; domain=.${root}${expires}`;
}

let scriptLoaded = false;
function loadTranslate() {
  if (scriptLoaded) return;
  scriptLoaded = true;
  window.googleTranslateElementInit = () => {
    new window.google.translate.TranslateElement(
      { pageLanguage: 'en', includedLanguages: 'en,fr', autoDisplay: false },
      'google_translate_element'
    );
  };
  const s = document.createElement('script');
  s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
  s.async = true;
  document.body.appendChild(s);
}

/** EN / FR (Canadian French) toggle backed by Google Translate. */
export function LanguageToggle() {
  const [lang, setLang] = useState<Lang>('en');

  useEffect(() => {
    const current = readLang();
    setLang(current);
    document.documentElement.lang = current === 'fr' ? 'fr-CA' : 'en-CA';
    if (current === 'fr') loadTranslate();
  }, []);

  const choose = (next: Lang) => {
    if (next === lang) return;
    setCookie(next === 'fr' ? '/en/fr' : null);
    window.location.reload();
  };

  const btn = (code: Lang, label: string, full: string) => (
    <button
      type="button"
      onClick={() => choose(code)}
      aria-pressed={lang === code}
      aria-label={full}
      className={
        'px-2 py-0.5 rounded-full font-semibold transition-colors ' +
        (lang === code ? 'bg-white text-[#003da5]' : 'text-white/80 hover:text-white')
      }
    >
      {label}
    </button>
  );

  return (
    <div className="notranslate flex items-center gap-0.5 rounded-full border border-white/25 p-0.5" translate="no" role="group" aria-label="Language">
      {btn('en', 'EN', 'English')}
      {btn('fr', 'FR', 'Français (Canada)')}
      <div id="google_translate_element" className="hidden" />
    </div>
  );
}
