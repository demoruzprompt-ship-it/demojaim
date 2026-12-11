// S-27 Tetapan Sistem (admin): maklumat persatuan, resit, bank, notis privasi, token Bayarcash, jenis tuntutan.
import { h, mount, alertBox, busy, toast, badge, field, modal } from '../ui.js';
import { api } from '../api.js';
import { rmText } from './kadar-yuran.js';

const MEDAN = [
  ['nama_persatuan', 'Nama persatuan', { required: true, attrs: { maxlength: 150 } }],
  ['no_pendaftaran', 'No. pendaftaran (ROS)', { attrs: { maxlength: 50 } }],
  ['alamat', 'Alamat', { attrs: { maxlength: 300 } }],
  ['maklumat_bank', 'Maklumat akaun bank (untuk bayaran slip)', { attrs: { maxlength: 300 }, hint: 'Cth: Bank Islam 1234567890 (Persatuan Guru Takmir Negeri Melaka)' }],
  ['nota_resit', 'Nota kaki resit', { attrs: { maxlength: 300 } }],
  ['versi_notis_privasi', 'Versi notis privasi', { required: true, attrs: { maxlength: 10 }, hint: 'Tukar nombor versi hanya selepas notis dikemas kini. Semua pengguna perlu bersetuju semula.' }],
  ['bayarcash_token_tamat', 'Tarikh tamat token Bayarcash', { type: 'date', hint: 'Dashboard admin akan beri amaran 30 hari sebelum tarikh ini.' }],
];

export async function renderTetapan(main, ctx) {
  const d = await api('/settings');
  const alert = alertBox();
  const fields = MEDAN.map(([k, label, o]) => { const f = field({ label, name: k, type: o.type || 'text', required: !!o.required, attrs: { ...(o.attrs || {}), value: d.settings[k] || '' }, hint: o.hint }); f.key = k; return f; });
  const sw = (k, label, hint) => { const c = h('input', { type: 'checkbox', id: 'sw-' + k, checked: d.settings[k] !== '0' }); const el = h('label', { class: 'check-row', for: 'sw-' + k }, c, h('span', {}, h('strong', {}, label), h('br'), h('span', { class: 'caption' }, hint))); el.key = k; el.val = () => (c.checked ? '1' : '0'); return el; };
  const addons = [sw('addon_semak_resit', 'Semak resit awam (F-18)', 'Halaman awam untuk pihak ketiga semak kesahihan resit melalui kod.'),
    sw('addon_whatsapp', 'Peringatan WhatsApp (F-19)', 'Butang wa.me pada laporan tunggakan untuk Admin dan Bendahari.')];
  const versiAsal = d.settings.versi_notis_privasi;
  const save = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Simpan tetapan');
  const form = h('form', { class: 'card', novalidate: true }, h('h2', {}, 'Maklumat persatuan'), alert, fields, h('h3', { class: 'mt' }, 'Add-on'), addons, h('div', { class: 'actions' }, save));
  form.addEventListener('submit', (e) => { e.preventDefault(); busy(save, async () => {
    const body = Object.fromEntries([...fields.map((f) => [f.key, f.input.value.trim()]), ...addons.map((a) => [a.key, a.val()])]);
    if (body.versi_notis_privasi !== versiAsal && !confirm('Tukar versi notis privasi? Semua pengguna perlu bersetuju semula pada log masuk seterusnya.')) return;
    try { await api('/settings', { method: 'PUT', body }); alert.show(''); toast('Tetapan disimpan.'); }
    catch (err) { alert.show(err.message); }
  }); });

  const list = h('div', { class: 'type-list' });
  async function loadTypes() {
    const t = await api('/claim-types?semua=1');
    list.replaceChildren(...t.items.map((x) => h('div', { class: 'type-item card-sub' },
      h('div', {}, h('strong', {}, x.nama), ' ', x.aktif ? null : badge('Tidak aktif'), x.perlu_persetujuan_kesihatan ? badge('Data kesihatan', 'warning') : null,
        h('span', { class: 'caption' }, `Kadar tetap: ${rmText(x.kadar_tetap_sen)} · Had: ${rmText(x.had_maksimum_sen)}`),
        h('span', { class: 'caption' }, `Syarat: ${x.syarat || 'belum ditetapkan'}`),
        h('span', { class: 'caption' }, `Dokumen: ${x.dokumen_diperlukan || 'belum ditetapkan'}`)),
      h('button', { class: 'btn btn-secondary btn-sm', onclick: () => typeModal(x, loadTypes) }, 'Ubah'))));
  }
  mount(main, h('h1', {}, 'Tetapan Sistem'), form,
    h('section', { class: 'card mt' }, h('div', { class: 'page-head' }, h('h2', {}, 'Jenis tuntutan'), h('button', { class: 'btn btn-primary btn-sm', onclick: () => typeModal(null, loadTypes) }, '+ Jenis baharu')),
      h('p', { class: 'caption' }, 'Jenis yang sudah digunakan tidak boleh dipadam; nyahaktifkan sahaja. Kadar dan syarat ikut keputusan persatuan.'), list));
  loadTypes();
}

