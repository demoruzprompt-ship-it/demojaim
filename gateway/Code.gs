/**
 * e-Takmir Melaka: Drive Gateway (Apps Script)
 * BSD s.5, TRD s.6. Hanya Worker yang memanggil skrip ini.
 *
 * Pasang:
 * 1. Buka script.google.com dengan akaun Google persatuan, projek baharu, tampal fail ini.
 * 2. Project Settings > Script Properties > tambah GATEWAY_SECRET (rentetan rawak panjang,
 *    min 32 aksara; sama dengan secret GATEWAY_SECRET di Worker).
 * 3. Jalankan fungsi setupFolders() sekali (benarkan akses Drive).
 * 4. Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone.
 *    Salin URL (.../exec) ke secret GATEWAY_URL di Worker.
 *
 * Protokol: POST JSON { secret, action, ... } -> JSON { ok, ... }
 *   upload   { jenis, filename, mime, data(base64) } -> { ok, drive_file_id }
 *   download { drive_file_id } -> { ok, mime, data(base64) }
 *   delete   { drive_file_id } -> { ok }   (fail dipindah ke folder _arkib, bukan dipadam kekal)
 *   ping     {} -> { ok, folders }
 */

var ROOT_NAME = 'e-Takmir Melaka';
var SUBFOLDERS = ['gambar', 'slip', 'tuntutan', 'aduan', '_arkib'];
var JENIS_FOLDER = { gambar: 'gambar', slip: 'slip', lampiran_tuntutan: 'tuntutan', lampiran_aduan: 'aduan' };
var MIME_OK = { 'image/jpeg': true, 'image/png': true, 'application/pdf': true };
var MAX_BYTES = 2 * 1024 * 1024;

function doGet() {
  return out_({ ok: false, ralat: 'Kaedah tidak dibenarkan' });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var secret = PropertiesService.getScriptProperties().getProperty('GATEWAY_SECRET');
    if (!secret || secret.length < 32 || !safeEqual_(String(body.secret || ''), secret)) {
      return out_({ ok: false, ralat: 'unauthorized' });
    }
    switch (body.action) {
      case 'upload': return out_(upload_(body));
      case 'download': return out_(download_(body));
      case 'delete': return out_(archive_(body));
      case 'ping': return out_({ ok: true, folders: Object.keys(folderIds_()) });
      default: return out_({ ok: false, ralat: 'tindakan tidak sah' });
    }
  } catch (err) {
    return out_({ ok: false, ralat: String(err && err.message ? err.message : err) });
  }
}

function upload_(b) {
  var sub = JENIS_FOLDER[b.jenis];
  if (!sub) throw new Error('jenis tidak sah');
  if (!MIME_OK[b.mime]) throw new Error('mime tidak sah');
  var bytes = Utilities.base64Decode(String(b.data || ''));
  if (!bytes.length || bytes.length > MAX_BYTES) throw new Error('saiz tidak sah');
  var name = String(b.filename || 'fail').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 120);
  var folder = DriveApp.getFolderById(folderIds_()[sub]);
  var file = folder.createFile(Utilities.newBlob(bytes, b.mime, name));
  // Fail tidak dikongsi: kekal peribadi kepada pemilik akaun.
  return { ok: true, drive_file_id: file.getId() };
}

function download_(b) {
  var file = ownedFile_(b.drive_file_id);
  var blob = file.getBlob();
  return { ok: true, mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

function archive_(b) {
  var file = ownedFile_(b.drive_file_id);
  file.moveTo(DriveApp.getFolderById(folderIds_()['_arkib']));
  return { ok: true };
}

/** Hanya fail dalam folder e-Takmir Melaka boleh dibaca/diarkib (walaupun rahsia bocor). */
function ownedFile_(id) {
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(String(id || ''))) throw new Error('id tidak sah');
  var file = DriveApp.getFileById(id);
  var allowed = {};
  var ids = folderIds_();
  for (var k in ids) allowed[ids[k]] = true;
  var parents = file.getParents();
  while (parents.hasNext()) {
    if (allowed[parents.next().getId()]) return file;
  }
  throw new Error('fail di luar folder sistem');
}

function folderIds_() {
  var props = PropertiesService.getScriptProperties();
  var cached = props.getProperty('FOLDER_IDS');
  if (cached) return JSON.parse(cached);
  return setupFolders();
}

/** Jalankan sekali dari editor. Selamat dijalankan semula. */
function setupFolders() {
  var roots = DriveApp.getFoldersByName(ROOT_NAME);
  var root = roots.hasNext() ? roots.next() : DriveApp.createFolder(ROOT_NAME);
  var ids = {};
  SUBFOLDERS.forEach(function (n) {
    var it = root.getFoldersByName(n);
    ids[n] = (it.hasNext() ? it.next() : root.createFolder(n)).getId();
  });
  PropertiesService.getScriptProperties().setProperty('FOLDER_IDS', JSON.stringify(ids));
  return ids;
}

function safeEqual_(a, b) {
  var diff = a.length ^ b.length;
  var n = Math.max(a.length, b.length);
  for (var i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
