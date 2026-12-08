/* =========================================================
   TOOLBOX BRIEFING / MEETING form
   All form values live in `state`. Every change is saved as
   a draft on the phone, so nothing is lost if the page closes.
   ========================================================= */

const DRAFT_KEY = 'toolbox.draft';
const LAST_KEY = 'toolbox.lastSubmitted';

function blankState() {
  return {
    project: CONFIG.DEFAULT_PROJECT,
    company: CONFIG.DEFAULT_COMPANY,
    conductedBy: Store.get('toolbox.conductedBy', ''),
    date: todayISO(),
    timeStarted: nowHHMM(),
    timeEnded: '',
    conductorSignature: '',
    subjects: TOOLBOX_SUBJECTS.map((text, i) => ({ no: i + 1, text, status: '' })),
    othersText: '',
    points: ['', '', '', '', ''],
    attendance: [{ name: '', idNo: '', signature: '' }],
  };
}

function loadState() {
  const fresh = blankState();
  const saved = Store.get(DRAFT_KEY, null);
  if (!saved) return fresh;
  // Keep the latest subject wording; only restore the ticks
  const subjects = fresh.subjects.map((s, i) => ({ ...s, status: saved.subjects?.[i]?.status || '' }));
  return { ...fresh, ...saved, subjects };
}

let state = loadState();
const saveDraft = debounce(() => Store.set(DRAFT_KEY, state));

/* ---------- Simple fields (project, date, times...) ---------- */
function bindFields() {
  document.querySelectorAll('[data-field]').forEach((input) => {
    const key = input.dataset.field;
    input.value = state[key] || '';
    input.oninput = () => {
      state[key] = input.value;
      saveDraft();
    };
  });
  document.querySelectorAll('[data-now]').forEach((btn) => {
    btn.onclick = () => {
      const key = btn.dataset.now;
      state[key] = nowHHMM();
      $(`[data-field="${key}"]`).value = state[key];
      saveDraft();
    };
  });
  const sigBox = $('#conductorSig');
  sigBox.innerHTML = '';
  sigBox.append(signatureSlot({
    title: () => `Signature – ${state.conductedBy || 'Conducted by'}`,
    value: state.conductorSignature,
    onChange: (v) => { state.conductorSignature = v; saveDraft(); },
  }));
}

/* ---------- Subjects ---------- */
function renderSubjects() {
  const box = $('#subjects');
  box.innerHTML = '';
  state.subjects.forEach((s) => {
    const row = document.createElement('div');
    row.className = 'check-row' + (s.status ? ' done' : '');
    row.innerHTML = `<span class="no">${s.no}</span><span class="txt">${escapeHtml(s.text)}</span>`;

    const seg = document.createElement('div');
    seg.className = 'seg';
    [['yes', '✓'], ['na', 'NA']].forEach(([value, label]) => {
      const b = makeButton(label, 'seg-btn' + (s.status === value ? ' on ' + value : ''), () => {
        s.status = s.status === value ? '' : value;
        saveDraft();
        renderSubjects();
      });
      seg.append(b);
    });
    row.append(seg);

    // Last item = "Others (Pls specify)"
    if (s.no === state.subjects.length) {
      const other = document.createElement('input');
      other.placeholder = 'Specify other topic (optional)';
      other.className = 'full';
      other.value = state.othersText;
      other.oninput = () => { state.othersText = other.value; saveDraft(); };
      row.append(other);
    }
    box.append(row);
  });
}

/* ---------- Elaborated points ---------- */
function renderPoints() {
  const box = $('#points');
  box.innerHTML = '';
  state.points.forEach((text, i) => {
    const row = document.createElement('div');
    row.className = 'list-row';
    const input = document.createElement('input');
    input.placeholder = `Point ${i + 1}`;
    input.value = text;
    input.oninput = () => { state.points[i] = input.value; saveDraft(); };
    row.append(input, makeButton('✕', 'btn small ghost', () => {
      state.points.splice(i, 1);
      saveDraft();
      renderPoints();
    }));
    box.append(row);
  });
}

