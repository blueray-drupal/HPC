import { getNode, getNodes, JSONAPI_CACHE_UPDATED_EVENT } from './drupalApi.js';
import { localizedStaticFallback } from './languageContent.js';
import {
  resolveNodeImageUrl,
  resolveNodeMediaAsset,
  resolveNodeMediaImageUrls,
} from './jsonApiHelpers.js';

const CONTENT_TYPE = 'photo_and_video_gallery';
const PAGE_SIZE = 50;
const PARALLEL_PAGE_COUNT = 2;

const galleryCache = new Map();
const galleryInflight = new Map();

function galleryCacheKey(language) {
  return language || 'all';
}

export function peekPhotoGalleryCache(language) {
  return galleryCache.get(galleryCacheKey(language))?.photos;
}

export function peekVideoGalleryCache(language) {
  return galleryCache.get(galleryCacheKey(language))?.videos;
}

if (typeof window !== 'undefined') {
  window.addEventListener(JSONAPI_CACHE_UPDATED_EVENT, () => {
    galleryCache.clear();
  });
}
const INCLUDE = [
  'field_images',
  'field_images.field_media_image',
  'field_media_file',
  'field_media_file.field_media_image',
  'field_media_file.field_media_video_file',
  'field_cover_image_for_video',
  'field_cover_image_for_video.field_media_image',
];

const CATEGORY_TO_TYPE = {
  photo: 'photos',
  photos: 'photos',
  swr: 'photos',
  alswr: 'photos',
  images: 'photos',
  mgallery_swr: 'photos',
  video: 'videos',
  videos: 'videos',
  video_section: 'videos',
  fldyw: 'videos',
  alfldyw: 'videos',
  fdyw: 'videos',
};

function mapCategoryToMediaType(category) {
  const key = String(category || '').trim().toLowerCase();
  if (!key) return null;

  if (CATEGORY_TO_TYPE[key]) {
    return CATEGORY_TO_TYPE[key];
  }

  if (key.includes('swr') || key.includes('photo') || key.includes('image') || key.includes('صور')) {
    return 'photos';
  }

  if (key.includes('fldyw') || key.includes('fdyw') || key.includes('video') || key.includes('فيد')) {
    return 'videos';
  }

  return null;
}

function resolveVideoSourceType(videoUrl, mediaAssetType) {
  if (!videoUrl) return 'unknown';
  if (/youtube\.com|youtu\.be/i.test(String(videoUrl))) return 'youtube';
  if (mediaAssetType === 'video' || /\.mp4(\?|$)/i.test(String(videoUrl))) return 'file';
  if (mediaAssetType === 'remote_video') return 'remote';
  return 'remote';
}

export function mapPhotoGalleryNode(node, included = []) {
  const galleryImages = resolveNodeMediaImageUrls(node, 'field_images', included);
  const mediaAsset = resolveNodeMediaAsset(node, 'field_media_file', included);
  const coverImage = mediaAsset?.type === 'image' ? mediaAsset.url : '';
  const title = node.attributes?.title || '';

  if (!coverImage && !galleryImages.length && !title) return null;

  const images = [];
  if (coverImage) {
    images.push(coverImage);
  }
  galleryImages.forEach((url) => {
    if (!images.includes(url)) {
      images.push(url);
    }
  });

  return {
    id: node.id,
    nid: node.attributes?.drupal_internal__nid,
    title,
    detailTitle: title,
    image: coverImage || galleryImages[0] || '',
    images,
  };
}

export function mapVideoGalleryNode(node, included = []) {
  const coverImage = resolveNodeImageUrl(node, 'field_cover_image_for_video', included) || '';
  const mediaAsset = resolveNodeMediaAsset(node, 'field_media_file', included);
  const title = node.attributes?.title || '';

  const videoUrl =
    mediaAsset?.type === 'video' || mediaAsset?.type === 'remote_video' ? mediaAsset.url : null;

  if (!videoUrl && !title) return null;

  const videoSourceType = resolveVideoSourceType(videoUrl, mediaAsset?.type);

  return {
    id: node.id,
    nid: node.attributes?.drupal_internal__nid,
    title,
    coverImage,
    image: coverImage,
    videoUrl: videoUrl || '#',
    videoSourceType,
  };
}

function extractGalleryNodes(response) {
  const nodes = Array.isArray(response?.data) ? response.data : response?.data ? [response.data] : [];
  const included = response?.included || [];
  return { nodes, included };
}

function mergeGalleryPage(nodesById, includedByKey, response) {
  const { nodes, included } = extractGalleryNodes(response);

  for (const node of nodes) {
    if (node?.id) nodesById.set(node.id, node);
  }

  for (const item of included) {
    if (item?.type && item?.id) includedByKey.set(`${item.type}:${item.id}`, item);
  }
}

