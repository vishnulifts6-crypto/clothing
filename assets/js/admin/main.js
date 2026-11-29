import { requireAdmin } from './auth.js';
import { mountShell } from './shell.js';

const PAGES = {
  dashboard: { title: 'Dashboard', module: () => import('./dashboard.js') },
  products: { title: 'Products', module: () => import('./products.js') },
  'product-form': { title: 'Product editor', module: () => import('./product-form.js') },
  orders: { title: 'Orders', module: () => import('./orders.js') },
  order: { title: 'Order detail', module: () => import('./order.js') },
  customers: { title: 'Customers', module: () => import('./customers.js') },
  categories: { title: 'Categories', module: () => import('./categories.js') },
  inventory: { title: 'Inventory', module: () => import('./inventory.js') },
  settings: { title: 'Store settings', module: () => import('./settings.js') },
};

async function boot() {
  const key = document.body.dataset.adminPage;
  const page = PAGES[key];
  const session = await requireAdmin();
  if (!session || !page) return;

  mountShell({
    active: key,
    title: page.title,
    profile: session.profile,
    user: session.user,
  });

  try {
    const module = await page.module();
    await module.init?.(session);
  } catch (error) {
    console.error(`[admin:${key}]`, error);
    const mount = document.getElementById('admin-content');
    if (mount) {
      mount.innerHTML = `<div class="border border-rose-200 bg-rose-50 px-5 py-8 text-sm text-rose-700">
        ${error.message || 'This page could not load.'}
      </div>`;
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
