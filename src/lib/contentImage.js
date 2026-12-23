/** Fallback when Drupal content has no featured image (news, tenders, ticker, briefings). */
export const DEFAULT_CONTENT_IMAGE = '/default-content-image.png';

export function withDefaultContentImage(url) {
  const normalized = typeof url === 'string' ? url.trim() : '';
  return normalized || DEFAULT_CONTENT_IMAGE;
}