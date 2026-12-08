/* =========================================================
   DAILY EHS INSPECTION CHECKLIST form
   All form values live in `state`, saved as a draft on the phone.
   ========================================================= */

const DRAFT_KEY = 'ehs.draft';

function blankPerson(remembered) {
  return { name: '', designation: '', date: todayISO(), signature: '', ...remembered };
}

function blankState() {
  return {
    project: CONFIG.DEFAULT_PROJECT,
    date: todayISO(),
    items: EHS_ITEMS.map((text, i) => ({ no: i + 1, text, answer: '', comment: '' })),
    othersText: '',
    preparedBy: blankPerson(Store.get('ehs.preparedBy', {})),
    acknowledgedBy: blankPerson({ date: '' }),
  };
}

function loadState() {
  const fresh = blankState();
  const saved = Store.get(DRAFT_KEY, null);
  if (!saved) return fresh;
  // Keep latest question wording; restore only answers/comments
  const items = fresh.items.map((it, i) => ({
    ...it,
    answer: saved.items?.[i]?.answer || '',
    comment: saved.items?.[i]?.comment || '',
  }));
  return { ...fresh, ...saved, items };
}

let state = loadState();
const saveDraft = debounce(() => Store.set(DRAFT_KEY, state));

/* ---------- Simple fields ---------- */
function bindFields() {
  document.querySelectorAll('[data-field]').forEach((input) => {
    const key = input.dataset.field;
    input.value = state[key] || '';
    input.oninput = () => { state[key] = input.value; saveDraft(); };
  });

  // data-person="preparedBy.name" -> state.preparedBy.name
  document.querySelectorAll('[data-person]').forEach((input) => {
    const [who, key] = input.dataset.person.split('.');
    input.value = state[who][key] || '';
    input.oninput = () => { state[who][key] = input.value; saveDraft(); };
  });

  mountSig('#preparedSig', 'preparedBy', 'Prepared by');
  mountSig('#ackSig', 'acknowledgedBy', 'Acknowledged by');
}

function mountSig(selector, who, label) {
  const box = $(selector);
  box.innerHTML = '';
  box.append(signatureSlot({
    title: () => `Signature – ${state[who].name || label}`,
    value: state[who].signature,
    onChange: (v) => { state[who].signature = v; saveDraft(); },
  }));
}

/* ---------- Checklist items ---------- */
function renderItems() {
  const box = $('#items');
  box.innerHTML = '';
  state.items.forEach((it) => {
    const row = document.createElement('div');
    row.className = 'check-row' + (it.answer ? ' done' : '') + (it.answer === 'no' ? ' bad' : '');
    row.innerHTML = `<span class="no">${it.no}</span><span class="txt">${escapeHtml(it.text)}</span>`;

    const seg = document.createElement('div');
    seg.className = 'seg';
    [['yes', 'Yes'], ['no', 'No'], ['na', 'NA']].forEach(([value, label]) => {
      seg.append(makeButton(label, 'seg-btn' + (it.answer === value ? ' on ' + value : ''), () => {
        it.answer = it.answer === value ? '' : value;
        saveDraft();
        renderItems();
      }));
    });
    row.append(seg);

    // Last item = "Others"
    if (it.no === state.items.length) {
      const other = document.createElement('input');
      other.className = 'full';
      other.placeholder = 'Specify other observation (optional)';
      other.value = state.othersText;
      other.oninput = () => { state.othersText = other.value; saveDraft(); };
      row.append(other);
    }

    const comment = document.createElement('input');
    comment.className = 'full comment';
    comment.placeholder = it.answer === 'no' ? 'Comment required – what is wrong / action taken' : 'Comments / remarks (optional)';
    comment.value = it.comment;
    comment.oninput = () => { it.comment = comment.value; saveDraft(); };
    row.append(comment);

    box.append(row);
  });
  const answered = state.items.filter((it) => it.answer).length;
  $('#progress').textContent = `${answered} / ${state.items.length} answered`;
}

/* ---------- Checks before submit ---------- */
function validate() {
  const errors = [];
  if (!state.project.trim()) errors.push('Project is empty.');
  if (!state.date) errors.push('Date is empty.');
  const missing = state.items.filter((it) => !it.answer).map((it) => it.no);
  if (missing.length) errors.push(`Answer item(s): ${missing.join(', ')}.`);
  state.items.filter((it) => it.answer === 'no' && !it.comment.trim())
    .forEach((it) => errors.push(`Item ${it.no} is "No" – add a comment.`));
  if (!state.preparedBy.name.trim()) errors.push('"Prepared by" name is empty.');
  if (!state.preparedBy.signature) errors.push('"Prepared by" signature is missing.');
  return errors;
}

/* ---------- Buttons ---------- */
$('#allYes').onclick = () => {
  state.items.forEach((it, i) => {
    if (!it.answer) it.answer = i === state.items.length - 1 ? 'na' : 'yes';
  });
  saveDraft();
  renderItems();
};

$('#btnPdf').onclick = () => printSheet(buildEhsSheet(state), CAN_SAVE_BEFORE_SUBMIT);

$('#btnSubmit').onclick = (e) => {
  if (!showErrors(validate())) return;
  const data = JSON.parse(JSON.stringify(state));
  const sheet = buildEhsSheet(data);
  withBusy(e.target, 'Submitting…', async () => {
    try {
      await sendToServer('ehs', data, sheet);
      Store.set('ehs.preparedBy', { name: data.preparedBy.name, designation: data.preparedBy.designation });
      Store.remove(DRAFT_KEY);
      showSuccess(sheet, data);
      state = blankState();
      renderAll();
    } catch (err) {
      toast(err.message, 'error');
    }
  });
};

$('#btnClear').onclick = async () => {
  if (!(await askConfirm('Clear the whole checklist? This cannot be undone.', 'Clear'))) return;
  Store.remove(DRAFT_KEY);
  state = blankState();
  renderAll();
  window.scrollTo(0, 0);
};

function showSuccess(sheet, data) {
  const box = $('#success');
  const noCount = data.items.filter((it) => it.answer === 'no').length;
  box.innerHTML = `<b>✓ Submitted</b> — EHS checklist ${formatDate(data.date)}${noCount ? ` (${noCount} item(s) marked No)` : ''}.`;
  box.append(makeButton('Save PDF copy', 'btn small', () => printSheet(sheet, true)));
  box.hidden = false;
  $('#errors').hidden = true;
  window.scrollTo(0, 0);
}

function renderAll() {
  bindFields();
  renderItems();
}

renderAll();
if (state.date !== todayISO()) toast(`Unsent checklist from ${formatDate(state.date)} loaded. Change the date if needed.`);
