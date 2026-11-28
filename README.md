# 📷 Freelance Photography & Design Quote Estimator

A single-page web application built with **Python / Flask** and **vanilla HTML / CSS / JavaScript** that lets a freelancer build client quotes in real time, save them to a local SQLite database, and print a clean PDF invoice — no external CSS framework or ORM required.

---

## Features

- **Live invoice calculation** — the grand total updates on every keystroke and slider move, with no page reload.
- **Six service packages** — select any combination; each carries a fixed base price shown inline.
- **Additional hours slider** — 0–20 hrs at $50.00 / hr, added on top of the services subtotal.
- **Discount & tax** — optional percentage discount and an 8.5 % sales-tax toggle.
- **Save & review** — quotes are persisted to SQLite and displayed in a sortable history table below the form.
- **Delete** — remove any saved quote with a single click (confirmed before deletion).
- **Load Sample Client** — pre-fills the form for quick demos and code-review walkthroughs.
- **Print / Save as PDF** — a dedicated `@media print` stylesheet hides the form and renders a professional invoice layout.

---

## Folder Structure

```
quote_estimator/
├── app.py               # Flask application — routes and SQLite helpers
├── requirements.txt     # Python dependencies (Flask only)
├── quotes.db            # SQLite database (auto-created on first run; git-ignored)
├── docs/
│   ├── requirements.md  # UI inputs, calculation rules, schema, and print spec
│   └── plan.md          # Folder layout, API routes, and implementation checklist
├── templates/
│   └── index.html       # Single-page UI: form, invoice preview, saved-quotes table
└── static/
    ├── style.css        # Layout, card styles, and @media print rules
    └── app.js           # Live calculation, fetch calls, Load Sample / Reset / Delete
```

---

## Prerequisites

| Requirement | Version |
|---|---|
| Python | 3.9 or higher |
| pip | bundled with Python |

All other dependencies (Flask, Werkzeug, etc.) are installed automatically by `pip`.  
No Node.js, no external CSS frameworks, no ORM.

---

## Installation & Local Setup

**1. Clone or download the project**

```bash
git clone <repository-url>
cd quote_estimator
```

**2. Create and activate a virtual environment** *(recommended)*

```bash
# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate

# Windows (PowerShell)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**3. Install dependencies**

```bash
pip install -r requirements.txt
```

The only dependency is `Flask>=3.0,<4`.

**4. Run the development server**

```bash
python app.py
```

Flask will:
- Automatically create `quotes.db` in the project root (if it does not exist).
- Run the `CREATE TABLE IF NOT EXISTS` migration so the database is ready before the first request.
- Start a development server at **http://127.0.0.1:5000**.

Open that URL in your browser to use the estimator.

> **Note:** `debug=True` is set in `app.py` for development convenience. Disable it (`debug=False`) before deploying to any public-facing server.

---

## API Reference

All endpoints are served by [`app.py`](app.py).

| Method | Path | Description | Success |
|---|---|---|---|
| `GET` | `/` | Serve the single-page application | `200 HTML` |
| `GET` | `/api/quotes` | Return all quotes, newest first | `200 JSON array` |
| `POST` | `/api/quotes` | Save a new quote | `201 {"id": <n>}` |
| `DELETE` | `/api/quotes/<id>` | Delete a quote by primary key | `200 {"deleted": <n>}` |

### POST /api/quotes — Request Body

```json
{
  "client_name":  "Jane Doe",
  "project_date": "2026-12-15",
  "services":     ["photography", "editing", "logo"],
  "hours":        3,
  "discount_pct": 10.0,
  "tax_enabled":  true,
  "grand_total":  418.61
}
```

Required fields: `client_name`, `project_date`, `services`, `grand_total`.  
Missing required fields return `400 {"error": "Missing required fields: ..."}`.  
A non-existent ID on DELETE returns `404 {"error": "Quote <id> not found."}`.

---

## Database Schema

Database file: `quotes.db` (project root, excluded from version control via `.gitignore`).

```sql
CREATE TABLE IF NOT EXISTS quotes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    client_name  TEXT    NOT NULL,
    project_date TEXT    NOT NULL,          -- 'YYYY-MM-DD'
    services     TEXT    NOT NULL,          -- JSON array, e.g. '["photography","logo"]'
    hours        INTEGER NOT NULL DEFAULT 0,
    discount_pct REAL    NOT NULL DEFAULT 0.0,
    tax_enabled  INTEGER NOT NULL DEFAULT 0, -- 0 = false, 1 = true
    grand_total  REAL    NOT NULL,
    created_at   TEXT    NOT NULL            -- ISO 8601 UTC timestamp
);
```

| Column | Type | Notes |
|---|---|---|
| `id` | `INTEGER` | Auto-incremented primary key |
| `client_name` | `TEXT` | Required; non-empty |
| `project_date` | `TEXT` | Stored as `YYYY-MM-DD` |
| `services` | `TEXT` | JSON-serialised array of service keys |
| `hours` | `INTEGER` | 0 – 20; multiplied by $50/hr in JS |
| `discount_pct` | `REAL` | 0 – 100; applied before tax |
| `tax_enabled` | `INTEGER` | `0` = no tax, `1` = 8.5% tax |
| `grand_total` | `REAL` | Final amount calculated client-side |
| `created_at` | `TEXT` | UTC timestamp set server-side on insert |

All SQL statements use `?` placeholder parameterised queries — string interpolation is never used.

---

## Pricing Reference

| Service | Base Price |
|---|---|
| Photography Session | $150.00 |
| Photo Editing & Retouching | $80.00 |
| Logo Design | $200.00 |
| Brand Style Guide | $350.00 |
| Social Media Package | $120.00 |
| Print Layout / Brochure | $175.00 |
| Additional Hours | $50.00 / hr |

### Calculation Formula

```
services_subtotal = sum of base prices for all checked services
hours_cost        = slider_value × 50.00
pre_discount      = services_subtotal + hours_cost
discount_amount   = pre_discount × (discount_pct / 100)
post_discount     = pre_discount − discount_amount
tax_amount        = post_discount × 0.085   if tax is ON, else 0
grand_total       = post_discount + tax_amount
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3, Flask 3 |
| Database | SQLite 3 (built-in, no ORM) |
| Frontend | Vanilla HTML5, CSS3, JavaScript (ES2020) |
| Styling | Custom CSS (no external frameworks) |
| Templating | Jinja2 (Flask default) |
