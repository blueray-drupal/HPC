import { buildJsonApiPath, normalizeDrupalUrl } from '@/lib/drupal.js';
import { getDrupalBaseUrl, getDrupalDefaultLanguage, stripDrupalBasePath, useDrupalApiProxy } from '@/lib/env.js';
import { filterNodesByLanguage, nodeMatchesLanguage } from './languageContent.js';
import { drupalApi } from './axios.config.js';
import {
  deletePersistedJsonApiCacheByPrefix,
  readPersistedJsonApiCache,
  writePersistedJsonApiCache,
} from './jsonApiPersistentCache.js';

const JSONAPI_REVALIDATE_AFTER_MS = 30 * 1000;
export const JSONAPI_CACHE_UPDATED_EVENT = 'hpc:jsonapi-updated';

const jsonApiCache = new Map();
const jsonApiInflight = new Map();
const jsonApiRevalidateInflight = new Map();
const jsonApiHydration = new Map();

function serializeCacheParams(params = {}) {
  return Object.keys(params)
    .sort()
    .map((key) => `${key}=${JSON.stringify(params[key])}`)
    .join('&');
}

function splitPathAndParams(path, params = {}) {
  const queryIndex = String(path).indexOf('?');
  if (queryIndex === -1) {
    return { pathname: path, params: { ...params } };
  }

  const pathname = path.slice(0, queryIndex);
  const searchParams = new URLSearchParams(path.slice(queryIndex + 1));
  return {
    pathname,
    params: { ...Object.fromEntries(searchParams.entries()), ...params },
  };
}

function buildJsonApiCacheKey(path, params) {
  const { pathname, params: mergedParams } = splitPathAndParams(path, params);
  return `${pathname}?${serializeCacheParams(mergedParams)}`;
}

function asResourceList(data) {
  if (Array.isArray(data)) return data;
  return data ? [data] : [];
}

function resourceFingerprintPart(resource) {
  if (!resource?.type || !resource?.id) return '';
  const changed = resource.attributes?.changed || '';
  return `${resource.type}:${resource.id}:${changed}`;
}

export function buildJsonApiContentFingerprint(payload) {
  const nodes = asResourceList(payload?.data).map(resourceFingerprintPart).filter(Boolean).sort();
  const included = asResourceList(payload?.included).map(resourceFingerprintPart).filter(Boolean).sort();
  return `${nodes.join('|')}#${included.join('|')}`;
}

function parseJsonApiTarget(pathname) {
  const nodeMatch = pathname.match(/\/jsonapi\/node\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (nodeMatch) {
    return { kind: 'node', bundle: decodeURIComponent(nodeMatch[1]) };
  }

  const taxonomyMatch = pathname.match(/\/jsonapi\/taxonomy_term\/([^/]+)(?:\/([^/]+))?\/?$/);
  if (taxonomyMatch) {
    return { kind: 'taxonomy_term', bundle: decodeURIComponent(taxonomyMatch[1]) };
  }

  return null;
}

function buildFreshnessParams(pathname, params = {}) {
  const target = parseJsonApiTarget(pathname);
  if (!target) return null;

  const freshnessParams = { ...params };
  if (target.kind === 'node') {
    freshnessParams[`fields[node--${target.bundle}]`] = 'drupal_internal__nid,changed,revision_timestamp,langcode,status';
  } else {
    freshnessParams[`fields[taxonomy_term--${target.bundle}]`] =
      'drupal_internal__tid,changed,revision_timestamp,langcode,status,name';
  }

  if (freshnessParams.include) {
    freshnessParams['fields[media--image]'] = 'changed';
    freshnessParams['fields[media--document]'] = 'changed';
    freshnessParams['fields[media--video]'] = 'changed';
    freshnessParams['fields[file--file]'] = 'changed';
  }

  return freshnessParams;
}

function emitJsonApiCacheUpdated(key) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(JSONAPI_CACHE_UPDATED_EVENT, { detail: { key } }));
}

function persistCacheEntry(key, entry) {
  jsonApiCache.set(key, entry);
  writePersistedJsonApiCache(key, {
    at: entry.at,
    checkedAt: entry.checkedAt,
    data: entry.data,
    path: entry.path,
    params: entry.params,
  });
}

async function hydrateCacheEntry(key) {
  if (jsonApiCache.has(key)) {
    return jsonApiCache.get(key);
  }

  if (jsonApiHydration.has(key)) {
    return jsonApiHydration.get(key);
  }

  const hydration = readPersistedJsonApiCache(key)
    .then((persisted) => {
      if (persisted?.data) {
        jsonApiCache.set(key, persisted);
        return persisted;
      }
      return null;
    })
    .finally(() => {
      jsonApiHydration.delete(key);
    });

  jsonApiHydration.set(key, hydration);
  return hydration;
}

async function fetchAndStoreJsonApi(key, path, config, params) {
  const { pathname } = splitPathAndParams(path, params);
  const response = await drupalApi.get(pathname, { ...config, params });
  const entry = {
    at: Date.now(),
    checkedAt: Date.now(),
    data: response.data,
    path: pathname,
    params,
  };
  persistCacheEntry(key, entry);
  return entry;
}

