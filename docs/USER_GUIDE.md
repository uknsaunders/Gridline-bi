# just_bi user guide

just_bi turns CSV files into interactive reports, much like Power BI:

- load and clean your data
- join tables and write formulas
- lay out pages of charts, tables and slicers
- gather reports on a contents page
- publish them, encrypted, to a just_bi server, where each person signs in and sees only their own data

There are two sample workspaces, and everything in them is made up:

- **Law firm sample:** fees, clients, offices and a rate card. All the screenshots use this one.
- **Bike shop sample:** sales, customers, regions and targets.

Open either one from **File → Samples**.

**Contents**

1. [Installing](#1-installing)
2. [The screen](#2-the-screen)
3. [The contents page](#3-the-contents-page)
4. [Loading and cleaning data](#4-loading-and-cleaning-data)
5. [Joining tables](#5-joining-tables)
6. [Measures and calculated columns](#6-measures-and-calculated-columns)
7. [Building a report page](#7-building-a-report-page)
8. [Visual and slicer types](#8-visual-and-slicer-types)
9. [Tooltips](#9-tooltips)
10. [Reading and sharing a report](#10-reading-and-sharing-a-report)
11. [Printing and PDFs](#11-printing-and-pdfs)
12. [Security](#12-security)
13. [Publishing and sharing](#13-publishing-and-sharing)
14. [Saving your work](#14-saving-your-work)
15. [Keyboard shortcuts](#15-keyboard-shortcuts)
16. [Limits and tips](#16-limits-and-tips)

---

## 1. Installing

**Windows app (recommended)**

1. Open the [latest release](https://github.com/uknsaunders/Gridline-bi/releases/latest).
2. Download one of these:
   - `just_bi-Setup-<version>.exe` installs just_bi with Start menu and desktop shortcuts.
   - `just_bi-<version>-portable.exe` runs without installing.
3. The app isn't code-signed yet, so Windows may show "Windows protected your PC". Click **More info → Run anyway**.

**In a browser:** download [`just_bi.html`](../just_bi.html) and double-click it. It runs in Edge or Chrome. Everything works except native save dialogs and direct PDF export; use **Print → Save as PDF** instead.

The sample workspace opens the first time. After that, just_bi reopens wherever you left off.

To share reports with other people, you'll also need a **just_bi server** (see [Publishing](#13-publishing-and-sharing)).

---

## 2. The screen

![The main window, numbered](images/01-main-window-labelled.png)

The left-hand bar picks **what you're working on**. The ribbon at the top shows **what you can do** with it. **File** is always there.

| | Part | What it's for |
|---|---|---|
| 1 | **Ribbon tabs** | The tabs for the current section. A report has Home, Insert, Format and View; the other sections have one tab each. |
| 2 | **Ribbon commands** | The commands for the selected tab, grouped with a label underneath. |
| 3 | **Sections** | **Contents**, **Data**, **Model**, **Report**, **Security** and **Publish**, in the order you'd normally work. |
| 4 | **Workspace** | The grey area. Report pages sit on it as white canvases. |
| 5 | **Report and page tabs** | Choose the report (when there's more than one), then its pages. |
| 6 | **Tab bar icons** | Back to the contents page, and save this page or every page as a PDF. |
| 7 | **Status bar** | What's selected, its size and position, autosave status and zoom. |
| 8 | **Workspace name and View as** | Rename the workspace, or see everything as another user (see [Security](#12-security)). |

This is the **Insert** tab of a report:

![The Insert ribbon](images/02-ribbon-insert.png)

---

## 3. The contents page

A workspace can hold several reports. They all use the same data, joins and measures. The **contents page** is the front door: a tile for each report, grouped into sections you name.

![The contents page](images/22-contents.png)

- **Open a report:** click its tile. The thumbnail is a sketch of the page layout, not your data, so it's safe to show anyone.
- **Search:** type in the box to filter the tiles. Reports you opened recently appear at the top.
- **Links with filters:** a tile can open one page with filters already set, such as "Corporate clients this year".
- **Back to contents:** the home icon at the bottom right of every report's tab bar.
- **Web addresses:** every report page has its own address (`#/r/<report>/<page>`), so the browser's Back button works and you can bookmark a page.

### Editing the contents page

Choose **Contents → Edit contents**.

![Editing the contents page](images/23-contents-edit.png)

- **Move tiles:** drag them within a section or into another one.
- **New section:** add a heading for another group of tiles.
- **New report:** starts a new report and adds its tile.
- **Duplicate report:** copies the open report and its pages.
- **Add link:** adds a tile for the report page you're on, with its current slicer settings.

Select a tile to change its:

- title and description
- section
- report, and the page it opens at
- saved filters

You can also hide a tile, or rename and delete the report itself.

Viewers see only the tiles for reports and pages their roles allow.

---

## 4. Loading and cleaning data

Open **Data** on the left. Choose **Import CSV…** or drag files onto the window. Each file becomes a table named after the file, so `Fees.csv` becomes `Fees`.

![Cleaning steps for the Clients table](images/24-data-steps.png)

### Cleaning steps

just_bi never edits your file. Instead it **records each change as a step** and replays the steps every time the file is loaded or refreshed, like Power Query's applied steps.

1. Select a table on the left, then click a column header in the preview to select that column.
2. Add a step from the ribbon:

   | Group | Steps |
   |---|---|
   | Reshape | Remove rows (top or bottom), Remove column, Unpivot, Split column, Merge columns, Fill down |
   | Clean | Trim (removes stray spaces and invisible characters), Blank values (treat `N/A`, `-`, `#N/A` and similar as blank), Replace, Map values (`KGM => Kingsmere`), Case, Filter rows, Duplicates |
   | Type | Change type: text, number, percent (12% becomes 0.12) or date, with the date order (day/month/year or month/day/year) |

3. The step appears in **Applied steps** on the right. Edit its settings there, move it up or down, or delete it.
4. Click any step to see the data as it was at that point.

The first step, **Use a row as headers**, handles exports with title rows above the real headings: set it to the row the headings are on.

Each column heading has a **quality bar**:

- **green:** read correctly
- **red:** couldn't be read as the column's type (hover the cell to see the original)
- **grey:** blank

The **Profile** tab gives the counts for every column, plus distinct values, minimum, maximum and the most common values.

![Column profile](images/26-data-profile.png)

### Data quality checks

The **Checks** tab holds rules that run on every load and refresh.

![Checks on the Fees table](images/25-data-checks.png)

| Check | Fails when |
|---|---|
| Not blank | a value is missing |
| Unique | a value appears twice (e.g. a client code) |
| In a list | a value isn't one of the allowed ones |
| Matches a pattern | a value doesn't fit a pattern, e.g. `^C\d{3}$` |
| Within a range | a number or date is outside the minimum and maximum |
| Has a match in the joined table | a row's key has no partner across a join (an "orphan") |
| Latest date is recent | the newest date is older than N days |
| Row count hasn't jumped | the row count changes by more than N% since the last load |
| Total matches a control figure | a column's total differs from your control total |

Each check is either:

- a **warning**, shown on the Checks tab and on the contents page, or
- **blocking**, which stops publishing until it passes.

Tick **quarantine** to move failing rows out of the table, so the bad rows don't distort the report. The **Quarantine** tab lists them, with the reason, and can export them as CSV.

### Refreshing

- **Refresh** (or **Refresh all**) in the Windows app re-reads the original files from where you imported them.
- You can also import a file with the same name as an existing table. Its cleaning steps and checks are applied to the new copy, and your joins, formulas and reports stay as they are.

If the new copy fails a **blocking** check, or a step can no longer run because a column was renamed or removed, just_bi keeps the last good data and tells you why:

![A refresh that failed a blocking check](images/27-data-blocked.png)

Choose **Load it anyway** or **Discard it**.

### Other things to know

- Comma, semicolon, tab and pipe separators are detected automatically.
- Files saved from Excel as plain "CSV (Comma delimited)" keep their £ signs.
- Codes with leading zeros, such as `007`, stay as text.
- A `Date` table is built and joined automatically as soon as any table has a date column. Time formulas such as "same period last year" use it.

---

## 5. Joining tables

The Model view shows your tables as cards, with a line for each join.

![The model diagram](images/03-model-diagram.png)

- **Move a table:** drag its header.
- **Create a join:** drag a column from one table onto the matching column in another. The join editor opens.
- **Edit a join:** click its line.
- **Tidy up:** **Model → Auto arrange** lays the tables out again.
- **Suggestions:** below the diagram, just_bi suggests joins where column names match and one side is unique. Click **Add**, or **Add all**.

Every join has a **many** side (for example, each fee) and a **one** side (for example, each client). Filters flow from the one side to the many side. If you pick a client in a slicer, you see that client's fees.

### Joining on more than one column

Sometimes no single column is unique, but a combination is. Day and Week together might identify a shift, for example. Add more column pairs to the join and just_bi matches them as one combined key: Day 7 + Week 41 becomes `7-41`. That's the same as SQL's `ON a.Day = b.Day AND a.Week = b.Week`.

![Join editor showing a two-column join](images/04-join-editor.png)

The join editor shows:

- **One side key:** whether it's unique. You can only save the join when it is.
- **Many side rows matched:** the share of rows that find a partner. Well under 100% usually means a data problem.
- **Example keys** and the **SQL equivalent**.

Use **+ Add column pair** to add another pair, and **Swap direction** if the sides are the wrong way round. If you drag a second column between two tables that are already joined, the pair is added to the existing join.

In the law firm sample, `Fees` joins `RateCard` on **Year + Practice**. The repo also includes `samples/Rota.csv` and `samples/Output.csv` so you can try a Day + Week join yourself.

---

## 6. Measures and calculated columns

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

## 7. Building a report page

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

## 8. Visual and slicer types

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

## 9. Tooltips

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

![A block tooltip filtered to one category](images/10-tooltip-block.png)

The sample's three blocks are already wired up:

- **Practice detail** on the donut and the waterfall
- **Month detail** on the monthly line chart
- **Client snapshot** on the client table and the scatter

---

## 10. Reading and sharing a report

**Reading view** is the report when you're not editing. By default it uses **Spread to fill**, so pages stretch to cover the window like a web page. To use a fixed size instead, choose **View → Fit to page**, **Fit to width** or a percentage.

**Interacting:**

- Click a bar, slice, point or matrix row to **cross-filter** the page. Click it again, or **Clear**, to undo.
- On the Client detail page, click a client's name to **drill through** to its profile page.
- **Home → Reset filters** clears every slicer and cross-filter.
- The **home icon** at the bottom right goes back to the contents page.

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

## 11. Printing and PDFs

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

## 12. Security

just_bi models the security a shared report needs. Open **Security** on the left.

1. **Security column:** the column row security filters on, for example `Clients[Office]`. It must be on the "one" side of a join.
2. **Users and groups:** add people and groups, and tick who belongs where. Users and groups are shared by every report in the workspace.
3. **Access mapping table:** which values each group may see, for example Kingsmere office → Kingsmere.
4. **Roles:** each role sets:
   - **rows:** all rows, rows from the mapping table, or fixed values
   - **pages** the role can open
   - **hidden columns**

   Someone in several roles gets everything those roles allow combined.

![Roles](images/19-security-roles.png)

**Test it:** pick a person in **View as** (top right) to see exactly what they would see.

![Viewing as Tom: Kingsmere rows only, Margin hidden, no Partner pack page](images/20-view-as.png)

To share reports with these people, publish them to a just_bi server (see [Publishing](#13-publishing-and-sharing)). Their roles decide which keys they get.

---

## 13. Publishing and sharing

Publishing shares your reports with other people. There are two ways to do it. Choose one at the top of **Publish**:

| | A folder | A just_bi server |
|---|---|---|
| What you need | Any folder people can reach: a network share, a OneDrive or SharePoint sync folder, or an intranet web folder | A small server program on any host, on HTTPS |
| How people open it | Open `index.html` from the folder's path or address, or a report's shortcut page | Go to the server's web address |
| Signing in | Email and a **sign-in code** you send them, or no sign-in at all | Email and a **password they choose** |
| Extras | None. Republish to update. | Invitations, version history and rollback, a Manage page, an activity log, only each person's sections are sent |

### Publish to a folder

![Publishing to a folder](images/34-publish-folder.png)

1. In **Publish**, choose **A folder**.
2. Choose the folder. In the Windows app you can type a network path, such as `\\fileserver\Reports`. In the browser version, Edge or Chrome lets you pick a folder.
3. Optionally, enter the **address people will use**. It goes into the emails you send.
4. Choose **who can open it**:
   - **Each person signs in.** The data is encrypted per person, exactly as on a server (see below). Everyone in **Security** with an email address gets a sign-in code when you publish. Use **Email…** to send each person their code. Codes stay the same when you republish. **New code** replaces one if it's lost or shared.
   - **Anyone who can open the folder.** There's no sign-in, and everyone sees all the data and every page, so control access with the folder's permissions.
5. Click **Publish to folder**.

just_bi writes three things into the folder:

- **`index.html`**, the contents page
- a **shortcut page for each report**, such as `Fees-report.html`, so you can link straight to one
- a **`files`** folder holding the data

People open `index.html` (double-click it, or put its path or address in a link), sign in, and click through from there:

![Signing in to a published folder](images/35-folder-sign-in.png)

To update the reports, publish again. Anyone with the page open sees the new data when they reload.

> SharePoint opens `.html` files as downloads when you use their *web* address. Use a OneDrive or SharePoint **synced** folder, a network share, or an intranet web server instead.

### Publish to a just_bi server

#### How the security works

- Your app **encrypts everything before it leaves your computer**: one **dataset** file and one file per **report**.
- Each file is split into sections:
  - one per security value (Kingsmere, Hollowbridge…)
  - one per restricted column (such as Cost)
  - one per report page
- Every section has its own key.
- Each person is given only the keys their roles allow, locked with their own password.
- The server stores the files but **can't open them**. When someone opens a report, the server sends only the sections their keys open: Tom never receives the Hollowbridge rows, even encrypted.
- Passwords never leave the person's device, so the server can't reset one. Send a new invitation instead.

#### 1. Set up a server

The server is one small program in the repo's `server` folder. It runs on any host, with or without Docker. `server/README.md` explains how. It needs HTTPS, except on `localhost`.

On its first run it prints a **setup code**.

#### 2. Connect and sign in

1. In the app, open **Publish**.
2. Enter the server's address and click **Connect**.
3. The first time, enter the setup code, your name, email and a password to create the **author** account. After that, just sign in.

![The Publish section](images/28-publish.png)

#### 3. Invite people

People and their roles come from **Security**.

1. Add each person's email address in the **People** table.
2. Click **Invite** (or **Invite everyone with an email address**).
3. Send each person their link, using **Copy link** or **Email…**.

The link opens a page where they choose a password. Their browser then creates their keys.

#### 4. Publish

Click **Publish changes**. Only files that changed are uploaded, and each upload uses new keys.

If someone accepts an invitation after you published, they appear as **waiting for access**. Your next publish gives them their keys, or click **Give access** straight away. You can also do this from the server's **Manage** page.

#### What viewers see

People sign in at the server's address:

![Signing in](images/30-sign-in.png)

They see the contents page with only their own reports:

![Tom's contents page: two tiles](images/31-viewer-contents.png)

Reports open full-screen, with a slim tab bar holding the home and PDF icons:

![Tom's report: Kingsmere rows only, and Margin % blocked because Cost is hidden from his role](images/32-viewer-report.png)

"Remember me" keeps them signed in on that device.

#### Managing the server

Authors sign in to the server in a browser and click **Manage**:

![The Manage page](images/33-manage.png)

From there you can:

- see everyone's status and when they last signed in
- send a new invitation link, or reset someone's access
- give access to people who are waiting
- restore an earlier version of any file (the last 10 are kept)
- hide a report, or hide and reorder tiles
- read the activity log: sign-ins, opened reports, publishes

#### Embedding in SharePoint or a web page

**Publish → Share and embed** gives you a link and an `<iframe>` code. They can point at the contents page, one report, or a single page.

![Link and embed code](images/29-embed.png)

In SharePoint Online, add an **Embed** web part and paste the code. Before that works, a site collection admin must add the server's address under **Site settings → HTML Field Security**. This is a one-off step.

People sign in inside the frame. Embed the contents page once, and every report you publish later appears there automatically.

> **No server?** **File → Export web page** still makes a single `.html` file for the person in **View as**. It contains only their rows, columns and pages, but it's a snapshot that can't be refreshed or revoked.

---

## 14. Saving your work

- **Autosave:** your work is saved automatically and reopens next time. The status bar shows "Autosaved".
- **File → Save** writes a `.justbi` project file. It holds your original files, cleaning steps and checks, model, every report, the contents page and your settings, in one file you can back up or open on another PC. In the Windows app, double-clicking a `.justbi` file opens it.
- **File → Open** opens a project. Older `.gridline` files still open.
- **File → New** starts an empty project. **File → Sample project** reloads the demo. Projects from earlier versions open as a workspace with one report.

---

## 15. Keyboard shortcuts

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
| Ctrl+1 … Ctrl+6 | Contents, Data, Model, Report, Security or Publish (Windows app) |

---

## 16. Limits and tips

- Formulas run inside just_bi itself, which is comfortable up to tens of thousands of rows. Very large files will be slower; a faster engine (DuckDB) is planned.
- Each pair of tables can have one join, and filters flow one way (one → many).
- Publishing needs the server on HTTPS (or `localhost`), because browsers only allow the encryption it uses on secure pages.
- In the browser version, **Refresh** asks you to choose the files again. The Windows app remembers where they came from.
- Autosave lives on that computer. Keep a saved `.justbi` file of anything important.
- If a visual says **No access for your role**, the person in **View as** can't see a column it uses.
- If a join won't save, the "one" side isn't unique. Add another column pair, or swap the direction.
