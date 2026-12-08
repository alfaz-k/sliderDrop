const ADMIN = document.body.dataset.admin === '1';
const $ = (id) => document.getElementById(id);
const grid = $('grid'), empty = $('empty'), countEl = $('count'), searchEl = $('search');
const viewer = $('viewer'), frame = $('frame'), loader = $('loader'), stage = $('stage');

let files = [];
let current = null;
let viewerMode = 'office'; // 'office' | 'google'
let unlocked = false;

const COLORS = [
  ['#2f4bff', '#7b5cff'], ['#0f9d8a', '#3bc9a8'], ['#e5484d', '#ff8a5c'],
  ['#7c3aed', '#c05cff'], ['#0b7285', '#3b9bd1'], ['#c2410c', '#f59e0b']
];

/* ---------- helpers ---------- */
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const ext = (n) => (n.split('.').pop() || '').toUpperCase();
const cleanName = (n) => n.replace(/\.[^.]+$/, '');
const KEY = ADMIN ? 'ad_pw' : 'view_pw';
const getPw = () => sessionStorage.getItem(KEY) || '';
function fmtSize(b) {
  if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + ' KB';
  return (b / 1024 / 1024).toFixed(1) + ' MB';
}
function fmtDate(d) {
  return new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

/* ---------- library ---------- */
function showSkeleton() {
  grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
  empty.hidden = true;
}

async function load() {
  showSkeleton();
  try {
    const res = await fetch('/api/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: getPw() }),
      cache: 'no-store'
    });
    const data = await res.json();
    if (res.status === 401) { sessionStorage.removeItem(KEY); setUnlocked(false); return; }
    if (!res.ok) throw new Error(data.error || 'Could not load files');
    files = data.files;
    render();
  } catch (e) {
    grid.innerHTML = '';
    empty.hidden = false;
    $('emptyTitle').textContent = 'Could not load files';
    $('emptyText').textContent = e.message + '. Check that the Blob store is connected to this project.';
  }
}

function render() {
  const q = searchEl.value.trim().toLowerCase();
  const list = files.filter((f) => f.name.toLowerCase().includes(q));
  countEl.textContent = files.length;
  grid.innerHTML = '';

  if (!list.length) {
    empty.hidden = false;
    $('emptyTitle').textContent = files.length ? 'No match found' : 'No presentations yet';
    $('emptyText').textContent = files.length
      ? 'Try a different name.'
      : ADMIN ? 'Unlock the page and upload the first file.' : 'Files will show up here as soon as they are uploaded.';
    return;
  }
  empty.hidden = true;

  list.forEach((f, i) => {
    const [c1, c2] = COLORS[hash(f.name) % COLORS.length];
    const card = document.createElement('article');
    card.className = 'file';
    card.style.setProperty('--i', Math.min(i, 8));

    const thumb = document.createElement('button');
    thumb.className = 'thumb';
    thumb.type = 'button';
    thumb.style.setProperty('--c1', c1);
    thumb.style.setProperty('--c2', c2);
    thumb.setAttribute('aria-label', 'Open ' + f.name);
    thumb.innerHTML =
      '<span class="ext"></span><span class="play"><span><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg></span></span>';
    thumb.querySelector('.ext').textContent = ext(f.name);
    thumb.addEventListener('click', () => openViewer(f));

    const body = document.createElement('div');
    body.className = 'file-body';
    const name = document.createElement('div');
    name.className = 'file-name';
    name.textContent = cleanName(f.name);
    const meta = document.createElement('div');
    meta.className = 'file-meta';
    meta.textContent = fmtSize(f.size) + ' • ' + fmtDate(f.uploadedAt);

    const actions = document.createElement('div');
    actions.className = 'file-actions';
    const view = document.createElement('button');
    view.className = 'btn btn-primary btn-sm';
    view.type = 'button';
    view.textContent = 'View';
    view.addEventListener('click', () => openViewer(f));
    const dl = document.createElement('a');
    dl.className = 'btn btn-ghost btn-sm';
    dl.href = f.downloadUrl || f.url + '?download=1';
    dl.textContent = 'Download';
    actions.append(view, dl);

    if (ADMIN && unlocked) {
      const del = document.createElement('button');
      del.className = 'btn btn-ghost btn-danger btn-sm';
      del.type = 'button';
      del.textContent = 'Delete';
      del.addEventListener('click', () => removeFile(f));
      actions.append(del);
    }

    body.append(name, meta, actions);
    card.append(thumb, body);
    grid.append(card);
  });
}

searchEl.addEventListener('input', render);

/* ---------- viewer ---------- */
function viewerSrc(f) {
  if (/\.pdf$/i.test(f.name)) return f.url;
  const enc = encodeURIComponent(f.url);
  return viewerMode === 'office'
    ? 'https://view.officeapps.live.com/op/embed.aspx?src=' + enc
    : 'https://docs.google.com/gview?embedded=true&url=' + enc;
}

