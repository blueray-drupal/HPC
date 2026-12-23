import { stripHtml } from '@/lib/drupal.js';
import { getNode, getNodes } from './drupalApi.js';
import { localizedStaticFallback } from './languageContent.js';
import { resolveContentImageUrl, resolveNodeFileField } from './jsonApiHelpers.js';

const TICKER_CONTENT_TYPE = 'ticker';
const FETCH_LIMIT = 50;

const TICKER_CONTENT_INCLUDE = [
  'field_image',
  'field_image.field_media_image',
  'field_pdf',
];

const NEWS_INCLUDE = ['field_image', 'field_image.field_media_image'];
const TENDERS_INCLUDE = [
  'field_tenders_category',
  'field_tenders_category.field_icon',
  'field_tenders_category.field_icon.field_media_image',
];

export function isTickerEnabled(value) {
  return value === true || value === 1 || value === '1';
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

function formatTickerDate(isoDate, language = 'ar') {
  if (!isoDate) return '';

  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return String(isoDate);

  if (language === 'en') {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  }

  const day = date.getUTCDate();
  const monthLabel = ARABIC_MONTHS[date.getUTCMonth()] ?? '';
  const year = date.getUTCFullYear();

  return `${day} ${monthLabel} ${year}`;
}

export function mapTickerNode(node, included = [], language = 'ar') {
  const attributes = node.attributes || {};
  const bodyHtml = attributes.field_body?.processed || attributes.field_body?.value || '';
  const title = (attributes.title || stripHtml(bodyHtml) || '').trim();
  const pdf = resolveNodeFileField(node, 'field_pdf', included);
  const image = resolveContentImageUrl(node, 'field_image', included);
  const created = attributes.created || attributes.changed || '';

  if (!title) return null;

  return {
    id: node.id,
    title,
    bodyHtml,
    excerpt: stripHtml(bodyHtml),
    image,
    downloadUrl: pdf?.url || null,
    filename: pdf?.filename || '',
    publishDate: formatTickerDate(created, language),
    created,
  };
}

export async function fetchTickerById(language, id, fallbackItem = null) {
  const fallback = localizedStaticFallback(language, fallbackItem);
  if (!id) return fallback;

  try {
    const response = await getNode(TICKER_CONTENT_TYPE, id, {
      lang: language,
      include: TICKER_CONTENT_INCLUDE,
    });
    const node = response?.data;
    if (!node) return fallback;

    const item = mapTickerNode(node, response?.included || [], language);
    return item || fallback;
  } catch {
    return fallback;
  }
}

async function safeGetNodes(contentType, options) {
  try {
    return await getNodes(contentType, options);
  } catch {
    return { data: [], included: [] };
  }
}

function collectNodes(response) {
  if (!response?.data) return [];
  return Array.isArray(response.data) ? response.data : [response.data];
}

function mergeIncluded(...responses) {
  const includedByKey = new Map();

  for (const response of responses) {
    for (const item of response?.included || []) {
      if (!item?.type || !item?.id) continue;
      includedByKey.set(`${item.type}:${item.id}`, item);
    }
  }

  return [...includedByKey.values()];
}

function mapTickerContentTypeItem(node, included) {
  const attributes = node.attributes || {};
  const bodyHtml = attributes.field_body?.processed || attributes.field_body?.value || '';
  const title = (attributes.title || stripHtml(bodyHtml) || '').trim();
  const pdf = resolveNodeFileField(node, 'field_pdf', included);
  const image = resolveContentImageUrl(node, 'field_image', included);
  const sortDate = attributes.created || attributes.changed || '';

  return {
    id: `ticker-${node.id}`,
    title,
    link: pdf?.url || `/ticker/${node.id}`,
    external: Boolean(pdf?.url),
    image,
    created: sortDate,
  };
}

function mapContentTickerItem(node, included, { linkPrefix, imageField = 'field_image' }) {
  const attributes = node.attributes || {};
  const title = (attributes.title || '').trim();
  const image = resolveContentImageUrl(node, imageField, included);
  const sortDate = attributes.field_date || attributes.created || attributes.changed || '';

  return {
    id: `${linkPrefix}-${node.id}`,
    title,
    link: `${linkPrefix}/${node.id}`,
    external: false,
    image,
    created: sortDate,
  };
}

function filterTickerNodes(nodes) {
  return nodes.filter((node) => isTickerEnabled(node.attributes?.field_ticker));
}

async function fetchTickerFlaggedNodes(contentType, options) {
  const flaggedFilters = {
    ...(options.filters || {}),
    'filter[field_ticker][value]': 1,
  };

  const flaggedResponse = await safeGetNodes(contentType, {
    ...options,
    filters: flaggedFilters,
  });
  const flaggedNodes = filterTickerNodes(collectNodes(flaggedResponse));

  if (flaggedNodes.length) {
    return { nodes: flaggedNodes, included: flaggedResponse?.included || [] };
  }

  const fallbackResponse = await safeGetNodes(contentType, options);
  return {
    nodes: filterTickerNodes(collectNodes(fallbackResponse)),
    included: fallbackResponse?.included || [],
  };
}

export async function fetchHomeTickerItems(language) {
  const filters = {};
  if (language) {
    filters['filter[langcode]'] = language;
  }

  const baseOptions = {
    limit: FETCH_LIMIT,
    lang: language,
    filters,
  };

  const [tickerResponse, newsResult, tendersResult] = await Promise.all([
    safeGetNodes('ticker', {
      ...baseOptions,
      include: TICKER_CONTENT_INCLUDE,
      sort: '-created',
    }),
    fetchTickerFlaggedNodes('news', {
      ...baseOptions,
      include: NEWS_INCLUDE,
      sort: '-field_date,-created',
    }),
    fetchTickerFlaggedNodes('tenders', {
      ...baseOptions,
      include: TENDERS_INCLUDE,
      sort: '-field_date,-created',
    }),
  ]);

  const included = mergeIncluded(
    tickerResponse,
    { included: newsResult.included },
    { included: tendersResult.included },
  );

  const items = [
    ...collectNodes(tickerResponse).map((node) => mapTickerContentTypeItem(node, included)),
    ...newsResult.nodes.map((node) =>
      mapContentTickerItem(node, included, { linkPrefix: '/media/news' }),
    ),
    ...tendersResult.nodes.map((node) =>
      mapContentTickerItem(node, included, { linkPrefix: '/tenders' }),
    ),
  ]
    .filter((item) => item.title)
    .sort((left, right) => {
      const leftTime = new Date(left.created || 0).getTime();
      const rightTime = new Date(right.created || 0).getTime();
      return rightTime - leftTime;
    });

  return items;
}