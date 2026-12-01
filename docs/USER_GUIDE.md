# just_bi user guide

just_bi turns CSV files into interactive reports, much like Power BI. You load data, join tables, write formulas, then lay out pages of charts, tables and slicers. You can share those pages as PDFs or as a standalone web page.

All the screenshots use the built-in sample project, which has fictional law-firm fees. Open it any time from **File → Sample project**.

**Contents**

1. [Installing](#1-installing)
2. [The screen](#2-the-screen)
3. [Loading data](#3-loading-data)
4. [Joining tables](#4-joining-tables)
5. [Measures and calculated columns](#5-measures-and-calculated-columns)
6. [Building a report page](#6-building-a-report-page)
7. [Visual and slicer types](#7-visual-and-slicer-types)
8. [Tooltips](#8-tooltips)
9. [Reading and sharing a report](#9-reading-and-sharing-a-report)
10. [Printing and PDFs](#10-printing-and-pdfs)
11. [Security](#11-security)
12. [Saving your work](#12-saving-your-work)
13. [Keyboard shortcuts](#13-keyboard-shortcuts)
14. [Limits and tips](#14-limits-and-tips)

---

## 1. Installing

**Windows app (recommended)**

1. Open the [latest release](https://github.com/uknsaunders/Gridline-bi/releases/latest).
2. Download one of these:
   - `just_bi-Setup-<version>.exe` installs just_bi with Start menu and desktop shortcuts.
   - `just_bi-<version>-portable.exe` runs without installing.
3. The app isn't code-signed yet, so Windows may show "Windows protected your PC". Click **More info → Run anyway**.

**In a browser:** download [`just_bi.html`](../just_bi.html) and double-click it. It runs in Edge or Chrome. Everything works except native save dialogs and direct PDF export; use **Print → Save as PDF** instead.

The sample project opens the first time. After that, just_bi reopens wherever you left off.

---

## 2. The screen

![The main window, numbered](images/01-main-window-labelled.png)

| | Part | What it's for |
|---|---|---|
| 1 | **Ribbon tabs** | Groups of commands: File, Home, Insert, Format, Model, View, Security, Publish. |
| 2 | **Ribbon commands** | The commands for the selected tab, grouped with a label underneath. |
| 3 | **View rail** | Switches between the Report, Model, Security and Publish views. |
| 4 | **Workspace** | The grey area. Report pages sit on it as white canvases. |
| 5 | **Page tabs** | One tab per report page. |
| 6 | **PDF icons** | Save this page, or every page, as a PDF. |
| 7 | **Status bar** | What's selected, its size and position, autosave status and zoom. |
| 8 | **Project name and View as** | Rename the project, or see the report as another user (see [Security](#11-security)). |

Each ribbon tab looks like this. This is **Insert**:

![The Insert ribbon](images/02-ribbon-insert.png)

---

## 3. Loading data

1. Click **Model** on the view rail, or **Model → Import CSV**.
2. Choose one or more CSV files, or drag them onto the window from File Explorer.
3. Each file becomes a table named after the file. `Fees.csv` becomes the `Fees` table.

just_bi handles the awkward parts of real-world CSVs:

- Comma, semicolon, tab and pipe separators are detected automatically.
- UK dates (`28/11/2026`) and amounts like `£1,234.50` or `(500)` are converted.
- Files saved from Excel as plain "CSV (Comma delimited)" keep their £ signs.
- Codes with leading zeros, such as `007`, stay as text.

**Refreshing data:** import a file with the same name as an existing table. The data is replaced, and your joins, formulas and report pages stay as they are.

**Column types:** the **Tables and column types** section on the Model view lists every column. Change a column between text, number and date there if the guess was wrong. You can also rename, preview or delete a table.

**Date table:** as soon as any table has a date column, just_bi builds a `Date` table and joins it for you. It has Year, Quarter, Month, MonthNo, YearMonth and Weekday columns. Time formulas such as "same period last year" use it.

---

## 4. Joining tables

The Model view shows your tables as cards, with a line for each join.

![The model diagram](images/03-model-diagram.png)

- **Move a table:** drag its header.
- **Create a join:** drag a column from one table onto the matching column in another. The join editor opens.
- **Edit a join:** click its line.
- **Tidy up:** **Model → Auto arrange** lays the tables out again.
- **Suggestions:** below the diagram, just_bi suggests joins where column names match and one side is unique. Click **Add**, or **Add all**.

Every join has a **many** side (for example, each fee row) and a **one** side (for example, each client). Filters flow from the one side to the many side. If you pick a client in a slicer, you see that client's fees.

### Joining on more than one column

Sometimes no single column is unique, but a combination is. Day and Week together might identify a shift, for example. Add more column pairs to the join and just_bi matches them as one combined key: Day 7 + Week 41 becomes `7-41`. That's the same as SQL's `ON a.Day = b.Day AND a.Week = b.Week`.

![Join editor showing a two-column join](images/04-join-editor.png)

The join editor shows:

- **One side key:** whether it's unique. You can only save the join when it is.
- **Many side rows matched:** the share of rows that find a partner. Well under 100% usually means a data problem.
- **Example keys** and the **SQL equivalent**.

Use **+ Add column pair** to add another pair, and **Swap direction** if the sides are the wrong way round. If you drag a second column between two tables that are already joined, the pair is added to the existing join.

In the sample, `Fees` joins `RateCard` on **Year + Practice**. The repo also includes `samples/Rota.csv` and `samples/Output.csv` so you can try a Day + Week join yourself.

---

## 5. Measures and calculated columns

**Measures** are calculations that respond to filters, such as total fees, margin % or fees last year. They're worked out again for every bar, card and table cell, using whatever slicers and cross-filters apply.

![Editing a measure](images/05-measure-editor.png)

To create one:

1. Choose **Model → New measure**.
2. Type the formula. The chips below the box insert functions, measures and columns for you.
3. Check the live result underneath, set the format (currency, number, decimal or %) and the decimal places.
4. Click **Save**.

Some examples from the sample:

```
Total Fees    = SUM(Fees[Fee])
Margin %      = DIVIDE([Margin], [Total Fees])
Fees PY       = CALCULATE([Total Fees], SAMEPERIODLASTYEAR(Date[Date]))
Fees YTD      = CALCULATE([Total Fees], DATESYTD(Date[Date]))
Share of Fees = DIVIDE([Total Fees], CALCULATE([Total Fees], ALL(Clients)))
Large Matters = CALCULATE(COUNTROWS(Fees), Fees[Size] = "Large")
```

**Calculated columns** are worked out once per row when data loads, so you can use them in slicers, axes and joins. Create one with **Model → New column**. Use `[Column]` for the same table and `RELATED(Table[Column])` to reach the one side of a join. RELATED works across multi-column joins too.

```
Fees[Size]        = IF([Fee] >= 5000, "Large", "Standard")
Fees[Practice]    = RELATED(Services[Practice])
Fees[RateCardFee] = [Hours] * RELATED(RateCard[TargetRate])
```

| Kind | Functions |
|---|---|
| Aggregation | `SUM` `AVERAGE` `MIN` `MAX` `COUNT` `DISTINCTCOUNT` `COUNTROWS` |
| Filters | `CALCULATE` with `Table[Col] = "x"`, `Table[Col] IN {..}`, `ALL(Table)`, `ALL(Table[Col])` |
| Time | `SAMEPERIODLASTYEAR(Date[Date])`, `DATESYTD(Date[Date])` |
| Logic and maths | `DIVIDE` `IF` `AND` `OR` `NOT` `ISBLANK` `COALESCE` `ROUND` `ABS` and `+ - * / & = <> < > <= >= && \|\|` |
| Text and dates (columns) | `RELATED` `YEAR` `MONTH` `LEFT` `UPPER` `LOWER` |

---

## 6. Building a report page

Click **Home → Edit report**, or insert anything from **Insert**. The page switches to the fixed design canvas, and the **pane** opens on the right.

![Editing a page, with the Build tab](images/06-edit-build.png)

**Adding a visual:** click a type on the **Insert** ribbon. It's placed in free space on the page.

**Moving and resizing:**

- Drag a visual to move it. Drag its handles to resize it.
- The badge shows its size in pixels.
- Visuals snap to the grid and to other visuals' edges and centres; pink guide lines show what they've lined up with.
- Hold **Alt** while dragging to place a visual freely.

![Dragging, with alignment guides](images/08-drag-guides.png)

**Build tab:** choose what the visual shows:

- the axis or category field
- the legend (splits bars into series, stacked or side by side)
- values (click measures in order; the numbers show the order)
- sorting and Top N
- tooltip, drill-through and slicer style, depending on the visual

The icon grid at the top of the pane changes the selected visual into another type.

**Format tab:** everything about how it looks:

- title (text, size, colour, alignment, background)
- background colour and transparency, border, rounded corners, shadow, padding
- font, size and colour
- data colours, data labels, axes and gridlines, legend position
- display units (thousands, millions) and decimal places
- table styling and conditional formatting (data bars, colour scale, up/down arrows)
- size and position, phone width, and bring to front or send to back

![The Format tab](images/07-format-pane.png)

Use **Format → Copy format / Paste format** to give one visual another's styling.

**Page settings:** click empty canvas so nothing is selected. The pane then shows:

- the page name and canvas size (16:9, 4:3, tall, long scroll, Letter, A4 or custom)
- page background
- whether the page is hidden (drill-through) or a tooltip page
- the **report theme**: five presets, or your own palette, fonts, currency and default visual styling

**Pages:** **Home → New page** or **Duplicate page**. Use the page pane to move or delete pages.

**Phone layout:** **View → Phone layout** previews how the page stacks on a phone. Set each visual's phone width (1 to 4 columns) in **Format → Size and position**.

**Undo:** **Home → Undo / Redo**, or Ctrl+Z and Ctrl+Y.

---

## 7. Visual and slicer types

![A page using KPI, gauge, multi-row card, waterfall, combo and matrix visuals](images/14-partner-pack.png)

| Group | Visuals |
|---|---|
| Cards | **Card** (with optional ▲/▼ comparison), **multi-row card**, **KPI** (value against target, with a trend line), **gauge** (with a target marker) |
| Charts | **Bar** and **column** (clustered or stacked, with a legend), **line**, **area** (stacked or not), **line and column** combo (optional second axis) |
| More charts | **Pie / donut**, **treemap**, **funnel**, **waterfall**, **scatter** (optional bubble size) |
| Tables | **Table** (drill-through, CSV export) and **matrix** (rows × columns with totals). Both have conditional formatting. |
| Elements | **Text box** (`#` headings, `**bold**`, and `[Measure name]` for live values), **image**, **shape** |

**Slicers** filter the whole page. Set the style on the Build tab:

- **Buttons:** one button per value.
- **Dropdown:** multi-select tick boxes in a dropdown.
- **List:** tick boxes with a search box.
- **Between:** a number or date range.
- **Relative date:** last 7, 30 or 90 days, last 3, 6 or 12 months, this or last month, this quarter, year to date, this or last year.
- **Search:** finds rows containing your text.

You can also make a slicer **single select**, hide its "All" option, or **sync** it across pages (every slicer on the same field then shares its selection).

![A dropdown slicer](images/13-slicer-dropdown.png)

![Table with data bars, scatter and treemap](images/15-client-detail.png)

---

## 8. Tooltips

Hover over any bar, point, slice or table row and a tooltip shows its values:

![Default tooltip](images/11-tooltip-default.png)

### Report page tooltips

You can make a tooltip show a small set of visuals instead. All of these live on **one hidden Tooltips page**, divided into named **blocks**:

![The Tooltips page with three blocks](images/09-tooltip-page.png)

1. **Insert → Tooltip page** creates the page, or takes you to it if it already exists.
2. **Insert → Tooltip block** adds a dashed frame. Name it on the Build tab, for example "Practice detail".
3. Add visuals and drag them inside the frame. Moving the frame moves everything inside it.
4. Go back to a report page, select a visual, and set **Build → Tooltip** to your block.

Hovering that visual now shows the block. It's filtered to the item under the mouse, plus whatever the page's slicers are set to:

![A block tooltip filtered to Funds](images/10-tooltip-block.png)

The sample's three blocks are already wired up:

- **Practice detail** on the donut and the waterfall
- **Month detail** on the monthly line chart
- **Client snapshot** on the client table and the scatter

---

## 9. Reading and sharing a report

**Reading view** is the report when you're not editing. By default it uses **Spread to fill**, so pages stretch to cover the window like a web page. To use a fixed size instead, choose **View → Fit to page**, **Fit to width** or a percentage.

**Interacting:**

- Click a bar, slice, point or matrix row to **cross-filter** the page. Click it again, or **Clear**, to undo.
- On the Client detail page, click a client's name to **drill through** to its profile page.
- **Home → Reset filters** clears every slicer and cross-filter.

**Visual menu:** hover a visual and click **⋯** in its corner.

![The visual menu](images/12-visual-menu.png)

- **Copy as image:** paste it into an email, Word or PowerPoint.
- **Copy data:** paste it straight into Excel.
- **Export as PDF:** a one-page PDF of that visual.
- **Export data as CSV**

**Published view:** **Home → Published view** shows only the page and a slim tab bar, like a web page with no menus. Press **Esc** to go back.

![Published view](images/16-published-view.png)

**Export web page:** **File → Export web page** (or **Publish → Export web page**) saves the report as a single `.html` file that opens straight into published view. Anyone can open it in a browser without installing anything.

> **Who is it for?** The file is made for whoever is selected in **View as**.
> - Choose a user and only the rows, columns and pages that user can see are written into the file.
> - Choose **Author (you)** and it contains *all* the data, so share it with care.

---

## 10. Printing and PDFs

The quickest way is with the two icons at the bottom right of the tab bar:

![PDF icons](images/17-tab-bar-icons.png)

- **Page icon:** this page as a PDF.
- **Pages icon:** every page as one PDF.
- **Corners icon** (published view only): leaves published view.

The tab bar never appears in the PDF. In the Windows app you choose where to save it. In a browser, choose **Save as PDF** in the print dialog.

For more control, use **Home → Print layout**:

![Print layout](images/18-print-layout.png)

- **Paginated:** tables flow onto as many sheets as they need, with headings repeated.
- **As on screen:** each page is scaled to fit one sheet.
- Choose A4 or Letter, portrait or landscape, and this page or all pages.
- Each sheet's header shows the slicer choices; the footer shows the date and page numbers.
- Click **Print…** or, in the Windows app, **Export PDF**.

---

## 11. Security

just_bi models the security a shared report needs. Open **Security** on the view rail.

1. **Security column:** the column row security filters on, for example `Clients[Region]`. It must be on the "one" side of a join.
2. **Users and groups:** add people and groups, and tick who belongs where.
3. **Access mapping table:** which values each group may see, for example Jersey Office → Jersey.
4. **Roles:** each role sets:
   - **rows:** all rows, rows from the mapping table, or fixed values
   - **pages** the role can open
   - **hidden columns**

   Someone in several roles gets everything those roles allow combined.

![Roles](images/19-security-roles.png)

**Test it:** pick a person in **View as** (top right) to see exactly what they would see.

![Viewing as Tom: Jersey rows only, Margin hidden, no Partner pack page](images/20-view-as.png)

The **Publish** view simulates secure publishing. The data is split on the security column into separate encrypted files, one key each, and every user is given a keyring of the files they may open. Nothing is uploaded yet; it shows how sharing would work.

---

## 12. Saving your work

- **Autosave:** your work is saved automatically and reopens next time. The status bar shows "Autosaved".
- **File → Save** writes a `.justbi` project file. It holds your data, model, pages and settings in one file you can back up, email or open on another PC. In the Windows app, double-clicking a `.justbi` file opens it.
- **File → Open** opens a project. Older `.gridline` files still open.
- **File → New** starts an empty project. **File → Sample project** reloads the demo.

---

## 13. Keyboard shortcuts

| Keys | Action |
|---|---|
| Ctrl+S / Ctrl+Shift+S | Save / Save as |
| Ctrl+O | Open |
| Ctrl+I | Import CSV (Windows app) |
| Ctrl+P / Ctrl+Shift+P | Print / Export PDF (Windows app) |
| Ctrl+Z / Ctrl+Y | Undo / Redo |
| Arrow keys | Nudge the selected visual 1px (Shift = 10px) |
| Delete | Delete the selected visual |
| Ctrl+D | Duplicate the selected visual |
| Ctrl+C / Ctrl+V | Copy / paste a visual |
| Alt while dragging | Place freely without snapping |
| Esc | Deselect, close a menu, or leave published view |
| Ctrl+1 … Ctrl+4 | Report, Model, Security or Publish view (Windows app) |

---

## 14. Limits and tips

- Formulas run inside just_bi itself, which is comfortable up to tens of thousands of rows. Very large files will be slower; a faster engine (DuckDB) is planned.
- Each pair of tables can have one join, and filters flow one way (one → many).
- Autosave lives on that computer. Keep a saved `.justbi` file of anything important.
- If a visual says **No access for your role**, the person in **View as** can't see a column it uses.
- If a join won't save, the "one" side isn't unique. Add another column pair, or swap the direction.
