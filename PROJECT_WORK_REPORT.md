# Rifat — Project Work Report

**Project Name:** Rifat (Excel Data Editor)
**Type:** Single-page web application
**Date of Report:** 2026-04-20

---

## 1. What This Project Is

Rifat is a **browser-based Excel/Spreadsheet editor** built with React. It lets a user:

1. Upload an Excel or CSV file (`.xlsx`, `.xls`, `.csv`).
2. View and edit the data in a clean, searchable table.
3. Add or delete rows and columns.
4. Download the edited result as an Excel file or as JSON.

Everything runs **entirely in the browser** — there is no backend, no database, and no server. Files never leave the user's machine.

---

## 2. Technology Stack

### Frontend
- **React 19.2.4** — UI framework
- **React Router DOM 7.14.1** — page routing (`/` and `/edit`)
- **Tailwind CSS 4.2.2** (via `@tailwindcss/vite`) — styling
- **XLSX 0.18.5** (SheetJS) — parses and writes Excel files

### Build & Tooling
- **Vite 8.0.4** — dev server and production bundler
- **@vitejs/plugin-react 6.0.1** — React + JSX support (uses Oxc)
- **ESLint 9.39.4** + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh`
- **ES Modules** (`"type": "module"`)
- No TypeScript — pure JavaScript / JSX

---

## 3. Work Completed — Feature by Feature

### 3.1 Project Setup
- Initialized with Vite + React template.
- Installed Tailwind CSS v4 via the official Vite plugin.
- Configured ESLint with flat-config format.
- Added React Router for client-side navigation.
- Set up `.gitignore`, `README.md`, and base `index.html`.

### 3.2 Global State Management (`src/context/DataContext.jsx`)
Implemented a React Context provider that holds the whole workbook in memory and exposes the following operations:

| Function | Purpose |
|---|---|
| `loadWorkbook(data, names, name)` | Load a parsed Excel file into state |
| `updateCell(sheet, row, col, value)` | Edit a single cell |
| `addRow(sheet)` | Append an empty row with all existing columns |
| `deleteRow(sheet, rowIndex)` | Remove a specific row |
| `addColumn(sheet, colName)` | Add a new column across all rows |
| `deleteColumn(sheet, colName)` | Remove a column across all rows |
| `reset()` | Clear everything and return to the upload page |

State is immutable on every update (uses spread + map/filter patterns), which keeps React re-renders predictable.

### 3.3 Upload Page (`src/pages/UploadPage.jsx`)
- **Drag-and-drop** file dropzone *and* click-to-select fallback.
- Uses the browser `FileReader` API to read the file as an `ArrayBuffer`.
- Parses the workbook with `XLSX.read(data, { type: 'array' })`.
- Converts every sheet into a JSON array (`XLSX.utils.sheet_to_json`) with empty-cell default values (`defval: ''`).
- Pushes the parsed data into `DataContext` and navigates to `/edit`.
- Shows a loading state (`⏳`) while parsing.
- Displays an inline error message if the file cannot be parsed or read.
- Styled with a dark purple gradient background and a gradient headline.

### 3.4 Edit Page (`src/pages/EditPage.jsx`)
This is where most of the work lives. Features:

**Header bar**
- Project title + current filename.
- Three action buttons: **Excel Download**, **JSON Download**, **New File** (reset).

**Multi-sheet support**
- If the uploaded file has more than one sheet, tabs appear for each sheet with a row-count badge.
- Clicking a tab switches the active sheet.

**Toolbar**
- Global search input — filters rows by checking every cell value (case-insensitive).
- "New column name" input + **+ Column** button (also submits on Enter). Prevents duplicate column names with an alert.
- **+ Row** button to append an empty row.

**Data table**
- Sticky header row that stays visible while scrolling.
- Row numbers shown in the first column.
- Each cell is an editable `<input>` that writes straight through to `DataContext` via `updateCell`.
- Hover over a column header to reveal a delete (✕) button with a confirm dialog.
- A trash icon at the end of each row deletes that row.
- Scrollable area sized to the viewport (`max-h-[calc(100vh-280px)]`).
- Footer shows `{filtered} of {total} rows` and total column count.

**Empty state**
- If the sheet has zero rows, a friendly placeholder appears prompting the user to click **+ Row**.

**Safety guards**
- If a user navigates directly to `/edit` without uploading a file first, they are redirected back to `/`.

### 3.5 Download Functionality
- **Excel Export** — Rebuilds an XLSX workbook from the in-memory sheets using `XLSX.utils.json_to_sheet` and `book_append_sheet`, then calls `XLSX.writeFile` to trigger a download. Output filename is `<original>-edited.xlsx`.
- **JSON Export** — Serialises the whole workbook (all sheets) to pretty-printed JSON, creates a `Blob`, and downloads it as `<original>-edited.json`.

### 3.6 UI / Visual Design
- Dark theme: gradient from `slate-900` through `purple-950` back to `slate-900`.
- Gradient headings (purple → pink).
- Glass-morphic panels (`bg-white/5` + borders).
- Hover and focus states on every interactive element.
- Responsive layout with `flex-wrap` so buttons and toolbar reflow on narrow screens.
- Bilingual text: the UI uses Banglish (Bengali written in Latin script) — *"Excel upload koren, data edit koren…"*.

### 3.7 Build / Production
- `dist/` directory is present, meaning a production build has already been generated via `npm run build`.
- Scripts available in `package.json`:
  - `npm run dev` — start the dev server (HMR)
  - `npm run build` — production build
  - `npm run lint` — run ESLint
  - `npm run preview` — preview the production build locally

---

## 4. Project File Structure

```
Rifat/
├── index.html                    # HTML entry
├── package.json                  # Dependencies + scripts
├── vite.config.js                # Vite + React + Tailwind config
├── eslint.config.js              # ESLint flat config
├── .gitignore
├── README.md
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── main.jsx                  # React DOM mount
│   ├── App.jsx                   # Router + DataProvider
│   ├── index.css                 # Tailwind import
│   ├── assets/                   # Images (hero.png, logos)
│   ├── context/
│   │   └── DataContext.jsx       # Global state
│   └── pages/
│       ├── UploadPage.jsx        # File upload screen
│       └── EditPage.jsx          # Data editing screen
└── dist/                         # Production build output
```

---

## 5. What Is NOT Done (Known Limitations)

These are things that would typically be added in a production version but are **currently missing**:

1. **No Undo / Redo** — edits are immediate; a mis-click cannot be reverted.
2. **No async file parsing** — very large Excel files (10k+ rows) can freeze the UI because `XLSX.read` runs on the main thread. No Web Worker, no progress bar.
3. **Search is not debounced** — filtering runs on every keystroke; noticeable lag on large sheets.
4. **No input validation** — column names accept any string, including empty-after-trim duplicates or unusual characters (beyond the duplicate check).
5. **Native `alert()` / `confirm()` dialogs** — functional but dated; no toast or modal system.
6. **No persistence** — refreshing the page loses all work (no `localStorage`, no auto-save).
7. **No TypeScript** — no static type safety.
8. **No unit or integration tests** — no Jest/Vitest/Playwright suite.
9. **No CI/CD configuration** — no GitHub Actions or similar.
10. **Minimal README** — still shows the default Vite template text, not a project-specific description.

---

## 6. Security & Privacy Notes

- **No network calls** — the app works fully offline after load.
- **No hardcoded secrets / API keys.**
- **No `eval`, no `dangerouslySetInnerHTML`.**
- Files stay on the user's device.
- Tailwind and XLSX are both trusted, widely-used libraries.
- Overall risk surface is very low because there is no backend.

---

## 7. How to Run the Project

```bash
# Install dependencies (first time only)
npm install

# Start dev server
npm run dev
# → http://localhost:5173

# Production build
npm run build

# Preview the production build
npm run preview

# Lint
npm run lint
```

---

## 8. Summary

In short, the project is a **working, single-purpose Excel editor** with a polished dark-themed UI, proper component separation, clean state management through React Context, and functional import / edit / export flows for `.xlsx`, `.xls`, `.csv`, and JSON. The core user journey — **upload → edit → download** — is complete and usable. What remains is primarily production-hardening: testing, performance work for large files, undo history, persistence, and a more robust UX layer around dialogs and errors.
