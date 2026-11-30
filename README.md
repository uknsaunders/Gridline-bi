# Gridline BI

A Power BI–style reporting tool you run in a browser: load CSV files, relate them, write DAX-style measures, build report pages, set row/page/column security, and print paginated reports to PDF.

This is the **desktop prototype**: one self-contained `index.html` with no install and no server. It is for trying the design on real data before building the native apps (Windows first, then Android).

## Run it on Windows

1. Download `index.html` from this repo (open it on GitHub, then use **Download raw file**).
2. Double-click it. It opens in Edge or Chrome.
3. The sample project loads the first time. Use **New** in the top bar to start empty.

Your project autosaves in that browser. Use **Save** to write a `.gridline.json` file you can keep or move to another PC, and **Open** to load one back. Ctrl+S also saves.

Data stays on your computer: nothing is uploaded anywhere.

## Load your own data

- On the **Model** tab, drop CSV files onto the page or choose them. Comma, semicolon and tab separators are detected.
- UK dates (`dd/mm/yyyy`), ISO dates and `£1,234.50` style amounts are converted automatically. Codes with leading zeros (`001`) stay as text.
- Each file becomes a table named after the file. **Importing a file with the same name again refreshes that table's data** and keeps the model and report.
- A `Date` table is built automatically from your date columns and linked to them, so time formulas work.
- Relationships are suggested where a column name matches and one side has unique values. Use **Add all**, or add them by hand.
- You can change a column's type, rename a table (formulas and visuals follow the rename), or delete a table.

Try it with the CSVs in [`samples/`](samples/).

## Formulas

Measures are evaluated inside each visual's filters (slicers, cross-filters, row security). Supported functions:

| Kind | Functions |
|---|---|
| Aggregation | `SUM` `AVERAGE` `MIN` `MAX` `COUNT` `DISTINCTCOUNT` `COUNTROWS` |
| Filter context | `CALCULATE` with `Table[Col] = "x"`, `Table[Col] IN {..}`, `ALL(Table)`, `ALL(Table[Col])` |
| Time | `SAMEPERIODLASTYEAR(Date[Date])` `DATESYTD(Date[Date])` (inside `CALCULATE`) |
| Logic and maths | `DIVIDE` `IF` `AND` `OR` `NOT` `ISBLANK` `COALESCE` `ROUND` `ABS` and the operators `+ - * / & = <> < > <= >= && \|\|` |
| Calculated columns | `RELATED` `YEAR` `MONTH` `LEFT` `UPPER` `LOWER`, plus `[Column]` for the same row |

Examples:

```
Total Fees    = SUM(Fees[Fee])
Fees PY       = CALCULATE([Total Fees], SAMEPERIODLASTYEAR(Date[Date]))
Fees YTD      = CALCULATE([Total Fees], DATESYTD(Date[Date]))
Share of Fees = DIVIDE([Total Fees], CALCULATE([Total Fees], ALL(Clients)))
```

`ALL()` never removes row-level security filters.

## Reports

- **Edit report** lets you add pages and visuals (card, bar, column, line, table, slicer). Set each visual's desktop width (out of 12) and phone width (out of 4).
- Click a bar or column to cross-filter the page.
- Mark a page as **drill-through**. A table visual can link to it, and it never appears in the menu.
- Tables have **Export CSV**.
- **Print** mode lays pages out on A4 or Letter sheets. Long tables continue onto new sheets with headings repeated, and slicer choices print in each header. Use **Print / Save as PDF**, then in the browser dialog set margins to None and tick Background graphics.

## Security

- On the **Security** tab, workspace users and groups, an access mapping table (group → allowed values), and roles that control rows, pages and hidden columns.
- **View as** in the top bar shows the report as any user.
- The **Publish** tab simulates splitting the data on the security column into encrypted partition files with one key each, and shows each user's keyring. Nothing is actually encrypted or uploaded yet.

## Limits of the prototype

- The formula engine runs in JavaScript in the browser. It is fine for tens of thousands of rows, but it will slow down on very large files. The native apps will hand queries to DuckDB.
- Autosave uses the browser's storage. Clearing site data removes it, so keep a saved `.gridline.json` file of anything important.
- Only one relationship per pair of tables, filtering in one direction (one → many).

## Roadmap

1. Prove the model, formula and report design on real data (this prototype).
2. Windows app (Flutter + DuckDB), opening the same project files.
3. Android app from the same codebase.
4. Real publishing: sign-in, workspaces, encrypted partitions and keyrings (e.g. Supabase).
