# just_bi

**New here? Read the [user guide](docs/USER_GUIDE.md)**: a full walkthrough with screenshots.

Power BI-style reports built from CSV files. You can:

- load data, clean it with recorded steps that replay on every refresh, and check its quality
- join tables, including joins on several columns
- write DAX-style measures
- build several reports over one dataset and gather them on a contents page
- lay out report pages by dragging visuals around, and format everything on them
- set row, page and column security
- publish reports, encrypted, to a shared folder or a just_bi server, where each person signs in and sees only their own data
- print paginated reports to PDF

It runs as a **Windows desktop app**, or as a single HTML file in any browser. The **server** (see [server/README.md](server/README.md)) runs on any host, with or without Docker.

## Get it on Windows

**Desktop app:** open the [Releases](../../releases) page, download `just_bi-Setup-<version>.exe` (installer) or `just_bi-<version>-portable.exe` (no install), and run it.
The app isn't code-signed yet, so Windows SmartScreen may say "Windows protected your PC". Choose **More info → Run anyway**.
Every push to `main` also builds the app: see the [Actions](../../actions) tab, open the latest **Windows app** run, and download `just_bi-windows`.

**In a browser:** download [`just_bi.html`](just_bi.html) and double-click it. Everything works except native file dialogs and direct PDF export. Use **Print → Save as PDF** instead.

Two made-up sample workspaces are under **File → Samples**: a law firm (fees, clients, offices, rate card) and a bike shop (sales, customers, regions, targets).

Your work autosaves and reopens where you left off. **File → Save** writes a `.justbi` project file. In the desktop app, double-clicking a `.justbi` file opens it.

## Layout

- **Sections** (left): Contents, Data, Model, Report, Security, Publish, which decide what you're working on.
- **Ribbon** (top, grey). The first row holds the tabs for the current section (File is always there; a report has Home, Insert, Format and View); the second row shows that tab's commands.
- **Workspace** (darker grey). Report pages sit on it as white canvases.
- **Format pane** (right, when editing): Build and Format tabs for the selected visual, or Page and Theme settings when nothing is selected.
- **Page tabs and status bar** (bottom).

## Data and joins

- On the **Model** view, drop CSV files onto the window or use **Import CSV**.
  - Comma, semicolon, tab and pipe separators are detected.
  - UK dates, `£1,234.50` amounts and Excel's Windows-1252 encoding are handled.
  - Importing a file with the same name as a table refreshes that table and keeps the model and report.
- The **model diagram** shows tables and their joins.
  - Drag a table by its header to move it.
  - Drag a column onto a column in another table to create a join.
  - Click a join line to edit it.
- **Multi-column joins.** Add more column pairs to a join and they match as one combined key. For example, `Output[Day + Week] → Rota[Day + Week]` matches `7-41` to `7-41`, like SQL `ON a.Day = b.Day AND a.Week = b.Week`.
  - The join editor shows whether the "one" side is unique, how many rows on the "many" side find a match, some example keys, and the SQL equivalent.
  - The law firm sample joins `Fees` to `RateCard` on Year + Practice. The `samples/Rota.csv` and `samples/Output.csv` files show a Day + Week join.
- A `Date` table is built automatically from your date columns.

## Formulas

| Kind | Functions |
|---|---|
| Aggregation | `SUM` `AVERAGE` `MIN` `MAX` `COUNT` `DISTINCTCOUNT` `COUNTROWS` |
| Filter context | `CALCULATE` with `Table[Col] = "x"`, `Table[Col] IN {..}`, `ALL(Table)`, `ALL(Table[Col])` |
| Time | `SAMEPERIODLASTYEAR(Date[Date])` `DATESYTD(Date[Date])` |
| Logic and maths | `DIVIDE` `IF` `AND` `OR` `NOT` `ISBLANK` `COALESCE` `ROUND` `ABS`, operators `+ - * / & = <> < > <= >= && \|\|` |
| Calculated columns | `RELATED` (works across multi-column joins) `YEAR` `MONTH` `LEFT` `UPPER` `LOWER`, and `[Column]` |

## Visuals

- **Cards:** card, multi-row card, KPI (target and trend line), gauge.
- **Charts:** bar and column (clustered or stacked, with a legend), line, area (stacked or not), line-and-column combo (second axis), pie/donut, treemap, funnel, waterfall, scatter (bubble size).
- **Tables:** table (drill-through, CSV export) and matrix (rows × columns, subtotals).
  - Both have conditional formatting: data bars, a colour scale, or up/down arrows.
- **Other:** text box (headings, **bold**, `[Measure]` live values), image, shape.
- **Slicers:** buttons, multi-select dropdown, tick-box list with search, between (number or date range), relative date (last 30 days, year to date, last year, and so on), search box.
  - Single or multi select, and they can be synced across pages.

Click a bar, column, slice or matrix row to cross-filter the page.

## Editing a page

- Press **Edit report**, or insert anything from **Insert**.
- **Drag** a visual to move it. Use the **handles** to resize it.
- Visuals snap to the grid and to other visuals' edges and centres. Hold **Alt** while dragging to place freely.
- **Keyboard:**
  - Arrow keys nudge (Shift = 10px).
  - Delete removes.
  - Ctrl+D duplicates; Ctrl+C / Ctrl+V copy and paste.
  - Ctrl+Z / Ctrl+Y undo and redo.