async function invalidateRelatedCache(path, currentKey) {
  const { pathname } = splitPathAndParams(path);
  const keysToDelete = [...jsonApiCache.keys()].filter(
    (key) => key !== currentKey && key.startsWith(`${pathname}?`),
  );

  keysToDelete.forEach((key) => jsonApiCache.delete(key));
  await deletePersistedJsonApiCacheByPrefix(`${pathname}?`);
}

async function revalidateJsonApiCache(key, path, config, params, cachedEntry) {
  if (jsonApiRevalidateInflight.has(key)) {
    return jsonApiRevalidateInflight.get(key);
  }

  const revalidation = (async () => {
    const { pathname } = splitPathAndParams(path, params);
    const freshnessParams = buildFreshnessParams(pathname, params);
    let nextData = null;
    let nextFingerprint = null;

    try {
      if (freshnessParams) {
        const freshnessResponse = await drupalApi.get(pathname, { params: freshnessParams });
        nextFingerprint = buildJsonApiContentFingerprint(freshnessResponse.data);
      }
    } catch {
      nextFingerprint = null;
    }

    const cachedFingerprint = buildJsonApiContentFingerprint(cachedEntry.data);

    if (nextFingerprint && nextFingerprint === cachedFingerprint) {
      persistCacheEntry(key, { ...cachedEntry, checkedAt: Date.now(), path: pathname, params });
      return cachedEntry.data;
    }

    const freshEntry = await fetchAndStoreJsonApi(key, path, config, params);
    nextData = freshEntry.data;
    const freshFingerprint = buildJsonApiContentFingerprint(nextData);

    if (freshFingerprint !== cachedFingerprint) {
      await invalidateRelatedCache(path, key);
      persistCacheEntry(key, freshEntry);
      emitJsonApiCacheUpdated(key);
    }

    return nextData;
  })().finally(() => {
    jsonApiRevalidateInflight.delete(key);
  });

  jsonApiRevalidateInflight.set(key, revalidation);
  return revalidation;
}

function scheduleJsonApiRevalidation(key, path, config, params, cachedEntry) {
  if (Date.now() - (cachedEntry.checkedAt || 0) < JSONAPI_REVALIDATE_AFTER_MS) {
    return;
  }

  revalidateJsonApiCache(key, path, config, params, cachedEntry).catch(() => {});
}

async function cachedDrupalGet(path, config = {}) {
  const { params } = splitPathAndParams(path, config.params);
  const key = buildJsonApiCacheKey(path, config.params);
  const requestConfig = { ...config, params };

  const memoryCached = jsonApiCache.get(key);
  if (memoryCached?.data) {
    scheduleJsonApiRevalidation(key, path, requestConfig, params, memoryCached);
    return memoryCached.data;
  }

  if (jsonApiInflight.has(key)) {
    return jsonApiInflight.get(key);
  }

  const request = (async () => {
    const persisted = await hydrateCacheEntry(key);
    if (persisted?.data) {
      scheduleJsonApiRevalidation(key, path, requestConfig, params, persisted);
      return persisted.data;
    }

    const entry = await fetchAndStoreJsonApi(key, path, requestConfig, params);
    return entry.data;
  })().finally(() => {
    jsonApiInflight.delete(key);
  });

  jsonApiInflight.set(key, request);
  return request;
}

if (typeof window !== 'undefined') {
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;

    jsonApiCache.forEach((entry, key) => {
      if (!entry?.path) return;
      scheduleJsonApiRevalidation(key, entry.path, { params: entry.params }, entry.params || {}, entry);
    });
  });
}

/** Next-page href → path for axios (baseURL /api); pathname + search only, no duplicated /api. */
function resolveJsonApiPageUrl(href) {
  if (!href) return null;

  try {
    const raw = normalizeDrupalUrl(String(href).trim());
    const base = getDrupalBaseUrl()?.replace(/\/$/, '') || 'http://drupal.local';
    const parsed = /^https?:\/\//i.test(raw) ? new URL(raw) : new URL(raw, base);

    let pathname = parsed.pathname || '';
    const search = parsed.search || '';

    if (!pathname.startsWith('/')) {
      pathname = `/${pathname}`;
    }

    if (useDrupalApiProxy() && pathname.startsWith('/api/')) {
      pathname = pathname.slice(4);
    }

    return `${stripDrupalBasePath(pathname)}${search}`;
  } catch {
    return null;
  }
}

function usesLanguageJsonApiPrefix() {
  return import.meta.env.VITE_DRUPAL_JSONAPI_LANG_PREFIX === 'true';
}

export function buildJsonApiResourcePath(contentType, uuid, lang) {
  const language = lang || getDrupalDefaultLanguage();
  const resourcePath = uuid
    ? `/jsonapi/node/${contentType}/${uuid}`
    : `/jsonapi/node/${contentType}`;

  return usesLanguageJsonApiPrefix()
    ? buildJsonApiPath(resourcePath, language)
    : resourcePath;
}

