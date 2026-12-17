// Paparan mod DEMO sahaja (config.demo = true): jalur amaran, log masuk satu klik, peti keluar emel dan bank simulasi.
// Tidak dimuatkan pada sistem sebenar kerana pelayan tidak memulangkan demo: true.
import { h, clear, toast, busy, alertBox, fmtDate, ROLE_LABEL } from '../ui.js';
import { api } from '../api.js';
import { linkify } from '../kandungan.js';

const AKAUN = [
  { peranan: 'admin', label: 'Admin', nota: 'Tetapan, pengguna, kadar yuran, laman web' },
  { peranan: 'ydp', label: 'Yang Dipertua', nota: 'Lulus tuntutan, aduan, laporan' },
  { peranan: 'su', label: 'Setiausaha', nota: 'Rekod guru, semak tuntutan, pengumuman' },
  { peranan: 'bendahari', label: 'Bendahari', nota: 'Lulus bayaran, sahkan dan bayar tuntutan' },
  { peranan: 'guru', label: 'Guru (Ahmad)', nota: 'Bayar yuran online/manual, tuntutan, aduan' },
  { peranan: 'guru2', label: 'Guru (Siti)', nota: 'Ada bayaran menunggu kelulusan' },
];

/** Jalur MOD DEMO di atas setiap skrin. Dipasang sekali di luar #app. */
export function pasangJalurDemo(ctx) {
  if (document.getElementById('demo-bar')) return;
  const reset = h('button', { class: 'demo-bar-btn', type: 'button' }, 'Set semula data');
  reset.addEventListener('click', async () => {
    if (!ctx.state.user) { toast('Log masuk dahulu (mana-mana peranan) untuk set semula data demo.', 'error'); return; }
    if (!confirm('Set semula semua data demo kepada keadaan asal? Semua pelawat akan dilog keluar.')) return;
    await busy(reset, async () => {
      try {
        await api('/demo/reset', { method: 'POST', body: {} });
        location.hash = '#/log-masuk';
        location.reload();
      } catch (e) { toast(e.message, 'error'); }
    });
  });
  const bar = h('div', { id: 'demo-bar', class: 'demo-bar', role: 'note' },
    h('strong', {}, 'MOD DEMO'),
    h('span', { class: 'demo-bar-text' }, 'Data rekaan. Tiada emel atau bayaran sebenar dihantar.'),
    h('span', { class: 'demo-bar-links' },
      h('a', { href: '#/demo-emel' }, 'Peti emel demo'),
      reset,
    ),
  );
  document.body.prepend(bar);
  document.body.classList.add('ada-demo');
}

/** Kad "Cuba sebagai" pada halaman log masuk. */
export function kadCubaSebagai(ctx) {
  const alert = alertBox();
  const grid = h('div', { class: 'demo-roles' }, AKAUN.map((a) => {
    const b = h('button', { class: 'demo-role', type: 'button' }, h('strong', {}, a.label), h('span', {}, a.nota));
    b.addEventListener('click', () => busy(b, async () => {
      alert.show('');
      try {
        const r = await api('/demo/masuk', { method: 'POST', body: { peranan: a.peranan } });
        ctx.signedIn(r.user, `Log masuk demo sebagai ${ROLE_LABEL[r.user.role] || r.user.role}.`);
      } catch (e) { alert.show(e.message); }
    }));
    return b;
  }));
  return h('section', { class: 'demo-login' },
    h('h2', {}, 'Cuba sebagai'),
    h('p', { class: 'muted' }, 'Pilih peranan untuk masuk terus. Tiada IC atau kata laluan diperlukan dalam demo.'),
    alert, grid);
}