async function fetchGalleryPage(language, offset) {
  const filters = {};

  if (language) {
    filters['filter[langcode]'] = language;
  }

  if (offset) {
    filters['page[offset]'] = offset;
  }

  return getNodes(CONTENT_TYPE, {
    include: INCLUDE,
    sort: '-created',
    limit: PAGE_SIZE,
    lang: language,
    filters,
  });
}

async function loadAllGalleryNodes(language) {
  const nodesById = new Map();
  const includedByKey = new Map();
  let offset = 0;
  let reachedEnd = false;
  let waveIndex = 0;

  while (!reachedEnd) {
    if (waveIndex >= 100) {
      throw new Error('JSON:API pagination exceeded safe page limit');
    }

    waveIndex += 1;

    const offsets = Array.from({ length: PARALLEL_PAGE_COUNT }, (_, index) => offset + index * PAGE_SIZE);
    const pages = await Promise.all(offsets.map((pageOffset) => fetchGalleryPage(language, pageOffset)));

    for (const page of pages) {
      mergeGalleryPage(nodesById, includedByKey, page);
    }

    const lastPage = pages[pages.length - 1];
    if (!lastPage?.links?.next?.href) {
      reachedEnd = true;
    }

    offset += PARALLEL_PAGE_COUNT * PAGE_SIZE;
  }

  return {
    nodes: [...nodesById.values()],
    included: [...includedByKey.values()],
  };
}

async function fetchGalleryNodes(language) {
  if (language) {
    try {
      const localized = await loadAllGalleryNodes(language);
      if (localized.nodes.length) return localized;
    } catch {
      // fall through to default language fetch
    }
  }

  const response = await getNodes(CONTENT_TYPE, {
    include: INCLUDE,
    sort: '-created',
    limit: PAGE_SIZE,
    lang: language,
  });

  return extractGalleryNodes(response);
}

async function fetchGalleryCollections(language) {
  const key = galleryCacheKey(language);
  const cached = galleryCache.get(key);
  if (cached) return cached;

  const inflight = galleryInflight.get(key);
  if (inflight) return inflight;

  const request = (async () => {
    try {
      const { nodes, included } = await fetchGalleryNodes(language);
      const collections = splitGalleryItems(nodes, included);
      galleryCache.set(key, collections);
      return collections;
    } finally {
      galleryInflight.delete(key);
    }
  })();

  galleryInflight.set(key, request);
  return request;
}

function splitGalleryItems(nodes, included) {
  const photos = [];
  const videos = [];

  nodes.forEach((node) => {
    const category = node.attributes?.field_media_category ?? node.attributes?.field_category ?? '';
    const mediaType = mapCategoryToMediaType(category);

    if (mediaType === 'videos') {
      const video = mapVideoGalleryNode(node, included);
      if (video?.videoUrl && video.videoUrl !== '#') {
        videos.push(video);
      }
      return;
    }

    if (mediaType === 'photos') {
      const photo = mapPhotoGalleryNode(node, included);
      if (photo?.image || photo?.images?.length) {
        photos.push(photo);
      }
      return;
    }

    const video = mapVideoGalleryNode(node, included);
    if (video?.videoUrl && video.videoUrl !== '#') {
      videos.push(video);
      return;
    }

    const photo = mapPhotoGalleryNode(node, included);
    if (photo?.image || photo?.images?.length) {
      photos.push(photo);
    }
  });

  return { photos, videos };
}

export async function fetchPhotoGallery(language, fallbackItems = []) {
  const fallback = localizedStaticFallback(language, fallbackItems) ?? [];

  try {
    const { photos } = await fetchGalleryCollections(language);
    return photos.length ? photos : fallback;
  } catch {
    return fallback;
  }
}

export async function fetchVideoGallery(language, fallbackItems = []) {
  const fallback = localizedStaticFallback(language, fallbackItems) ?? [];

  try {
    const { videos } = await fetchGalleryCollections(language);
    return videos.length ? videos : fallback;
  } catch {
    return fallback;
  }
}

export async function fetchPhotoGalleryItem(language, id, fallbackItem = null) {
  const fallback = localizedStaticFallback(language, fallbackItem);
  if (!id) return fallback;

  try {
    const response = await getNode(CONTENT_TYPE, id, {
      lang: language,
      include: INCLUDE,
    });
    const node = response?.data;
    if (!node) return fallback;

    const item = mapPhotoGalleryNode(node, response?.included || []);
    return item?.images?.length || item?.image ? item : fallback;
  } catch {
    return fallback;
  }
}
