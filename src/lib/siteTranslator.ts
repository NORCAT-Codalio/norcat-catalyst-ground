import { supabase } from '@/integrations/supabase/client';

const CACHE_KEY = 'norcat-fr-cache-v1';
const LANG_KEY = 'norcat-lang';
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'SVG']);

export type Lang = 'en' | 'fr';
export const getLang = (): Lang => (localStorage.getItem(LANG_KEY) === 'fr' ? 'fr' : 'en');
export const saveLang = (l: Lang) => localStorage.setItem(LANG_KEY, l);

let cache: Record<string, string> = {};
try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}'); } catch { cache = {}; }
const persist = () => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* full */ } };

const translatedValue = new WeakMap<Node, string>();
const pending = new Set<string>();
let inFlight = false;

function shouldTranslate(text: string) {
  const t = text.trim();
  return t.length > 1 && /[A-Za-z]/.test(t) && !/^(https?:\/\/|www\.)\S+$/.test(t) && !/^\S+@\S+$/.test(t);
}

function skipped(el: Element | null) {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP.has(e.tagName.toUpperCase()) || e.classList.contains('notranslate') || e.getAttribute('translate') === 'no') return true;
  }
  return false;
}

function apply(node: Text) {
  const raw = node.nodeValue ?? '';
  if (translatedValue.get(node) === raw) return; // already our French
  const key = raw.trim();
  if (!shouldTranslate(key)) return;
  const fr = cache[key];
  if (fr) {
    const out = raw.replace(key, fr);
    translatedValue.set(node, out);
    node.nodeValue = out;
  } else pending.add(key);
}

function applyAttr(el: Element, attr: string) {
  const v = el.getAttribute(attr);
  if (!v || el.getAttribute(`data-fr-${attr}`) === v) return;
  const key = v.trim();
  if (!shouldTranslate(key)) return;
  if (cache[key]) { el.setAttribute(attr, cache[key]); el.setAttribute(`data-fr-${attr}`, cache[key]); }
  else pending.add(key);
}

function scan(root: Node) {
  const el = root.nodeType === 1 ? (root as Element) : root.parentElement;
  if (skipped(el)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
    if (n.nodeType === 3) { if (!skipped(n.parentElement)) apply(n as Text); }
    else {
      const e = n as Element;
      if (e.hasAttribute('placeholder') && !skipped(e)) applyAttr(e, 'placeholder');
    }
  }
}

async function flush() {
  if (inFlight || pending.size === 0) return;
  inFlight = true;
  const batch = [...pending].slice(0, 80);
  batch.forEach((b) => pending.delete(b));
  try {
    const { data, error } = await supabase.functions.invoke('translate', { body: { texts: batch } });
    if (!error && Array.isArray(data?.translations)) {
      batch.forEach((src, i) => { cache[src] = data.translations[i] ?? src; });
      persist();
    }
  } catch { /* keep English on failure */ }
  inFlight = false;
  scan(document.body);
  if (pending.size) flush();
}

let observer: MutationObserver | null = null;
let timer: number | undefined;

export function startTranslating() {
  document.documentElement.lang = 'fr-CA';
  const run = () => { scan(document.body); flush(); };
  run();
  observer = new MutationObserver(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(run, 120);
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder'] });
}
