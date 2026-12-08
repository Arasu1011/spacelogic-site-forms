/* =========================================================
   PRINT LAYOUT — rebuilds the paper forms (A4) from the
   filled-in data. Used for "Save PDF" and for the PDF copy
   stored in Google Drive.
   ========================================================= */

const PRINT_CSS = `
@page { size: A4; margin: 12mm; }
.ps-page { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #000;
           page-break-after: always; }
.ps-page:last-child { page-break-after: auto; }
.ps-brand { text-align: right; font-size: 22px; font-weight: bold; letter-spacing: -0.5px; margin-bottom: 6px; }
.ps-title { border: 1px solid #000; text-align: center; font-weight: bold; font-size: 14px; padding: 6px; margin-bottom: 8px; }
.ps-subtitle { font-weight: bold; margin: 6px 0; }
.ps-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
.ps-table td, .ps-table th { border: 1px solid #000; padding: 3px 5px; vertical-align: middle; }
.ps-table th { background: #e6e6e6; font-weight: bold; }
.ps-c { text-align: center; }
.ps-mark { text-align: center; font-weight: bold; width: 34px; }
.ps-no { width: 34px; text-align: center; }
.ps-line { height: 17px; }
.ps-sig { height: 30px; max-width: 140px; }
.ps-fill { font-weight: bold; color: #0b2a6f; }
.ps-foot { width: 100%; margin-top: 10px; font-size: 10px; }
.ps-foot td { border: none; padding: 0; }
.ps-signoff td { border: none; padding: 6px 4px; }
.ps-uline { border-bottom: 1px solid #000; display: inline-block; min-width: 170px; }
`;

