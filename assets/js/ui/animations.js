const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Reveal `.fade-in-up` blocks as they enter the viewport. */
export function initReveals(root = document) {
  const elements = [...root.querySelectorAll('.fade-in-up, [data-reveal]')];
  if (!elements.length) return;

  if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
    elements.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const delay = Number(entry.target.dataset.revealDelay || 0);
        setTimeout(() => entry.target.classList.add('is-visible'), delay);
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );

  elements.forEach((el) => observer.observe(el));
  // Safety net: never leave content invisible if the observer is starved.
  setTimeout(() => elements.forEach((el) => el.classList.add('is-visible')), 4000);
}

/**
 * Subtle GSAP entrance for hero typography. Loaded on demand so other pages
 * never pay for it. Falls back to the static layout if GSAP is unavailable.
 */
export async function initHeroMotion(root = document) {
  if (prefersReducedMotion()) return;
  const hero = root.querySelector('[data-hero]');
  if (!hero) return;
  try {
    const { gsap } = await import('https://esm.sh/gsap@3.12.5');
    const lines = hero.querySelectorAll('[data-hero-line]');
    if (lines.length) {
      gsap.from(lines, {
        yPercent: 108,
        duration: 1.35,
        ease: 'power4.out',
        stagger: 0.12,
        delay: 0.15,
      });
    }
    const fade = hero.querySelectorAll('[data-hero-fade]');
    if (fade.length) {
      gsap.from(fade, { opacity: 0, y: 18, duration: 1.1, ease: 'power2.out', stagger: 0.09, delay: 0.55 });
    }
  } catch (error) {
    // Non-critical: the CSS layout is already visible.
    console.warn('[motion] GSAP unavailable, using static hero', error?.message);
  }
}

/** Fade an image in once it finishes decoding to avoid a hard pop. */
export function initImageFades(root = document) {
  root.querySelectorAll('img[data-fade]').forEach((img) => {
    if (img.complete) {
      img.classList.add('opacity-100');
      return;
    }
    img.classList.add('opacity-0', 'transition-opacity', 'duration-700');
    img.addEventListener('load', () => img.classList.add('opacity-100'), { once: true });
    img.addEventListener('error', () => img.classList.add('opacity-100'), { once: true });
  });
}
