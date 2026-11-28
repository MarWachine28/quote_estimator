# Plan — Freelance Photography & Design Package Estimator

## Overview

Build a single-page Flask web application that lets a freelancer fill in a quote form, see a live-calculated total, save the quote to a SQLite database, review past quotes, and print a clean invoice. No external CSS frameworks or ORM libraries are used.

---

## Folder Structure

```
quote_estimator/
├── app.py                  # Flask application, routes, and DB helpers
├── quotes.db               # SQLite database (auto-created on first run; git-ignored)
├── AGENTS.md               # Project rules
├── docs/
│   ├── requirements.md     # UI, calculation, schema, and print spec
│   └── plan.md             # This file
├── templates/
│   └── index.html          # Single HTML page (form + invoice preview + quotes list)
└── static/
    ├── style.css           # Layout, invoice card, and @media print rules
    └── script.js           # Live calculation logic and fetch API calls
```

---

## Flask API Routes

### `GET /`
- **Purpose:** Serve the single-page application.
- **Handler:** Renders `templates/index.html`.
- **Response:** HTML page.

### `GET /api/quotes`
- **Purpose:** Retrieve all saved quotes for the history list.
- **Handler:** `SELECT` all rows from `quotes` ordered by `created_at DESC`.
- **Response:** JSON array of quote objects.
  ```json
  [
    {
      "id": 1,
      "client_name": "Jane Doe",
      "project_date": "2026-12-01",
      "services": ["photography", "editing"],
      "hours": 3,
      "discount_pct": 10.0,
      "tax_enabled": true,
      "grand_total": 243.56,
      "created_at": "2026-11-28T17:00:00"
    }
  ]
  ```

### `POST /api/quotes`
- **Purpose:** Save a new quote to the database.
- **Request body:** JSON object with `client_name`, `project_date`, `services` (array), `hours`, `discount_pct`, `tax_enabled`, `grand_total`.
- **Handler:** Validate required fields, serialise `services` to JSON string, insert row with `?` placeholders, return new row's `id`.
- **Response:** `201 Created` with `{ "id": <new_id> }`.

### `DELETE /api/quotes/<id>`
- **Purpose:** Remove a saved quote by its primary key.
- **Handler:** `DELETE FROM quotes WHERE id = ?` with the URL `<id>` as the parameter.
- **Response:** `200 OK` with `{ "deleted": <id> }`, or `404` if the row does not exist.

---

## Implementation Checklist

### Phase 1 — Project Scaffold
- [ ] Create the folder structure above (`docs/`, `templates/`, `static/`).
- [ ] Create `app.py` with Flask app factory, SQLite `get_db()` helper, and `init_db()` to run `CREATE TABLE IF NOT EXISTS`.
- [ ] Create empty placeholder files: `templates/index.html`, `static/style.css`, `static/script.js`.
- [ ] Add `quotes.db` to `.gitignore`.

### Phase 2 — Database Layer (`app.py`)
- [ ] Implement `init_db()` — creates the `quotes` table using the schema in `requirements.md`.
- [ ] Implement `GET /api/quotes` route — query all rows, deserialise `services` JSON, return JSON response.
- [ ] Implement `POST /api/quotes` route — validate body, serialise `services`, insert with `?` placeholders, return `201`.
- [ ] Implement `DELETE /api/quotes/<id>` route — delete by primary key with `?` placeholder, return `200` or `404`.
- [ ] Implement `GET /` route — render `index.html`.
- [ ] Add concise comments to every calculation and database function.

### Phase 3 — HTML Template (`templates/index.html`)
- [ ] Add `<head>` with charset, viewport meta, and link to `static/style.css`.
- [ ] Build the quote **form panel**: client name input, project date input, service checkboxes (6 items with `data-price` attributes), hours slider with live readout, discount % input, tax toggle checkbox.
- [ ] Build the **invoice preview card**: read-only section showing line items, discount row, tax row, and grand total — updated by `script.js`.
- [ ] Add a **Print / Save as PDF** button that calls `window.print()`.
- [ ] Build the **saved quotes list** section — rendered dynamically by `script.js` after fetching `GET /api/quotes`.
- [ ] Add a **Save Quote** button that posts form data to `POST /api/quotes`.
- [ ] Link `static/script.js` at the bottom of `<body>`.

### Phase 4 — Live Calculation (`static/script.js`)
- [ ] Attach `input` event listeners to all form fields.
- [ ] Implement `calculateTotal()` following the formula in `requirements.md` section 2.
- [ ] Update the invoice preview card DOM nodes on every change.
- [ ] Implement `saveQuote()` — collect form values, POST to `/api/quotes`, refresh the quotes list on success.
- [ ] Implement `loadQuotes()` — fetch `GET /api/quotes`, render each quote as a list row with a **Delete** button.
- [ ] Implement `deleteQuote(id)` — call `DELETE /api/quotes/<id>`, refresh the list on success.
- [ ] Call `loadQuotes()` on page load.

### Phase 5 — Styling (`static/style.css`)
- [ ] Style the two-column layout (form panel left, invoice preview right).
- [ ] Style the saved quotes list below the main panels.
- [ ] Add `@media print` block following all rules in `requirements.md` section 4.
- [ ] Ensure the layout is readable at standard browser widths without an external framework.

### Phase 6 — Validation & Testing
- [ ] Manually test the live calculation against expected values from `requirements.md`.
- [ ] Test `POST /api/quotes` with valid and missing-field payloads.
- [ ] Test `DELETE /api/quotes/<id>` with valid and non-existent IDs.
- [ ] Verify the print stylesheet hides form controls and shows only the invoice card.
- [ ] Confirm all SQL statements use `?` placeholders (no string interpolation).
