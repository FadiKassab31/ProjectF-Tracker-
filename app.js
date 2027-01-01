(function () {
'use strict';

var KEY = 'hj.v1';
var PAIN = ['No pain', 'Mild', 'Nagging', 'Limiting', 'Excruciating'];
var ANX = ['No anxiety', 'Mild', 'Moderate', 'High', 'Severe'];
var DRUGS = ['Select drug', 'Arcoxia', 'Ibuprofen', 'Paracetamol', 'Celebrex'];
var DUBAI = 4 * 3600000;
var RESET_HOUR = 3;

function $(id) { return document.getElementById(id); }
function pad(n) { return ('0' + n).slice(-2); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

/* ---------- storage ---------- */
var state = load();
function load() {
  try {
    var s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.days) return s;
  } catch (e) {}
  return { days: {}, lastBackup: null };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { toast('Could not save. Storage may be full or blocked.'); }
}
function blank() {
  return {
    wk: '', bd: '', c1: [], c2: [], c3: [], rnone: false,
    hip: null, back: null, pn: '',
    pk: [{ n: '', m: '' }], pknone: false,
    ex: '', exnone: false, anx: null, alc: null,
    om: [{ n: '', m: '' }], omnone: false, nt: ''
  };
}
function peek(k) { return state.days[k] || blank(); }
function D() { if (!state.days[cur]) state.days[cur] = blank(); return state.days[cur]; }

/* ---------- dates (Dubai, day resets at 3:00 AM) ---------- */
function dubai(ms) { return new Date(ms + DUBAI); }
function isoDate(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
function todayKey() { return isoDate(dubai(Date.now() - RESET_HOUR * 3600000)); }
function hhmm(ms) { var d = dubai(ms); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); }
function keyToDate(k) { var p = k.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
function addDays(k, n) { var d = keyToDate(k); d.setUTCDate(d.getUTCDate() + n); return isoDate(d); }
function fmtKey(k) { return keyToDate(k).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
function mins(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
function tsFor(k, t) {
  var p = t.split(':'), h = +p[0], m = +p[1];
  var d = keyToDate(k); d.setUTCHours(h, m, 0, 0);
  var ms = d.getTime() - DUBAI;
  if (h < RESET_HOUR) ms += 86400000;
  return ms;
}

var cur = todayKey();
var loadedToday = cur;

/* ---------- calculations ---------- */
function sleepMins(k) {
  var d = peek(k), pb = peek(addDays(k, -1)).bd;
  if (!d.wk || !pb) return null;
  return (mins(d.wk) - mins(pb) + 1440) % 1440;
}
function sleepText(k) {
  var x = sleepMins(k);
  if (x === null) return 'Not available';
  if (x < 30 || x > 1080) return 'Check times';
  return Math.floor(x / 60) + 'h ' + pad(x % 60) + 'm';
}
function sleepCsv(k) {
  var x = sleepMins(k);
  if (x === null || x < 30 || x > 1080) return '';
  return Math.round(x / 6) / 10;
}
function lastAlcKey(k) {
  var best = '';
  Object.keys(state.days).forEach(function (x) {
    if (x <= k && state.days[x].alc === 0 && x > best) best = x;
  });
  return best;
}
function latest(a) { return a.length ? hhmm(Math.max.apply(null, a)) : ''; }

/* ---------- rendering ---------- */
function setChips(el, v) {
  var bs = el.querySelectorAll('button');
  for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', v === i);
}
function rows(id, list, drug) {
  var h = $(id); h.innerHTML = '';
  list.forEach(function (r, i) {
    var w = document.createElement('div'); w.className = 'row';
    var a = drug
      ? '<select aria-label="Drug">' + DRUGS.map(function (x) { return '<option' + (x === r.n ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>'
      : '<input type="text" aria-label="Medication name" placeholder="Medication name" value="' + esc(r.n) + '">';
    w.innerHTML = a + '<input type="text" aria-label="Dose in mg" inputmode="numeric" maxlength="4" placeholder="mg" style="text-align:center;padding:0 4px" value="' + esc(r.m) + '">' + (i ? '<button aria-label="Remove row">&times;</button>' : '<span></span>');
    var f = w.children[0], g = w.children[1];
    f.oninput = f.onchange = function () { r.n = f.value === 'Select drug' ? '' : f.value; save(); };
    g.oninput = function () { r.m = g.value.replace(/\D/g, ''); g.value = r.m; save(); };
    if (i) w.children[2].onclick = function () { list.splice(i, 1); save(); render(); };
    h.appendChild(w);
  });
}
function render() {
  var d = peek(cur), isToday = cur === todayKey();
  $('dl').innerHTML = fmtKey(cur) + '<small>' + (isToday ? 'Today' : 'Past day, tap to go to today') + '</small>';
  $('next').style.visibility = cur >= todayKey() ? 'hidden' : 'visible';
  $('ctr').hidden = isToday;
  $('wk').value = d.wk; $('bd').value = d.bd; $('hs').textContent = sleepText(cur);
  ['c1', 'c2', 'c3'].forEach(function (k) {
    var a = d[k];
    $(k + 'v').textContent = k === 'c3' ? a.length * 10 + ' mg' : a.length;
    $(k + 't').textContent = a.length ? 'Latest ' + latest(a) : 'No entries yet';
  });
  $('rn').classList.toggle('on', d.rnone);
  document.querySelectorAll('[data-k]').forEach(function (e) { setChips(e, d[e.dataset.k]); });
  $('pn').value = d.pn;
  rows('pk', d.pk, true);
  $('pkn').classList.toggle('on', d.pknone); $('pkw').classList.toggle('off', d.pknone);
  $('ex').value = d.ex;
  $('exn').classList.toggle('on', d.exnone); $('exw').classList.toggle('off', d.exnone);
  rows('om', d.om, false);
  $('omn').classList.toggle('on', d.omnone); $('omw').classList.toggle('off', d.omnone);
  $('nt').value = d.nt;
  var la = lastAlcKey(cur);
  $('ld').textContent = 'Last consumed alcohol on: ' + (la ? fmtKey(la) : 'no entries yet');
  renderBackup();
}
function daysSinceBackup() {
  if (!state.lastBackup) return null;
  return Math.floor((Date.now() - state.lastBackup) / 86400000);
}
function hasEntries() { return Object.keys(state.days).length > 0; }
function renderBackup() {
  var n = daysSinceBackup(), t;
  if (n === null) t = 'Last backup: never';
  else if (n === 0) t = 'Last backup: today';
  else t = 'Last backup: ' + n + ' day' + (n === 1 ? '' : 's') + ' ago';
  $('lb').textContent = t;
  var w = $('warn');
  var overdue = hasEntries() && (n === null || n >= 7);
  w.hidden = !overdue;
  if (overdue) w.textContent = n === null ? 'You have entries but no backup yet. Tap Back up at the bottom.' : 'Your last backup was ' + n + ' days ago. Tap Back up at the bottom.';
}

/* ---------- actions ---------- */
function toast(msg) {
  var t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(function () { t.hidden = true; }, 3500);
}
function nowClock() { return hhmm(Date.now()); }
function go(n) { cur = addDays(cur, n); render(); }
$('prev').onclick = function () { go(-1); };
$('next').onclick = function () { if (cur < todayKey()) go(1); };
$('dl').onclick = function () { cur = todayKey(); render(); };
$('wk').oninput = function () { D().wk = this.value; save(); $('hs').textContent = sleepText(cur); };
$('bd').oninput = function () { D().bd = this.value; save(); $('hs').textContent = sleepText(cur); };
$('wkn').onclick = function () { D().wk = nowClock(); save(); render(); };
$('bdn').onclick = function () { D().bd = nowClock(); save(); render(); };
$('wkr').onclick = function () { D().wk = ''; save(); render(); };
$('bdr').onclick = function () { D().bd = ''; save(); render(); };

document.querySelectorAll('[data-p]').forEach(function (b) {
  b.onclick = function () {
    var d = D(), k = b.dataset.p, ms;
    if (cur === todayKey()) ms = Date.now();
    else ms = tsFor(cur, $('ct').value || '12:00');
    d[k].push(ms); d[k].sort(function (x, y) { return x - y; });
    if (k === 'c3') d.rnone = false;
    save(); render();
  };
});
document.querySelectorAll('[data-u]').forEach(function (b) {
  b.onclick = function () { var d = D(); d[b.dataset.u].pop(); save(); render(); };
});
$('rn').onclick = function () { var d = D(); d.rnone = !d.rnone; if (d.rnone) d.c3 = []; save(); render(); };

document.querySelectorAll('[data-k]').forEach(function (e) {
  var bs = e.querySelectorAll('button');
  bs.forEach(function (b, i) {
    b.onclick = function () { var d = D(), k = e.dataset.k; d[k] = d[k] === i ? null : i; save(); render(); };
  });
});
$('pn').oninput = function () { D().pn = this.value; save(); };
$('ex').oninput = function () { D().ex = this.value; save(); };
$('nt').oninput = function () { D().nt = this.value; save(); };
$('pkn').onclick = function () { var d = D(); d.pknone = !d.pknone; save(); render(); };
$('exn').onclick = function () { var d = D(); d.exnone = !d.exnone; save(); render(); };
$('omn').onclick = function () { var d = D(); d.omnone = !d.omnone; save(); render(); };
$('pka').onclick = function () { D().pk.push({ n: '', m: '' }); save(); render(); };
$('oma').onclick = function () { D().om.push({ n: '', m: '' }); save(); render(); };

/* ---------- export, backup, restore ---------- */
function meds(list, none) {
  if (none) return 'none';
  return list.filter(function (r) { return r.n; }).map(function (r) { return r.n + (r.m ? ' ' + r.m + 'mg' : ''); }).join('; ');
}
function isBlank(d) { return JSON.stringify(d) === JSON.stringify(blank()); }
function dayKeys() { return Object.keys(state.days).filter(function (k) { return !isBlank(state.days[k]); }).sort(); }
var HEAD = ['date', 'woke_up', 'went_to_bed', 'hours_slept', 'cigarettes', 'coffee', 'ritalin_mg', 'hip_pain', 'back_pain', 'pain_note', 'painkillers', 'exercise', 'anxiety', 'drank_alcohol', 'other_meds', 'notes'];
function dailyRows() {
  return dayKeys().map(function (k) {
    var d = state.days[k];
    return [k, d.wk, d.bd, sleepCsv(k), d.c1.length, d.c2.length, d.rnone ? 'none' : d.c3.length * 10,
      d.hip == null ? '' : PAIN[d.hip], d.back == null ? '' : PAIN[d.back], d.pn,
      meds(d.pk, d.pknone), d.exnone ? 'rest day' : d.ex,
      d.anx == null ? '' : ANX[d.anx], d.alc == null ? '' : (d.alc === 0 ? 'yes' : 'no'),
      meds(d.om, d.omnone), d.nt];
  });
}
function q(s) { s = String(s == null ? '' : s); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function csvText() {
  return [HEAD].concat(dailyRows()).map(function (r) { return r.map(q).join(','); }).join('\r\n');
}
function download(name, blob) {
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
$('exp').onclick = function () {
  if (!dayKeys().length) { toast('Nothing to export yet.'); return; }
  download('health-journal-' + todayKey() + '.csv', new Blob(['\ufeff' + csvText()], { type: 'text/csv;charset=utf-8' }));
  toast('CSV saved to your Downloads folder.');
};
$('bk').onclick = function () {
  if (!window.XLSX) { toast('Backup tool did not load. Check your connection and reopen the app.'); return; }
  if (!dayKeys().length) { toast('Nothing to back up yet.'); return; }
  var XL = window.XLSX, wb = XL.utils.book_new();
  XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([HEAD].concat(dailyRows())), 'Daily');
  var ts = [['date', 'item', 'time']];
  dayKeys().forEach(function (k) {
    [['c1', 'cigarette'], ['c2', 'coffee'], ['c3', 'ritalin 10 mg']].forEach(function (p) {
      state.days[k][p[0]].forEach(function (ms) { ts.push([k, p[1], hhmm(ms)]); });
    });
  });
  XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet(ts), 'Timestamps');
  var json = JSON.stringify(state.days), chunks = [['app_data_v1 (do not edit this sheet)']];
  for (var i = 0; i < json.length; i += 30000) chunks.push([json.slice(i, i + 30000)]);
  XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet(chunks), 'App data');
  var out = XL.write(wb, { bookType: 'xlsx', type: 'array' });
  download('health-journal-backup-' + todayKey() + '.xlsx', new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  state.lastBackup = Date.now(); save(); renderBackup();
  toast('Backup saved to your Downloads folder. Copy it somewhere safe too.');
};
$('rs').onclick = function () { $('rf').value = ''; $('rf').click(); };
$('rf').onchange = function () {
  var f = this.files && this.files[0];
  if (!f) return;
  var r = new FileReader();
  r.onload = function () {
    try {
      var wb = window.XLSX.read(r.result, { type: 'array' });
      var sh = wb.Sheets['App data'];
      if (!sh) throw new Error('missing');
      var aoa = window.XLSX.utils.sheet_to_json(sh, { header: 1 });
      var json = aoa.slice(1).map(function (x) { return x[0] == null ? '' : String(x[0]); }).join('');
      var days = JSON.parse(json);
      var n = Object.keys(days).length;
      if (!window.confirm('Restore ' + n + ' days from this file? This replaces everything now in the app.')) return;
      state.days = days; state.lastBackup = Date.now(); save(); cur = todayKey(); render();
      toast('Restored ' + n + ' days.');
    } catch (e) {
      toast('That file is not a backup from this app.');
    }
  };
  r.readAsArrayBuffer(f);
};

/* ---------- start ---------- */
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') {
    var t = todayKey();
    if (cur === loadedToday && t !== loadedToday) cur = t;
    loadedToday = t;
    render();
  }
});
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
}
window.__hj = { state: function () { return state; }, render: render };
render();
})();