function loadFrame() {
  loader.classList.remove('done');
  frame.src = viewerSrc(current);
}
frame.addEventListener('load', () => loader.classList.add('done'));

function openViewer(f) {
  current = f;
  viewerMode = 'office';
  $('viewerTitle').textContent = f.name;
  $('viewerDownload').href = f.downloadUrl || f.url + '?download=1';
  $('switchViewer').hidden = /\.pdf$/i.test(f.name);
  viewer.hidden = false;
  document.body.style.overflow = 'hidden';
  loadFrame();
}

function closeViewer() {
  viewer.hidden = true;
  frame.src = 'about:blank';
  document.body.style.overflow = '';
}

viewer.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeViewer(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !viewer.hidden && !document.fullscreenElement) closeViewer(); });

$('switchViewer').addEventListener('click', () => {
  viewerMode = viewerMode === 'office' ? 'google' : 'office';
  toast('Using ' + (viewerMode === 'office' ? 'Microsoft' : 'Google') + ' viewer');
  loadFrame();
});

$('slideshowBtn').addEventListener('click', async () => {
  try {
    await stage.requestFullscreen();
    toast('Slideshow mode. Press Esc to exit.');
  } catch {
    toast('Fullscreen is not supported on this device');
  }
});

/* ---------- password gate (both pages) + admin tools ---------- */
async function checkPassword(pw) {
  try {
    const res = await fetch(ADMIN ? '/api/auth' : '/api/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw })
    });
    return res.ok;
  } catch {
    return false;
  }
}

function setUnlocked(on) {
  unlocked = on;
  $('gate').hidden = on;
  $('library').hidden = !on;
  $('lockBtn').hidden = !on;
  if (ADMIN) $('adminPanel').hidden = !on;
  if (on) {
    load();
  } else {
    files = [];
    grid.innerHTML = '';
    if (!viewer.hidden) closeViewer();
  }
}

async function removeFile(f) {
  if (!confirm('Delete "' + f.name + '"?')) return;
  try {
    const res = await fetch('/api/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: f.url, password: getPw() })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    toast('File deleted');
    load();
  } catch (e) {
    toast(e.message || 'Could not delete');
  }
}

async function uploadOne(file) {
  const queue = $('queue');
  const li = document.createElement('li');
  li.innerHTML = '<span class="q-name"></span><span class="q-state">Waiting</span><div class="bar"><i></i></div>';
  li.querySelector('.q-name').textContent = file.name;
  queue.prepend(li);
  const state = li.querySelector('.q-state'), bar = li.querySelector('.bar i');

  if (!/\.(pptx?|ppsx?|pdf)$/i.test(file.name)) {
    state.textContent = 'Not a presentation file';
    state.classList.add('err');
    return;
  }

  try {
    state.textContent = 'Uploading 0%';
    const { upload } = await import('https://esm.sh/@vercel/blob@1/client');
    await upload('ppt/' + file.name, file, {
      access: 'public',
      handleUploadUrl: '/api/upload',
      clientPayload: getPw(),
      multipart: file.size > 20 * 1024 * 1024,
      onUploadProgress: ({ percentage }) => {
        bar.style.width = percentage + '%';
        state.textContent = 'Uploading ' + Math.round(percentage) + '%';
      }
    });
    bar.style.width = '100%';
    state.textContent = 'Uploaded';
    state.classList.add('done');
  } catch (e) {
    state.textContent = e.message || 'Upload failed';
    state.classList.add('err');
  }
}

function initGate() {
  const form = $('gateForm'), pwEl = $('pw'), err = $('gateError'), btn = $('gateBtn');
  const label = btn.textContent;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Checking...';
    const ok = await checkPassword(pwEl.value);
    btn.disabled = false;
    btn.textContent = label;
    if (ok) {
      sessionStorage.setItem(KEY, pwEl.value);
      pwEl.value = '';
      setUnlocked(true);
    } else {
      err.textContent = 'Wrong password. Try again.';
      form.classList.remove('shake');
      void form.offsetWidth;
      form.classList.add('shake');
      pwEl.select();
    }
  });

  $('lockBtn').addEventListener('click', () => {
    sessionStorage.removeItem(KEY);
    setUnlocked(false);
  });

  // Stay unlocked after a refresh in the same tab
  const saved = getPw();
  if (saved) checkPassword(saved).then((ok) => { if (ok) setUnlocked(true); else sessionStorage.removeItem(KEY); });
}

function initUpload() {
  const drop = $('drop'), fileInput = $('fileInput');
  drop.addEventListener('click', () => fileInput.click());
  drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => handleFiles(e.dataTransfer.files));
  fileInput.addEventListener('change', () => { handleFiles(fileInput.files); fileInput.value = ''; });

  async function handleFiles(list) {
    for (const file of list) await uploadOne(file);
    load();
  }
}

initGate();
if (ADMIN) initUpload();
