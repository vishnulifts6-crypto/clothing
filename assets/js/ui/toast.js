import { icon } from './icons.js';

const TONE = {
  default: { bg: 'bg-ink text-bone', accent: 'text-bone/70', icon: 'sparkles' },
  success: { bg: 'bg-ink text-bone', accent: 'text-emerald-300', icon: 'check' },
  error: { bg: 'bg-[#3a1f1c] text-bone', accent: 'text-rose-300', icon: 'x' },
  info: { bg: 'bg-graphite text-bone', accent: 'text-bone/70', icon: 'sparkles' },
};

function container() {
  let el = document.getElementById('toast-stack');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast-stack';
    el.className = 'pointer-events-none fixed bottom-5 right-4 z-[100] flex w-[min(92vw,360px)] flex-col gap-2 sm:bottom-7 sm:right-7';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  return el;
}

export function toast(message, { type = 'default', duration = 3600, action } = {}) {
  const tone = TONE[type] || TONE.default;
  const el = document.createElement('div');
  el.className = `pointer-events-auto flex items-start gap-3 ${tone.bg} px-4 py-3.5 shadow-[0_18px_50px_-24px_rgba(0,0,0,.6)] translate-y-3 opacity-0 transition-all duration-500 ease-premium`;
  el.innerHTML = `
    <span class="${tone.accent} mt-0.5 shrink-0">${icon(tone.icon, { size: 16 })}</span>
    <p class="flex-1 text-[12px] leading-relaxed tracking-wide">${message}</p>
    ${action ? `<a href="${action.href}" class="shrink-0 text-[10px] uppercase tracking-widest2 underline underline-offset-4">${action.label}</a>` : ''}
  `;
  container().appendChild(el);
  requestAnimationFrame(() => {
    el.classList.remove('translate-y-3', 'opacity-0');
  });
  const dismiss = () => {
    el.classList.add('translate-y-2', 'opacity-0');
    setTimeout(() => el.remove(), 400);
  };
  const timer = setTimeout(dismiss, duration);
  el.addEventListener('click', (event) => {
    if (event.target.closest('a')) return;
    clearTimeout(timer);
    dismiss();
  });
  return dismiss;
}
