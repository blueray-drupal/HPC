import { getDrupalBaseUrl, normalizeSiteLanguage, stripDrupalBasePath, useDrupalApiProxy } from './env.js';

export function normalizeDrupalUrl(url) {
  if (!url) return null;
  return String(url).replace('http://modest-turquoise-bear.168-235-125-96.cpanel.site', '');
}

function toProxiedDrupalPath(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return useDrupalApiProxy() ? `/api${normalizedPath}` : normalizedPath;
}

export function resolveDrupalFileUrl(relativeOrAbsoluteUrl) {
  if (!relativeOrAbsoluteUrl) return null;

  const url = normalizeDrupalUrl(relativeOrAbsoluteUrl);

  if (/^https?:\/\//i.test(url)) {
    const base = getDrupalBaseUrl();
    if (useDrupalApiProxy() && base && url.startsWith(base)) {
      return toProxiedDrupalPath(url.slice(base.length));
    }
    return url;
  }

  if (useDrupalApiProxy()) {
    if (url.startsWith('/api/')) {
      return url;
    }
    return toProxiedDrupalPath(stripDrupalBasePath(url));
  }

  const base = getDrupalBaseUrl();
  if (!base) return url;

  return `${base}${stripDrupalBasePath(url.startsWith('/') ? url : `/${url}`)}`;
}

export function buildJsonApiPath(path, lang) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const language = normalizeSiteLanguage(lang);
  return `/${language}${normalizedPath}`;
}

export function stripHtml(value = '') {
  return String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CARD_SYMBOL_PATTERN =
  /[\u2022\u2023\u25E6\u2043\u00B7\u25AA\u25AB\u25CF\u25CB\u25A0\u25A1\u2219\u2027•◦▪▫●○■□*·‧]/g;

/** Plain text for grid/card excerpts: no HTML, entities, or list bullet symbols. */
export function plainTextFromHtml(html = '') {
  let text = stripHtml(html);

  if (typeof document !== 'undefined') {
    const el = document.createElement('textarea');
    el.innerHTML = text;
    text = el.value;
  } else {
    text = text
      .replace(/&nbsp;/gi, ' ')
      .replace(/&#160;/g, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>');
  }

  return text
    .replace(/\u00a0/g, ' ')
    .replace(CARD_SYMBOL_PATTERN, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