/* Wraps the sheet in a full HTML page (sent to Google to make the PDF) */
function fullHtmlDocument(bodyHtml) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${PRINT_CSS}</style></head><body>${bodyHtml}</body></html>`;
}

function markFor(status) {
  if (status === 'yes') return '&#10003;';
  if (status === 'na') return 'NA';
  return '';
}

function sigImg(dataUrl) {
  return dataUrl ? `<img class="ps-sig" src="${dataUrl}" alt="signature">` : '';
}

function pageFooter(docCode, pageNo, totalPages) {
  return `<table class="ps-foot"><tr>
    <td>${docCode}</td><td style="text-align:right">Page ${pageNo} of ${totalPages}</td>
  </tr></table>`;
}

function splitIntoChunks(list, size) {
  const chunks = [];
  for (let i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
  return chunks.length ? chunks : [[]];
}

/* ---------- Toolbox Briefing (page 1) + Attendance (page 2+) ---------- */
function buildToolboxSheet(d) {
  const esc = escapeHtml;
  const ROWS_PER_ATTENDANCE_PAGE = 25;
  const POINT_LINES = 16;

  const workers = d.attendance.filter((w) => w.name.trim());
  const attendancePages = splitIntoChunks(workers, ROWS_PER_ATTENDANCE_PAGE);
  const totalPages = 1 + attendancePages.length;

  const subjectRows = d.subjects.map((s) => {
    const extra = s.no === d.subjects.length && d.othersText ? `: <span class="ps-fill">${esc(d.othersText)}</span>` : '';
    return `<tr><td class="ps-no">${s.no}</td><td>${esc(s.text)}${extra}</td><td class="ps-mark">${markFor(s.status)}</td></tr>`;
  }).join('');

  const points = d.points.filter((p) => p.trim());
  let pointRows = '';
  for (let i = 0; i < Math.max(POINT_LINES, points.length); i++) {
    const p = points[i];
    pointRows += `<tr><td class="ps-line">${p ? '&#9733; <span class="ps-fill">' + esc(p) + '</span>' : '&nbsp;'}</td></tr>`;
  }

  const page1 = `
  <div class="ps-page">
    <div class="ps-brand">SPACElogic</div>
    <div class="ps-title">TOOLBOX BRIEFING / MEETING</div>
    <table class="ps-table">
      <tr><td style="width:62%">Project : <span class="ps-fill">${esc(d.project)}</span></td>
          <td>Company: <span class="ps-fill">${esc(d.company)}</span></td></tr>
      <tr><td>Conducted by : <span class="ps-fill">${esc(d.conductedBy)}</span></td>
          <td>Time Started: <span class="ps-fill">${formatTime(d.timeStarted)}</span><br>
              Time Ended: <span class="ps-fill">${formatTime(d.timeEnded)}</span></td></tr>
      <tr><td>Signature: ${sigImg(d.conductorSignature)}</td>
          <td>Date: <span class="ps-fill">${formatDate(d.date)}</span></td></tr>
    </table>
    <table class="ps-table">
      <tr><th class="ps-no">S/No.</th>
          <th>Subjects<br><span style="font-weight:normal">(Safety topics discussed today include safety reminders, precautions, safety observations, hazards &amp; were understood by all)</span></th>
          <th class="ps-mark">&#10003; / NA</th></tr>
      ${subjectRows}
    </table>
    <table class="ps-table">
      <tr><th style="text-align:left">Elaborated on point (s) :</th></tr>
      ${pointRows}
    </table>
    ${pageFooter(TOOLBOX_DOC_CODE, 1, totalPages)}
  </div>`;

  const otherPages = attendancePages.map((chunk, pageIndex) => {
    let rows = '';
    for (let i = 0; i < ROWS_PER_ATTENDANCE_PAGE; i++) {
      const w = chunk[i];
      const no = pageIndex * ROWS_PER_ATTENDANCE_PAGE + i + 1;
      rows += `<tr style="height:30px"><td class="ps-no">${no}</td>
        <td><span class="ps-fill">${w ? esc(w.name) : ''}</span></td>
        <td><span class="ps-fill">${w ? esc(w.idNo) : ''}</span></td>
        <td class="ps-c">${w ? sigImg(w.signature) : ''}</td></tr>`;
    }
    return `
    <div class="ps-page">
      <div class="ps-brand">SPACElogic</div>
      <div class="ps-subtitle">ATTENDANCE RECORD &nbsp; <span style="font-weight:normal">(${formatDate(d.date)})</span></div>
      <table class="ps-table">
        <tr><th class="ps-no">S/No.</th><th>Name of Site Staff</th><th style="width:24%">NRIC/WP/PP No.</th><th style="width:22%">Signature</th></tr>
        ${rows}
      </table>
      ${pageFooter(TOOLBOX_DOC_CODE, pageIndex + 2, totalPages)}
    </div>`;
  }).join('');

  return page1 + otherPages;
}

/* ---------- Daily EHS Inspection Checklist (2 pages) ---------- */
function buildEhsSheet(d) {
  const esc = escapeHtml;
  const ITEMS_ON_PAGE_1 = 27; // same split as the paper form

  const row = (it) => {
    const extra = it.no === d.items.length && d.othersText ? ` <span class="ps-fill">${esc(d.othersText)}</span>` : '';
    const tick = (v) => (it.answer === v ? '&#10003;' : '');
    return `<tr><td class="ps-no">${it.no}</td><td>${esc(it.text)}${extra}</td>
      <td class="ps-mark">${tick('yes')}</td><td class="ps-mark">${tick('no')}</td><td class="ps-mark">${tick('na')}</td>
      <td style="width:22%"><span class="ps-fill">${esc(it.comment)}</span></td></tr>`;
  };

  const head = `<tr><th class="ps-no">S/N</th><th>Observation</th><th class="ps-mark">Yes</th><th class="ps-mark">No</th><th class="ps-mark">NA</th><th>Comments / Remarks</th></tr>`;

  const person = (label, p) => `
    <p class="ps-subtitle" style="margin-top:18px">${label}</p>
    <table class="ps-signoff">
      <tr><td>Name &amp; Signature: <span class="ps-uline"><span class="ps-fill">${esc(p.name)}</span> ${sigImg(p.signature)}</span></td>
          <td>Designation: <span class="ps-uline ps-fill">${esc(p.designation)}</span></td></tr>
      <tr><td colspan="2">Date: <span class="ps-uline ps-fill">${formatDate(p.date)}</span></td></tr>
    </table>`;

  return `
  <div class="ps-page">
    <div class="ps-brand">SPACElogic</div>
    <div class="ps-title">Daily EHS Inspection Checklist</div>
    <table class="ps-table">
      <tr><td>Project: <span class="ps-fill">${esc(d.project)}</span></td>
          <td style="width:30%">Date: <span class="ps-fill">${formatDate(d.date)}</span></td></tr>
    </table>
    <table class="ps-table">${head}${d.items.slice(0, ITEMS_ON_PAGE_1).map(row).join('')}</table>
    ${pageFooter(EHS_DOC_CODE, 1, 2)}
  </div>
  <div class="ps-page">
    <div class="ps-brand">SPACElogic</div>
    <table class="ps-table">${head}${d.items.slice(ITEMS_ON_PAGE_1).map(row).join('')}</table>
    ${person('Prepared By (Site Sup / WSHC)', d.preparedBy)}
    ${person('Acknowledged By (Project Manager / QEHS)', d.acknowledgedBy)}
    ${pageFooter(EHS_DOC_CODE, 2, 2)}
  </div>`;
}