/* ---------- Attendance ---------- */
function renderAttendance() {
  const box = $('#attendance');
  box.innerHTML = '';
  state.attendance.forEach((w, i) => {
    const card = document.createElement('div');
    card.className = 'worker' + (w.signature ? ' signed' : '');

    const head = document.createElement('div');
    head.className = 'worker-head';
    head.innerHTML = `<b>${i + 1}.</b>`;
    head.append(makeButton('Remove', 'btn small ghost', () => {
      state.attendance.splice(i, 1);
      saveDraft();
      renderAttendance();
    }));

    const name = document.createElement('input');
    name.placeholder = 'Name of site staff';
    name.value = w.name;
    name.oninput = () => { w.name = name.value; saveDraft(); };

    const idNo = document.createElement('input');
    idNo.placeholder = 'NRIC / WP / PP No. (last 4, e.g. 567A)';
    idNo.value = w.idNo;
    idNo.oninput = () => { w.idNo = idNo.value; saveDraft(); };

    const sig = signatureSlot({
      title: () => `Signature – ${w.name || 'Worker ' + (i + 1)}`,
      value: w.signature,
      onChange: (v) => { w.signature = v; saveDraft(); updateCount(); card.classList.toggle('signed', !!v); },
    });

    card.append(head, name, idNo, sig);
    box.append(card);
  });
  updateCount();
}

function updateCount() {
  const signed = state.attendance.filter((w) => w.signature).length;
  $('#attCount').textContent = `${signed} / ${state.attendance.length} signed`;
}

async function copyWorkersFromLast() {
  const last = Store.get(LAST_KEY, null);
  if (!last || !last.attendance?.length) return toast('No previous meeting saved on this phone yet.', 'error');
  const hasNames = state.attendance.some((w) => w.name.trim());
  if (hasNames && !(await askConfirm('Replace the current worker list?', 'Replace'))) return;
  state.attendance = last.attendance.map((w) => ({ name: w.name, idNo: w.idNo, signature: '' }));
  state.points = last.points?.length ? [...last.points] : state.points;
  saveDraft();
  renderAttendance();
  renderPoints();
  toast(`Copied ${state.attendance.length} workers and last points. Each worker must sign again.`);
}

/* ---------- Checks before submit ---------- */
function validate() {
  const errors = [];
  if (!state.project.trim()) errors.push('Project is empty.');
  if (!state.conductedBy.trim()) errors.push('"Conducted by" is empty.');
  if (!state.date) errors.push('Date is empty.');
  if (!state.timeStarted) errors.push('Time started is empty.');
  if (!state.conductorSignature) errors.push('Conducted-by signature is missing.');
  if (!state.subjects.some((s) => s.status === 'yes')) errors.push('Tick at least one subject discussed.');
  const workers = state.attendance.filter((w) => w.name.trim());
  if (!workers.length) errors.push('Add at least one worker in the attendance record.');
  workers.forEach((w) => { if (!w.signature) errors.push(`${w.name} has not signed.`); });
  return errors;
}

/* ---------- Buttons ---------- */
function cleanData() {
  return {
    ...state,
    points: state.points.filter((p) => p.trim()),
    attendance: state.attendance.filter((w) => w.name.trim()),
  };
}

$('#btnPdf').onclick = () => printSheet(buildToolboxSheet(cleanData()), CAN_SAVE_BEFORE_SUBMIT);

$('#btnSubmit').onclick = (e) => {
  if (!showErrors(validate())) return;
  const data = cleanData();
  const sheet = buildToolboxSheet(data);
  withBusy(e.target, 'Submitting…', async () => {
    try {
      await sendToServer('toolbox', data, sheet);
      Store.set(LAST_KEY, { attendance: data.attendance.map(({ name, idNo }) => ({ name, idNo })), points: data.points });
      Store.set('toolbox.conductedBy', data.conductedBy);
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
  if (!(await askConfirm('Clear the whole form? This cannot be undone.', 'Clear'))) return;
  Store.remove(DRAFT_KEY);
  state = blankState();
  renderAll();
  window.scrollTo(0, 0);
};

$('#tickAll').onclick = () => {
  state.subjects.forEach((s, i) => { if (!s.status) s.status = i === state.subjects.length - 1 ? 'na' : 'yes'; });
  saveDraft();
  renderSubjects();
};
$('#addPoint').onclick = () => { state.points.push(''); saveDraft(); renderPoints(); };
$('#addWorker').onclick = () => { state.attendance.push({ name: '', idNo: '', signature: '' }); saveDraft(); renderAttendance(); };
$('#copyWorkers').onclick = copyWorkersFromLast;

function showSuccess(sheet, data) {
  const box = $('#success');
  box.innerHTML = `<b>✓ Submitted</b> — Toolbox meeting ${formatDate(data.date)} (${data.attendance.length} workers).`;
  box.append(makeButton('Save PDF copy', 'btn small', () => printSheet(sheet, true)));
  box.hidden = false;
  $('#errors').hidden = true;
  window.scrollTo(0, 0);
}

function renderAll() {
  bindFields();
  renderSubjects();
  renderPoints();
  renderAttendance();
}

renderAll();
if (state.date !== todayISO()) toast(`Unsent form from ${formatDate(state.date)} loaded. Change the date if needed.`);
