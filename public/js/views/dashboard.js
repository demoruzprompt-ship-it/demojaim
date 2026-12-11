// S-04 Dashboard (asas Fasa 1; angka sebenar dalam Fasa 8). Termasuk sepanduk "Pasang aplikasi" (F-17).
import { h, ROLE_LABEL } from '../ui.js';
import { api } from '../api.js';
import { menuFor } from '../nav.js';
import { icon } from '../icons.js';
import { installBanner } from '../pwa.js';

export async function renderDashboard(main, ctx) {
  const u = ctx.state.user;
  const cards = h('div', { class: 'cards' }, h('div', { class: 'card skeleton' }), h('div', { class: 'card skeleton' }));
  const shortcuts = menuFor(u).filter((m) => m.key && m.key !== 'akaun');
  main.append(
    installBanner(),
    h('h1', {}, `Assalamualaikum, ${u.nama}`),
    h('p', { class: 'muted' }, `Anda log masuk sebagai ${ROLE_LABEL[u.role]}.`),
    cards,
    h('h2', { class: 'mt' }, 'Pintasan'),
    h('div', { class: 'shortcut-grid' }, shortcuts.map((m) => h('a', { class: 'shortcut', href: '#/' + m.key }, icon(m.icon, 22), h('span', {}, m.label)))),
  );
  try {
    const d = await api('/dashboard');
    cards.replaceChildren(...(d.kad.length ? d.kad.map((k) => h('div', { class: 'card stat' }, h('div', { class: 'stat-label' }, k.label), h('div', { class: 'stat-value num' }, String(k.nilai))))
      : [h('div', { class: 'card stat' }, h('div', { class: 'stat-label' }, 'Ringkasan'), h('p', { class: 'muted' }, 'Ringkasan yuran, bayaran dan tuntutan akan dipaparkan di sini apabila modul berkaitan siap.'))]));
  } catch (err) {
    cards.replaceChildren(h('div', { class: 'alert alert-error' }, err.message));
  }
}
