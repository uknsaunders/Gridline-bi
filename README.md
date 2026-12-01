# just_bi

**New here? Read the [user guide](docs/USER_GUIDE.md)**: a full walkthrough with screenshots.

Power BI-style reports built from CSV files. You can:

- load data and join tables, including joins on several columns
- write DAX-style measures
- lay out report pages by dragging visuals around, and format everything on them
- set row, page and column security
- print paginated reports to PDF

It runs as a **Windows desktop app**, or as a single HTML file in any browser.

## Get it on Windows

**Desktop app:** open the [Releases](../../releases) page, download `just_bi-Setup-<version>.exe` (installer) or `just_bi-<version>-portable.exe` (no install), and run it.
The app isn't code-signed yet, so Windows SmartScreen may say "Windows protected your PC". Choose **More info → Run anyway**.
Every push to `main` also builds the app: see the [Actions](../../actions) tab, open the latest **Windows app** run, and download `just_bi-windows`.

**In a browser:** download [`just_bi.html`](just_bi.html) and double-click it. Everything works except native file dialogs and direct PDF export. Use **Print → Save as PDF** instead.

Your work autosaves and reopens where you left off. **File → Save** writes a `.justbi` project file. In the desktop app, double-clicking a `.justbi` file opens it.

## Layout

- **Ribbon** (top, grey). The first row holds the command groups (File, Home, Insert, Format, Model, View, Security, Publish); the second row shows that group's commands.
- **View rail** (left): Report, Model, Security, Publish.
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
  - The sample project joins `Fees` to `RateCard` on Year + Practice. The `samples/Rota.csv` and `samples/Output.csv` files show a Day + Week join.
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
  - The sample has three blocks: Practice detail, Month detail and Client snapshot.
- **Export web page** (File or Publish): saves a standalone `.html` copy of the report that opens straight into published view.
  - It's exported for whoever is selected in **View as**.
  - For a user, only the rows and columns they're allowed to see go into the file, and only their pages.
  - For Author, it contains all the data.

## Printing

**Print layout** has two modes:

- **Paginated:** tables flow onto new sheets with headings repeated.
- **As on screen:** one sheet per page.

Choose A4 or Letter, portrait or landscape. Slicer choices print in each header. In the desktop app, **Export PDF** saves a PDF directly.

## Security (prototype)

- Set up users and groups, an access mapping table, and roles that control rows, pages and hidden columns.
- **View as** shows the report through any user's eyes.
- **Publish** simulates splitting the data into encrypted partitions with one key per file, and shows each user's keyring. Nothing is uploaded yet.

## Project layout

| Path | What it is |
|---|---|
| `app/` | The web app (HTML, CSS, JS modules). Open `app/index.html` directly while developing. |
| `desktop/` | Electron shell for Windows: native dialogs, PDF export, menus, `.justbi` file association. `npm start` runs it; `npm run dist` builds the installer. |
| `scripts/bundle.js` | Rebuilds `just_bi.html` (single file) from `app/`. |
| `.github/workflows/windows.yml` | Builds the Windows installer and portable exe. A `v*` tag attaches them to a release. |
| `samples/` | Example CSVs. |

## Limits

- Formulas run in JavaScript, which is fine for tens of thousands of rows. A DuckDB engine is the next step for big files.
- Each pair of tables can have one join, filtering one way (one → many).
