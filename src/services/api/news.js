import { translate } from '@/i18n/useTranslation.js';
import { plainTextFromHtml, stripHtml } from '@/lib/drupal.js';
import { getNode, getNodes, getTaxonomyTerms, JSONAPI_CACHE_UPDATED_EVENT } from './drupalApi.js';
import {
  resolveNodeDocumentOrFile,
  resolveContentImageUrl,
  resolveTaxonomyTerm,
} from './jsonApiHelpers.js';
import { isTickerEnabled } from './ticker.js';

const CONTENT_TYPE = 'news';
const CATEGORY_VOCABULARY = 'news_category';
const LIST_INCLUDE = [
  'field_image',
  'field_image.field_media_image',
  'field_news_category',
];

const DETAIL_INCLUDE = [...LIST_INCLUDE, 'field_pdf'];

const PAGE_SIZE = 50;
const PARALLEL_PAGE_COUNT = 3;
const LIST_MAX_ITEMS = 180;

const newsCache = new Map();
const newsInflight = new Map();

function newsCacheKey(language) {
  return language || 'all';
}

export function peekNewsCache(language) {
  return newsCache.get(newsCacheKey(language));
}

if (typeof window !== 'undefined') {
  window.addEventListener(JSONAPI_CACHE_UPDATED_EVENT, () => {
    newsCache.clear();
  });
}

const ARABIC_MONTHS = [
  'كانون الثاني',
  'شباط',
  'آذار',
  'نيسان',
  'أيار',
  'حزيران',
  'تموز',
  'آب',
  'أيلول',
  'تشرين الأول',
  'تشرين الثاني',
  'كانون الأول',
];

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

