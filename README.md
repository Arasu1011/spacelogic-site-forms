# SPACElogic Daily Site Forms

Online version of the paper forms:

- **Toolbox Briefing / Meeting** + Attendance Record (`IP-09-02:24-01`)
- **Daily EHS Inspection Checklist** (`IP-11-01:25-12`)

Supervisors fill the form on their phone, workers sign with a finger, and **Submit**
saves it to a Google Sheet plus a PDF (same layout as the paper form) in Google Drive.
**Preview** shows the paper layout anytime. The PDF can be saved only **after Submit**, so every
PDF is also stored in Google Drive. (Before online submit is set up, saving is allowed.)
A **daily summary email** at 6 pm (Singapore time) lists the day's submissions and warns if a form is missing.

---

## Files

| File | What it is |
|---|---|
| `index.html` | Home page with the two forms |
| `toolbox.html`, `js/toolbox.js` | Toolbox Briefing form |
| `ehs.html`, `js/ehs.js` | EHS Checklist form |
| `js/config.js` | **Settings** – default project, company, submit URL |
| `js/checklists.js` | The questions (edit here if the paper form changes) |
| `js/print.js` | Paper-style A4 layout for PDF |
| `js/common.js` | Shared code: signature pad, drafts, submit |
| `css/style.css` | Screen design |
| `google-apps-script/Code.gs` | Backend that saves to Google Sheet + Drive |

No build step, no libraries — plain HTML/CSS/JS.

---

## Step 1 — Set up Google Sheet saving (10 min, free)

1. Go to <https://sheets.new> and name the sheet **SPACElogic Site Forms**.
2. Menu **Extensions → Apps Script**. Delete the sample code, paste all of `google-apps-script/Code.gs`.
3. Change `ACCESS_PIN = '1234'` to your own PIN. Click **Save**.
4. ⚙ **Project Settings** → Time zone → **(GMT+08:00) Singapore**.
5. In the function dropdown choose **setup** → **Run** → allow the permissions
   (Advanced → Go to project → Allow). This creates the two tabs, the Drive folder,
   and turns on the daily summary email.
   To test the email now: choose **sendDailySummary** → **Run**.
6. **Deploy → New deployment** → type **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   → **Deploy** → copy the **Web app URL** (ends with `/exec`).
7. Open `js/config.js` and paste it: `SUBMIT_URL: 'https://script.google.com/macros/s/....../exec',`

> If you edit `Code.gs` later: **Deploy → Manage deployments → ✏ Edit → Version: New version → Deploy**
> (the URL stays the same).

## Step 2 — Put the website online (choose one)

### Option A: GitHub Pages
1. Create a new repository on GitHub, e.g. `spacelogic-site-forms`.
2. **Add file → Upload files** → drag in everything from this folder → Commit.
3. **Settings → Pages** → Source: *Deploy from a branch* → Branch `main` / `/ (root)` → Save.
4. After ~1 minute the site is at `https://<your-username>.github.io/spacelogic-site-forms/`.

### Option B: Render (free static site)
1. Push this folder to a GitHub repository (as above).
2. On <https://dashboard.render.com> → **New → Static Site** → pick the repo.
3. Build command: *(leave empty)* · Publish directory: `.` → **Create Static Site**.
   (Or use **New → Blueprint** — `render.yaml` is already included.)

## Step 3 — Use on site
- Send the link to supervisors on WhatsApp. On the phone: browser menu → **Add to Home Screen**.
- First submit asks for the PIN once; the phone remembers it.
- Forms auto-save on the phone while typing — closing the browser does not lose data.
- **Copy worker names from last meeting** fills yesterday's workers (they still sign fresh).
- **Tick all / Mark unanswered as Yes** speeds up the routine items.

## Where the records go
- Google Sheet tabs **Toolbox Meetings** and **EHS Inspections** — one row per submission.
- Google Drive → **SPACElogic Site Forms / Toolbox Meetings / 2026-12-08 0915 National Museum…**
  containing the PDF and each signature as an image. The PDF link is also in the sheet row.

## Daily summary email
- Sent every day at 6 pm Singapore time (3:30 pm India time) to `REPORT_EMAILS` in `Code.gs`
  (now: feliciasilviya@gmail.com).
- Subject shows the count, e.g. `Site Forms 2026-12-08 – Toolbox: 1, EHS: 0  ⚠ MISSING`.
- Body lists each submission with an **Open PDF** link and any EHS items marked **No**.
- Change the address or time: edit `REPORT_EMAILS` / `REPORT_HOUR` in `Code.gs`, then run **setup** again.

## Changing things
- Different project → `js/config.js` (`DEFAULT_PROJECT`).
- Question wording → `js/checklists.js`.
- PIN → `Code.gs` (`ACCESS_PIN`), then redeploy as a new version.

## Note on NRIC (Singapore PDPA)
PDPA guidance discourages collecting full NRIC numbers. The form suggests recording only the
**last 4 characters** (e.g. `567A`). Keep the Google Sheet/Drive shared only with people who need it.

## Troubleshooting
| Problem | Fix |
|---|---|
| "Online submit is not set up yet" | `SUBMIT_URL` in `js/config.js` is empty |
| "Wrong PIN" | PIN differs from `ACCESS_PIN` in Code.gs |
| "Could not reach the server" | No internet, or web app access is not set to **Anyone** |
| Changes to Code.gs not working | Redeploy as **New version** (Step 1 note) |
| No daily email | Run **setup** once (it creates the 6 pm trigger); check Spam folder |
| Errors in detail | Apps Script editor → **Executions** shows each run and its error |
