import { escapeHtml } from '../lib/format.js';
import { signOutAdmin } from './auth.js';

const NAV = [
  { key: 'dashboard', label: 'Dashboard', href: 'index.html' },
  { key: 'products', label: 'Products', href: 'products.html' },
  { key: 'orders', label: 'Orders', href: 'orders.html' },
  { key: 'customers', label: 'Customers', href: 'customers.html' },
  { key: 'categories', label: 'Categories', href: 'categories.html' },
  { key: 'inventory', label: 'Inventory', href: 'inventory.html' },
  { key: 'settings', label: 'Settings', href: 'settings.html' },
];

let mounted = false;

/** Renders the persistent admin chrome once per page load. */
export function mountShell({ active, title, profile, user }) {
  const slot = document.getElementById('admin-shell');
  if (!slot || mounted) return;

  const email = escapeHtml(profile?.full_name || user?.email || 'Admin');
  const nav = NAV.map(
    (item) => `
      <a href="${item.href}" class="flex items-center justify-between border-b border-bone/10 px-6 py-3.5 text-[11px] uppercase tracking-widest2 transition-colors ${
        item.key === active || (active === 'product-form' && item.key === 'products') || (active === 'order' && item.key === 'orders')
          ? 'text-bone'
          : 'text-bone/45 hover:text-bone'
      }">
        <span>${item.label}</span>
        <span class="h-px w-4 ${item.key === active ? 'bg-clay' : 'bg-transparent'}"></span>
      </a>`,
  ).join('');

  slot.innerHTML = `
    <aside id="admin-sidebar" class="fixed inset-y-0 left-0 z-50 flex w-64 -translate-x-full flex-col bg-ink text-bone transition-transform duration-500 ease-premium lg:translate-x-0" aria-label="Admin navigation">
      <div class="border-b border-bone/10 px-6 py-6">
        <a href="index.html" class="font-display text-2xl leading-none">Maison Élan</a>
        <p class="mt-2 text-[9px] uppercase tracking-widest2 text-bone/40">Admin studio</p>
      </div>
      <nav class="flex-1 overflow-y-auto py-2">${nav}</nav>
      <div class="border-t border-bone/10 p-4">
        <p class="truncate px-2 text-[11px] text-bone/60">${email}</p>
        <div class="mt-3 flex items-center justify-between px-2">
          <a href="../index.html" class="text-[10px] uppercase tracking-widest2 text-bone/40 hover:text-bone">View store</a>
          <button type="button" data-admin-signout class="text-[10px] uppercase tracking-widest2 text-bone/40 hover:text-bone">Sign out</button>
        </div>
      </div>
    </aside>

    <div id="admin-backdrop" class="fixed inset-0 z-40 hidden bg-ink/50 lg:hidden"></div>

    <header class="sticky top-0 z-30 border-b border-line bg-bone/95 backdrop-blur lg:pl-64">
      <div class="flex items-center gap-4 px-5 py-4 sm:px-8">
        <button type="button" data-admin-menu class="flex h-9 w-9 items-center justify-center border border-line lg:hidden" aria-label="Open navigation">
          <span class="block h-px w-4 bg-ink"></span>
        </button>
        <div class="min-w-0">
          <p class="text-[9px] uppercase tracking-widest2 text-muted">Maison Élan</p>
          <h1 class="truncate font-display text-xl leading-tight">${escapeHtml(title)}</h1>
        </div>
        <div class="ml-auto hidden items-center gap-3 sm:flex">
          <a href="../index.html" class="btn-quiet">Storefront</a>
          <button type="button" data-admin-signout class="btn-quiet">Sign out</button>
        </div>
      </div>
    </header>`;

  const sidebar = document.getElementById('admin-sidebar');
  const backdrop = document.getElementById('admin-backdrop');
  const toggle = (open) => {
    sidebar?.classList.toggle('-translate-x-full', !open);
    backdrop?.classList.toggle('hidden', !open);
  };

  document.querySelectorAll('[data-admin-menu]').forEach((btn) =>
    btn.addEventListener('click', () => toggle(true)),
  );
  backdrop?.addEventListener('click', () => toggle(false));
  document.querySelectorAll('[data-admin-signout]').forEach((btn) =>
    btn.addEventListener('click', () => signOutAdmin()),
  );

  mounted = true;
}

/** Simple empty/error state used across admin tables. */
export function adminNotice(container, message, tone = 'muted') {
  if (!container) return;
  const toneClass =
    tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-line bg-white/60 text-muted';
  container.innerHTML = `<div class="border ${toneClass} px-5 py-10 text-center text-sm">${escapeHtml(message)}</div>`;
}