function buildJsonApiParams({ limit, filters = {}, include = [], sort } = {}) {
  const params = {
    'filter[status]': 1,
  };

  if (limit != null) params['page[limit]'] = limit;
  if (include.length) params.include = include.join(',');
  if (sort) params.sort = sort;

  Object.assign(params, filters);
  return params;
}

export async function getNodes(contentType, options = {}) {
  const path = buildJsonApiResourcePath(contentType, null, options.lang);
  const filters = { ...(options.filters || {}) };

  if (options.lang && !options.skipLangcodeFilter && filters['filter[langcode]'] == null) {
    filters['filter[langcode]'] = options.lang;
  }

  const data = await cachedDrupalGet(path, {
    params: buildJsonApiParams({ ...options, filters }),
  });

  if (options.lang && data?.data) {
    const nodes = Array.isArray(data.data) ? data.data : [data.data];
    const filtered = filterNodesByLanguage(nodes, options.lang);
    return { ...data, data: filtered };
  }

  return data;
}

/**
 * Fetches every JSON:API results page via links.next (published nodes only via getNodes filters).
 */
export async function getAllNodes(contentType, options = {}) {
  const pageLimit = options.limit ?? 50;
  let nextHref = null;
  let pageIndex = 0;
  const nodesById = new Map();
  const includedByKey = new Map();
  const seenNextHrefs = new Set();
  const maxPages = 500;

  const mergeIncluded = (items = []) => {
    for (const item of items) {
      if (!item?.type || !item?.id) continue;
      includedByKey.set(`${item.type}:${item.id}`, item);
    }
  };

  const mergeNodes = (batch = []) => {
    for (const node of batch) {
      if (!node?.id) continue;
      nodesById.set(node.id, node);
    }
  };

  while (pageIndex === 0 || nextHref) {
    if (pageIndex >= maxPages) {
      throw new Error('JSON:API pagination exceeded safe page limit');
    }

    if (nextHref) {
      if (seenNextHrefs.has(nextHref)) {
        break;
      }
      seenNextHrefs.add(nextHref);
    }

    let response;
    try {
      if (pageIndex === 0) {
        response = await getNodes(contentType, { ...options, limit: pageLimit });
      } else {
        let requestUrl = resolveJsonApiPageUrl(nextHref);
        if (!requestUrl) {
          throw new Error('JSON:API next page URL could not be resolved');
        }

        const includeList = options.include?.filter(Boolean);
        if (includeList?.length && !requestUrl.includes('include=')) {
          const separator = requestUrl.includes('?') ? '&' : '?';
          requestUrl = `${requestUrl}${separator}include=${encodeURIComponent(includeList.join(','))}`;
        }

        response = await cachedDrupalGet(requestUrl);
      }
    } catch (error) {
      throw new Error(
        pageIndex === 0 ? 'JSON:API initial page request failed' : 'JSON:API pagination request failed',
        { cause: error },
      );
    }

    const batch = Array.isArray(response?.data)
      ? response.data
      : response?.data
        ? [response.data]
        : [];

    mergeNodes(batch);
    mergeIncluded(response?.included || []);

    const following = response?.links?.next?.href || null;
    if (!following || following === nextHref) {
      break;
    }

    nextHref = following;
    pageIndex += 1;

    if (!batch.length) {
      break;
    }
  }

  const nodes = filterNodesByLanguage([...nodesById.values()], options.lang);

  return {
    data: nodes,
    included: [...includedByKey.values()],
  };
}

export async function getNode(contentType, uuid, options = {}) {
  const path = buildJsonApiResourcePath(contentType, uuid, options.lang);
  const params = {};

  if (options.include?.length) {
    params.include = options.include.join(',');
  }

  const data = await cachedDrupalGet(path, { params });

  if (options.lang && data?.data && !nodeMatchesLanguage(data.data, options.lang)) {
    return { ...data, data: null };
  }

  return data;
}

function buildTaxonomyPath(vocabulary, lang) {
  const resourcePath = `/jsonapi/taxonomy_term/${vocabulary}`;
  const language = lang || getDrupalDefaultLanguage();

  return usesLanguageJsonApiPrefix()
    ? buildJsonApiPath(resourcePath, language)
    : resourcePath;
}

export async function getTaxonomyTerms(vocabulary, options = {}) {
  const path = buildTaxonomyPath(vocabulary, options.lang);
  const params = {
    'filter[status]': 1,
    sort: 'weight',
  };

  if (options.limit != null) params['page[limit]'] = options.limit;

  const filters = { ...(options.filters || {}) };
  if (options.lang && filters['filter[langcode]'] == null) {
    filters['filter[langcode]'] = options.lang;
  }

  Object.assign(params, filters);

  const data = await cachedDrupalGet(path, { params });

  if (options.lang && data?.data) {
    const terms = Array.isArray(data.data) ? data.data : [data.data];
    const filtered = filterNodesByLanguage(terms, options.lang);
    return { ...data, data: filtered };
  }

  return data;
}