- **Format** tab: title, background, transparency, border, corners, shadow, padding, font, data colours, data labels, axes, gridlines, legend, display units and decimals, plus settings specific to each visual type.
  - Use **Copy format / Paste format** to copy styling between visuals.
- **Page settings:** canvas size (16:9, 4:3, tall, Letter, A4 or custom) and background.
- **Themes:** Cobalt, Classic, Harbour, Midnight and Mono, or edit the palette, fonts, currency and default styling.
- **View → Phone layout** previews how the page stacks on a phone.

## Web view: tooltips, sharing and PDFs

These features work when you read a report, not while you're editing it.

- **Spread to fill** (View → Zoom; on by default): pages stretch to fill the window like a web page. Editing still uses the fixed canvas.
- **Published view** (Home → Published view): only the page, plus a slim tab bar at the bottom. No ribbon or other menus. Press Esc to leave.
- **PDF icons** at the bottom right of the tab bar:
  - Save this page as a PDF.
  - Save every page as one PDF.
  - The tab bar never appears in the PDF.
- **Visual menu:** hover a visual and click **⋯** to:
  - copy it as an image (paste into email, Word or PowerPoint)
  - copy its data (paste into Excel)
  - export it as a PDF
  - export its data as a CSV
- **Tooltips:** hovering any chart point, bar, slice or table row shows a tooltip with its values.
- **Tooltip page:** Insert → Tooltip page creates one hidden page for all your tooltips.
  - Use **Insert → Tooltip block** to add named frames to it, and put visuals inside each frame.
  - Moving a frame moves its contents.
  - On any visual, set **Build → Tooltip** to a block. Hovering then shows that block's visuals, filtered to the item under the mouse plus the page's filters.
  - The law firm sample has three blocks: Practice detail, Month detail and Client snapshot.
- **Export web page** (File or Publish): saves a standalone `.html` copy of the report that opens straight into published view.
  - It's exported for whoever is selected in **View as**.
  - For a user, only the rows and columns they're allowed to see go into the file, and only their pages.
  - For Author, it contains all the data.

## Printing

**Print layout** has two modes:

- **Paginated:** tables flow onto new sheets with headings repeated.
- **As on screen:** one sheet per page.

Choose A4 or Letter, portrait or landscape. Slicer choices print in each header. In the desktop app, **Export PDF** saves a PDF directly.

## Contents and data

- **Contents** is the front door: report tiles in named sections, with layout thumbnails, search, recently opened reports, and tiles that open one page with filters already set. **Edit contents** lets you drag tiles between sections. The home icon in a report's tab bar comes back here, and every page has its own `#/r/<report>/<page>` address.
- **Data** keeps your original CSV files and a list of **cleaning steps** (header row, remove rows/columns, rename, change type with the date order, trim, case, replace, map values, blank values, fill down, split, merge, unpivot, filter, remove duplicates) that replay on every refresh. The preview shows quality bars per column and the data at any step; **Profile** summarises each column.
- **Checks** (not blank, unique, in a list, pattern, range, orphans across a join, freshness, row-count change, control total) are warnings or blocking. They can quarantine failing rows. A refresh that fails a blocking check, or a step that no longer fits the file, keeps the last good data until you load it anyway.

## Security and publishing

- **Security:** users, groups, an access mapping table and roles. Each role sets rows (all, from the mapping table, or fixed values), pages and hidden columns. **View as** shows exactly what a person would see.
- **Publish** encrypts one dataset file and one file per report on your computer. Each part (shared tables, each security value, each restricted column, each page) has its own AES-256 key, and the keys are wrapped with each person's RSA public key according to their roles. The server stores the files but can't read them, and sends each person only the parts their keys open. Passwords never leave the person's device.
- **Server** ([server/README.md](server/README.md)): invitations, sign-in, versioning with rollback, a **Manage** page and an activity log. Embed the contents page or any report in SharePoint (Embed web part) or any web page.
- **Publish to a folder** needs no server: just_bi writes `index.html` (the contents page), a shortcut page per report and the encrypted data into any folder, such as a network share, a synced OneDrive/SharePoint folder or an intranet web folder. People open it from the path or address and sign in with their email and a sign-in code, or you can publish it open to anyone who can reach the folder.
- **Export web page** still makes a single file for one person, with no server needed.

## Project layout

| Path | What it is |
|---|---|
| `app/` | The web app (HTML, CSS, JS modules). Open `app/index.html` directly while developing. |
| `desktop/` | Electron shell for Windows: native dialogs, PDF export, menus, `.justbi` file association. `npm start` runs it; `npm run dist` builds the installer. |
| `scripts/bundle.js` | Rebuilds `just_bi.html` (single file) from `app/`. |
| `server/` | The just_bi server (Node, no dependencies). `Dockerfile` and `docker-compose.yml` (with HTTPS) are in the repo root. |
| `.github/workflows/windows.yml` | Builds the Windows installer and portable exe. A `v*` tag attaches them to a release. |
| `samples/` | Example CSVs. |

## Limits

- Formulas run in JavaScript, which is fine for tens of thousands of rows. A DuckDB engine is the next step for big files.
- Each pair of tables can have one join, filtering one way (one → many).