/** #/demo-emel: peti keluar demo (emel yang sistem sebenar akan hantar). */
export async function renderDemoEmel(root, ctx) {
  document.title = 'Peti Emel Demo · e-Takmir Melaka';
  const list = h('div', { class: 'demo-outbox' }, h('p', { class: 'muted' }, 'Memuatkan...'));
  root.append(h('main', { class: 'laman-wrap demo-page', id: 'kandungan', tabindex: '-1' },
    h('a', { class: 'laman-back', href: ctx.state.user ? '#/' : '#/laman' }, ctx.state.user ? '‹ Kembali ke sistem' : '‹ Laman utama'),
    h('h1', {}, 'Peti emel demo'),
    h('p', { class: 'muted' }, 'Dalam sistem sebenar, emel ini dihantar ke peti masuk ahli (Gmail atau penyedia emel). Dalam demo, emel disimpan di sini supaya anda boleh klik pautan di dalamnya. Pautan akan dibuka dalam tab baharu.'),
    list));
  try {
    const r = await api('/demo/emel');
    clear(list);
    if (!r.emel.length) list.append(h('p', { class: 'muted' }, 'Tiada emel lagi. Cuba "Lupa kata laluan" atau "Hantar jemputan" di Urus Pengguna.'));
    for (const e of r.emel) {
      list.append(h('article', { class: 'card demo-mail' },
        h('div', { class: 'demo-mail-head' }, h('strong', {}, e.subjek), h('span', { class: 'muted' }, fmtDate(e.created_at, true))),
        h('div', { class: 'muted small' }, 'Kepada: ', e.kepada),
        h('pre', { class: 'demo-mail-body' }, linkify(e.teks || '')),
      ));
    }
  } catch (e) { clear(list); list.append(h('div', { class: 'alert alert-error' }, e.message)); }
}

const BANK = ['Maybank2u', 'CIMB Clicks', 'Bank Islam', 'RHB Now', 'Bank Rakyat', 'Public Bank', 'BSN', 'AmOnline'];

/** #/demo-bank/<order>: pengganti halaman FPX Bayarcash. */
export async function renderDemoBank(root, ctx, order) {
  document.title = 'Bank Simulasi · e-Takmir Melaka';
  const box = h('div', { class: 'card narrow demo-bank' }, h('p', { class: 'muted' }, 'Memuatkan...'));
  root.append(h('main', { class: 'center-page' }, box));
  let d;
  try { d = await api('/demo/bank/' + encodeURIComponent(order || '')); } catch (e) { clear(box); box.append(h('div', { class: 'alert alert-error' }, e.message), h('a', { href: '#/' }, 'Kembali')); return; }
  clear(box);
  const alert = alertBox();
  const pilih = h('select', { id: 'demo-bank-pilih' }, BANK.map((b) => h('option', {}, b)));
  const butang = (label, keputusan, cls) => {
    const b = h('button', { class: `btn ${cls} btn-block`, type: 'button' }, label);
    b.addEventListener('click', () => busy(b, async () => {
      alert.show('');
      try {
        const r = await api('/demo/bank/' + encodeURIComponent(order), { method: 'POST', body: { keputusan, bank: pilih.value } });
        ctx.go('status-bayaran/' + r.id);
      } catch (e) { alert.show(e.message); }
    }));
    return b;
  };
  box.append(
    h('div', { class: 'demo-bank-head' }, h('strong', {}, 'FPX · Bank Simulasi'), h('span', { class: 'badge badge-warning' }, 'DEMO')),
    h('p', { class: 'muted' }, 'Dalam sistem sebenar, halaman ini ialah halaman bayaran Bayarcash/FPX. Tiada wang sebenar terlibat di sini.'),
    h('dl', { class: 'demo-bank-dl' },
      h('dt', {}, 'Penerima'), h('dd', {}, ctx.config.nama_persatuan || 'Persatuan'),
      h('dt', {}, 'Pembayar'), h('dd', {}, d.nama),
      h('dt', {}, 'No. pesanan'), h('dd', {}, d.order),
      h('dt', {}, 'Jumlah'), h('dd', { class: 'demo-bank-amt' }, 'RM' + (d.jumlah_sen / 100).toFixed(2))),
    d.status !== 'Menunggu Bayaran'
      ? h('div', { class: 'alert alert-info' }, `Pesanan ini sudah berstatus "${d.status}".`, ' ', h('a', { href: '#/status-bayaran/' + d.id }, 'Lihat status'))
      : h('div', {},
        h('label', { for: 'demo-bank-pilih' }, 'Pilih bank'), pilih,
        alert,
        h('div', { class: 'demo-bank-actions' },
          butang('Bayar (berjaya)', 'berjaya', 'btn-primary'),
          butang('Simulasi gagal', 'gagal', 'btn-secondary'),
          butang('Batal', 'batal', 'btn-ghost'))),
  );
}
