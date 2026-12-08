/* =========================================================
   SHARED HELPERS used by both forms.
   Sections: helpers · storage · toast · signature pad ·
             print · submit to Google
   ========================================================= */

/* ---------- Small helpers ---------- */
function $(selector, root = document) {
  return root.querySelector(selector);
}

function escapeHtml(value) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (c) => map[c]);
}

function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

function nowHHMM() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// "2026-12-08" -> "08.12.2026"
function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

// "14:05" -> "2:05 pm"
function formatTime(hhmm) {
  if (!hhmm) return '';
  let [h, m] = hhmm.split(':').map(Number);
  const ampm = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
}

function makeButton(label, className = 'btn', onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = label;
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

/* ---------- Local storage (drafts stay on the phone) ---------- */
const Store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('Could not save draft on this device:', e);
    }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  },
};

/* ---------- Toast message at the bottom of the screen ---------- */
function toast(message, type = 'info') {
  let box = $('#toast');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toast';
    document.body.appendChild(box);
  }
  box.textContent = message;
  box.className = `toast show ${type}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (box.className = 'toast'), 4000);
}

/* ---------- Signature pad (pop-up box to sign with a finger) ---------- */
const SignatureModal = (() => {
  let modal, canvas, ctx, titleEl, resolveFn;
  let drawing = false;
  let hasInk = false;
  let last = null;

  function build() {
    modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal-box">
        <h3 class="modal-title"></h3>
        <canvas width="600" height="240"></canvas>
        <p class="hint">Sign inside the box with your finger</p>
        <div class="modal-actions">
          <button type="button" class="btn" data-act="clear">Clear</button>
          <button type="button" class="btn" data-act="cancel">Cancel</button>
          <button type="button" class="btn primary" data-act="save">Save</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    canvas = modal.querySelector('canvas');
    titleEl = modal.querySelector('.modal-title');
    ctx = canvas.getContext('2d');

    canvas.addEventListener('pointerdown', (e) => {
      drawing = true;
      last = pointerPos(e);
      canvas.setPointerCapture(e.pointerId);
      drawLine(last, { x: last.x + 0.1, y: last.y + 0.1 });
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = pointerPos(e);
      drawLine(last, p);
      last = p;
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) =>
      canvas.addEventListener(ev, () => (drawing = false))
    );

    modal.addEventListener('click', (e) => {
      const act = e.target.dataset.act;
      if (act === 'clear') clear();
      if (act === 'cancel') close(null);
      if (act === 'save') {
        if (!hasInk) return toast('Please sign first', 'error');
        close(canvas.toDataURL('image/png'));
      }
    });
  }

  // Convert screen position to canvas position (canvas is scaled by CSS)
  function pointerPos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * canvas.width) / r.width,
      y: ((e.clientY - r.top) * canvas.height) / r.height,
    };
  }

  function drawLine(a, b) {
    ctx.strokeStyle = '#0b2a6f';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    hasInk = true;
  }

  function clear() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasInk = false;
  }

  function close(result) {
    modal.classList.remove('open');
    if (resolveFn) resolveFn(result);
    resolveFn = null;
  }

  // Opens the pad. Returns a Promise with the signature image (or null if cancelled).
  function open(title) {
    if (!modal) build();
    titleEl.textContent = title;
    clear();
    modal.classList.add('open');
    return new Promise((resolve) => (resolveFn = resolve));
  }

  return { open };
})();

/* Builds a "Tap to sign" box. Shows the signature once signed. */
function signatureSlot({ title, value, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'sig-slot';

  async function sign() {
    const t = typeof title === 'function' ? title() : title;
    const img = await SignatureModal.open(t);
    if (img) {
      onChange(img);
      render(img);
    }
  }

  function render(current) {
    wrap.innerHTML = '';
    if (current) {
      const img = new Image();
      img.src = current;
      img.alt = 'Signature';
      wrap.append(img, makeButton('Re-sign', 'btn small', sign),
        makeButton('Remove', 'btn small ghost', () => { onChange(''); render(''); }));
    } else {
      wrap.append(makeButton('✍  Tap to sign', 'btn sig-btn', sign));
    }
  }

  render(value);
  return wrap;
}

/* ---------- On-page dialogs (phone browsers often block confirm/prompt) ---------- */
function openDialog(message, { okLabel = 'OK', withInput = false, inputType = 'text' } = {}) {
  return new Promise((resolve) => {
    const m = document.createElement('div');
    m.className = 'modal open';
    m.innerHTML = `
      <div class="modal-box small">
        <p class="dialog-msg"></p>
        ${withInput ? `<input type="${inputType}" class="dialog-input" autocomplete="off">` : ''}
        <div class="modal-actions">
          <button type="button" class="btn" data-a="cancel">Cancel</button>
          <button type="button" class="btn primary" data-a="ok"></button>
        </div>
      </div>`;
    m.querySelector('.dialog-msg').textContent = message;
    m.querySelector('[data-a=ok]').textContent = okLabel;
    const input = m.querySelector('.dialog-input');
    m.addEventListener('click', (e) => {
      const a = e.target.dataset.a;
      if (!a) return;
      m.remove();
      if (withInput) resolve(a === 'ok' ? input.value.trim() : '');
      else resolve(a === 'ok');
    });
    document.body.append(m);
    if (input) input.focus();
  });
}
const askConfirm = (message, okLabel = 'Yes') => openDialog(message, { okLabel });
const askText = (message, inputType) => openDialog(message, { okLabel: 'OK', withInput: true, inputType });

/* ---------- PDF preview + Print / Save as PDF ---------- */
// allowPrint = false shows the layout only (no "Save PDF" button).
function printSheet(sheetHtml, allowPrint = true) {
  $('#print-area').innerHTML = sheetHtml;
  let bar = $('#preview-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'preview-bar';
    document.body.prepend(bar);
  }
  bar.innerHTML = '';
  bar.append(makeButton('‹ Back to form', 'btn', closePreview));
  if (allowPrint) {
    bar.append(makeButton('Print / Save PDF', 'btn primary', () => {
      try { window.print(); } catch (e) { toast('Printing is blocked here. Open the hosted site to save PDF.', 'error'); }
    }));
  } else {
    const note = document.createElement('span');
    note.className = 'preview-note';
    note.textContent = 'Preview only – PDF can be saved after Submit';
    bar.append(note);
  }
  document.body.classList.add('previewing');
  window.scrollTo(0, 0);
}

/* PDF is only allowed after Submit, so every PDF is also stored in Google Drive.
   Before online submit is set up (SUBMIT_URL empty), saving is allowed. */
const CAN_SAVE_BEFORE_SUBMIT = !CONFIG.SUBMIT_URL;

function closePreview() {
  document.body.classList.remove('previewing');
}

/* ---------- Submit to Google Sheet (via Apps Script) ---------- */
async function sendToServer(formType, data, sheetHtml) {
  if (!CONFIG.SUBMIT_URL) {
    throw new Error('Online submit is not set up yet (SUBMIT_URL in js/config.js is empty). Use "Save PDF" for now.');
  }

  let pin = Store.get('accessPin', '');
  if (!pin) {
    pin = await askText('Enter the site access PIN', 'password');
    if (!pin) throw new Error('PIN is needed to submit.');
  }

  const payload = { pin, formType, data, html: fullHtmlDocument(sheetHtml) };

  let response;
  try {
    // text/plain avoids a CORS pre-check that Google Apps Script does not support
    response = await fetch(CONFIG.SUBMIT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    throw new Error('Could not reach the server. Check internet and try again — your form is still saved on this phone.');
  }

  const result = await response.json().catch(() => ({ ok: false, error: 'Unexpected reply from server.' }));

  if (!result.ok) {
    if (result.error === 'WRONG_PIN') {
      Store.remove('accessPin');
      throw new Error('Wrong PIN. Tap Submit and try again.');
    }
    throw new Error(result.error || 'Submit failed.');
  }

  Store.set('accessPin', pin); // remember PIN on this phone
  return result;
}

/* Disable a button while something is running */
async function withBusy(button, busyText, task) {
  const original = button.textContent;
  button.disabled = true;
  button.textContent = busyText;
  try {
    return await task();
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}

/* Show a list of problems above the buttons */
function showErrors(list) {
  const box = $('#errors');
  if (!list.length) {
    box.hidden = true;
    return true;
  }
  box.innerHTML = '<b>Please fix these before submitting:</b><ul>' +
    list.map((e) => `<li>${escapeHtml(e)}</li>`).join('') + '</ul>';
  box.hidden = false;
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return false;
}

/* Wait until the user stops typing before saving the draft */
function debounce(fn, ms = 400) {
  let t = null;
  const run = () => { clearTimeout(t); t = null; fn(); };
  // If the page is closed before the timer fires, save straight away
  window.addEventListener('pagehide', () => { if (t) run(); });
  return () => {
    clearTimeout(t);
    t = setTimeout(run, ms);
  };
}

/* Inject the print styles once */
document.addEventListener('DOMContentLoaded', () => {
  const style = document.createElement('style');
  style.textContent = PRINT_CSS;
  document.head.appendChild(style);
});