function typeModal(x, done) {
  const alert = alertBox();
  const rm = (sen) => (sen == null ? '' : (sen / 100).toFixed(2));
  const nama = field({ label: 'Nama', name: 'tn', required: true, attrs: { maxlength: 80, value: x ? x.nama : '' } });
  const kadar = field({ label: 'Kadar tetap (RM, pilihan)', name: 'tk', type: 'number', attrs: { min: 0, step: '0.01', value: x ? rm(x.kadar_tetap_sen) : '' } });
  const had = field({ label: 'Had maksimum (RM, pilihan)', name: 'th', type: 'number', attrs: { min: 0, step: '0.01', value: x ? rm(x.had_maksimum_sen) : '' } });
  const syarat = h('textarea', { class: 'input', id: 'ts', rows: 3, maxlength: 2000 }, x ? x.syarat || '' : '');
  const dok = h('textarea', { class: 'input', id: 'td', rows: 2, maxlength: 1000 }, x ? x.dokumen_diperlukan || '' : '');
  const kes = h('input', { type: 'checkbox', id: 'tkes', checked: !!(x && x.perlu_persetujuan_kesihatan) });
  const aktif = h('input', { type: 'checkbox', id: 'takt', checked: !x || !!x.aktif });
  modal({ title: x ? `Ubah: ${x.nama}` : 'Jenis tuntutan baharu', body: h('div', {}, alert, nama, kadar, had,
    h('div', { class: 'field' }, h('label', { for: 'ts' }, 'Syarat'), syarat), h('div', { class: 'field' }, h('label', { for: 'td' }, 'Dokumen diperlukan'), dok),
    h('label', { class: 'check-row', for: 'tkes' }, kes, h('span', {}, 'Melibatkan data kesihatan (perlu persetujuan tambahan)')),
    h('label', { class: 'check-row', for: 'takt' }, aktif, h('span', {}, 'Aktif (boleh dipilih guru)'))), actions: [
    { label: 'Batal', onClick: (close) => close() },
    { label: 'Simpan', class: 'btn-primary', onClick: (close, btn) => busy(btn, async () => {
      const body = { nama: nama.input.value, kadar_tetap: kadar.input.value, had_maksimum: had.input.value, syarat: syarat.value, dokumen_diperlukan: dok.value, perlu_persetujuan_kesihatan: kes.checked, aktif: aktif.checked };
      try { await api(x ? '/claim-types/' + x.id : '/claim-types', { method: x ? 'PUT' : 'POST', body }); close(); toast('Jenis tuntutan disimpan.'); done(); }
      catch (e) { alert.show(e.message); }
    }) },
  ] });
}
