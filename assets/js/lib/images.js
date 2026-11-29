/**
 * Images are served exactly as stored — local JPGs and Supabase Storage URLs
 * alike. No <source> is derived, because a guessed WebP path that does not
 * exist would only produce a 404.
 */
export function imageSources(url) {
  return { src: url || '', webp: '' };
}

export function pictureTag(url, { alt = '', className = '', sizes = '100vw', width, height, eager = false } = {}) {
  const { src, webp } = imageSources(url);
  if (!src) return '';
  const loading = eager ? 'eager' : 'lazy';
  const priority = eager ? ' fetchpriority="high"' : '';
  const dims = width && height ? ` width="${width}" height="${height}"` : '';
  return `<picture>
    ${webp ? `<source srcset="${webp}" type="image/webp">` : ''}
    <img src="${src}" alt="${alt}" loading="${loading}" decoding="async"${priority} sizes="${sizes}" class="${className}"${dims} onerror="this.classList.add('opacity-100')">
  </picture>`;
}
