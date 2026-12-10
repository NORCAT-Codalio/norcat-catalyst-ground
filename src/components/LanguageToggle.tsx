import { useEffect, useState } from 'react';
import { getLang, saveLang, startTranslating, type Lang } from '@/lib/siteTranslator';

let started = false;

/** EN / FR (Canadian French) toggle; French is machine-translated and cached. */
export function LanguageToggle() {
  const [lang, setLang] = useState<Lang>('en');

  useEffect(() => {
    const current = getLang();
    setLang(current);
    if (current === 'fr' && !started) { started = true; startTranslating(); }
  }, []);

  const choose = (next: Lang) => {
    if (next === lang) return;
    saveLang(next);
    if (next === 'fr') { setLang('fr'); if (!started) { started = true; startTranslating(); } }
    else window.location.reload();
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
    </div>
  );
}