function formatNewsDate(isoDate, language = 'ar', { withWeekday = false } = {}) {
  if (!isoDate) return '';

  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;

  if (language === 'en') {
    const options = withWeekday
      ? { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }
      : { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' };

    return new Intl.DateTimeFormat('en-US', options).format(date);
  }

  const day = date.getUTCDate();
  const monthLabel = ARABIC_MONTHS[date.getUTCMonth()] ?? '';
  const year = date.getUTCFullYear();
  const formatted = `${day} ${monthLabel} ${year}`;

  if (!withWeekday) return formatted;

  const weekday = ARABIC_WEEKDAYS[date.getUTCDay()] ?? '';
  return `${weekday}، ${formatted}`;
}

function getExcerpt(html, maxLength = 180) {
  const text = plainTextFromHtml(html);
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trim()}...`;
}

function splitBodyParagraphs(html) {
  const text = stripHtml(html);
  return text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
}

export function mapNewsCategoryTerm(term) {
  return {
    id: term.id,
    tid: term.attributes?.drupal_internal__tid,
    name: term.attributes?.name || '',
  };
}

export function mapNewsNode(node, included = [], language = 'ar') {
  const bodyHtml = node.attributes?.field_body?.processed || node.attributes?.field_body?.value || '';
  const fieldDate = node.attributes?.field_date || node.attributes?.created || '';
  const category = resolveTaxonomyTerm(node, 'field_news_category', included);
  const pdf = resolveNodeDocumentOrFile(node, 'field_pdf', included);
  const date = new Date(fieldDate);
  const year = Number.isNaN(date.getTime()) ? null : date.getUTCFullYear();
  const defaultCategory = translate(language, 'news.defaultCategory');
  const categoryName = category?.name || '';

  return {
    id: node.id,
    nid: node.attributes?.drupal_internal__nid,
    title: node.attributes?.title || '',
    excerpt: getExcerpt(bodyHtml),
    body: splitBodyParagraphs(bodyHtml),
    bodyHtml,
    category: categoryName,
    categoryId: category?.id || '',
    categoryLabel: categoryName || defaultCategory,
    date: formatNewsDate(fieldDate, language),
    displayDate: formatNewsDate(fieldDate, language, { withWeekday: true }),
    dateTime: fieldDate,
    year,
    image: resolveContentImageUrl(node, 'field_image', included),
    link: `/media/news/${node.id}`,
    downloadUrl: pdf?.url || null,
    pdfFilename: pdf?.filename || '',
    showInTicker: isTickerEnabled(node.attributes?.field_ticker),
  };
}

async function fetchCategoryTerms(language) {
  const extractTerms = (response) => {
    const terms = Array.isArray(response?.data) ? response.data : response?.data ? [response.data] : [];
    return terms.map(mapNewsCategoryTerm).filter((term) => term.name);
  };

  if (language) {
    const localized = await getTaxonomyTerms(CATEGORY_VOCABULARY, {
      lang: language,
      filters: { 'filter[langcode]': language },
    });
    const localizedTerms = extractTerms(localized);
    if (localizedTerms.length) return localizedTerms;
  }

  const response = await getTaxonomyTerms(CATEGORY_VOCABULARY, { lang: language });
  return extractTerms(response);
}

function extractNewsItems(response, language) {
  const nodes = Array.isArray(response?.data) ? response.data : response?.data ? [response.data] : [];
  const included = response?.included || [];
  return nodes.map((node) => mapNewsNode(node, included, language)).filter((item) => item.title);
}

function mergeNewsPage(nodesById, includedByKey, response) {
  const nodes = Array.isArray(response?.data) ? response.data : response?.data ? [response.data] : [];

  for (const node of nodes) {
    if (node?.id) nodesById.set(node.id, node);
  }

  for (const item of response?.included || []) {
    if (item?.type && item?.id) includedByKey.set(`${item.type}:${item.id}`, item);
  }
}

async function fetchNewsPage(language, offset, limit = PAGE_SIZE, include = LIST_INCLUDE) {
  const filters = {};

  if (language) {
    filters['filter[langcode]'] = language;
  }

  if (offset) {
    filters['page[offset]'] = offset;
  }

  return getNodes(CONTENT_TYPE, {
    include,
    sort: '-field_date',
    limit,
    lang: language,
    filters,
  });
}

async function fetchNewsNodes(language, { limit = PAGE_SIZE } = {}) {
  if (language) {
    const localized = await fetchNewsPage(language, 0, limit);
    const localizedItems = extractNewsItems(localized, language);
    if (localizedItems.length) return localizedItems;
  }

  const response = await getNodes(CONTENT_TYPE, {
    include: LIST_INCLUDE,
    sort: '-field_date',
    limit,
    lang: language,
  });

  return extractNewsItems(response, language);
}

function buildNewsItemsSnapshot(nodesById, includedByKey, language) {
  return extractNewsItems(
    { data: [...nodesById.values()], included: [...includedByKey.values()] },
    language,
  );
}

async function loadAllNewsNodes(language, { onUpdate, maxItems = LIST_MAX_ITEMS } = {}) {
  const nodesById = new Map();
  const includedByKey = new Map();

  const firstPage = await fetchNewsPage(language, 0);
  mergeNewsPage(nodesById, includedByKey, firstPage);

  const firstItems = buildNewsItemsSnapshot(nodesById, includedByKey, language);
  onUpdate?.(firstItems);

  if (!firstPage?.links?.next?.href || nodesById.size >= maxItems) {
    return firstItems;
  }

  let offset = PAGE_SIZE;
  let reachedEnd = false;
  let waveIndex = 0;

  while (!reachedEnd && nodesById.size < maxItems) {
    if (waveIndex >= 20) {
      break;
    }

    waveIndex += 1;

    const offsets = Array.from({ length: PARALLEL_PAGE_COUNT }, (_, index) => offset + index * PAGE_SIZE);
    const pages = await Promise.all(offsets.map((pageOffset) => fetchNewsPage(language, pageOffset)));

    for (const page of pages) {
      mergeNewsPage(nodesById, includedByKey, page);
    }

    const lastPage = pages[pages.length - 1];
    if (!lastPage?.links?.next?.href) {
      reachedEnd = true;
    }

    offset += PARALLEL_PAGE_COUNT * PAGE_SIZE;
  }

  const finalItems = buildNewsItemsSnapshot(nodesById, includedByKey, language);
  onUpdate?.(finalItems);

  return finalItems;
}

async function fetchAllNews(language, { onUpdate } = {}) {
  const key = newsCacheKey(language);
  const cached = newsCache.get(key);

  if (cached) {
    onUpdate?.(cached);
    return cached;
  }

  const inflight = newsInflight.get(key);
  if (inflight) {
    const items = await inflight;
    onUpdate?.(items);
    return items;
  }

  const request = (async () => {
    try {
      let items = await loadAllNewsNodes(language, { onUpdate });

      if (!items.length && language) {
        const fallbackResponse = await getNodes(CONTENT_TYPE, {
          include: LIST_INCLUDE,
          sort: '-field_date',
          limit: PAGE_SIZE,
          lang: language,
        });
        items = extractNewsItems(fallbackResponse, language);
        onUpdate?.(items);
      }

      newsCache.set(key, items);
      return items;
    } finally {
      newsInflight.delete(key);
    }
  })();

  newsInflight.set(key, request);
  return request;
}

export async function fetchNewsCategories(language) {
  return fetchCategoryTerms(language);
}

export async function fetchNews(language, options) {
  if (options?.limit != null) {
    return fetchNewsNodes(language, options);
  }

  return fetchAllNews(language, options);
}

export async function fetchNewsById(id, language) {
  if (!id) return null;

  try {
    const response = await getNode(CONTENT_TYPE, id, {
      lang: language,
      include: DETAIL_INCLUDE,
    });

    if (response?.data) {
      return mapNewsNode(response.data, response.included || [], language);
    }
  } catch {
    // fall through to cache lookup
  }

  const cached = peekNewsCache(language);
  return cached?.find((item) => item.id === id || String(item.nid) === String(id)) ?? null;
}
