# Requirements — Freelance Photography & Design Package Estimator

## 1. UI Inputs

### Client Information
| Field | Type | Validation |
|---|---|---|
| Client Name | Text input | Required; non-empty string |
| Project Date | Date input | Required; ISO 8601 `YYYY-MM-DD` |

### Services (checkboxes with base prices)
Each checkbox carries a fixed unit price used in the live subtotal calculation.

| Service Label | Variable Name | Base Price (USD) |
|---|---|---|
| Photography Session | `photography` | $150.00 |
| Photo Editing & Retouching | `editing` | $80.00 |
| Logo Design | `logo` | $200.00 |
| Brand Style Guide | `brand_guide` | $350.00 |
| Social Media Package | `social_media` | $120.00 |
| Print Layout / Brochure | `print_layout` | $175.00 |

### Hours Slider
| Field | Type | Range | Step | Default |
|---|---|---|---|---|
| Additional Hours | Range slider | 0 – 20 | 1 | 0 |
| Hourly Rate | Fixed constant | — | — | $50.00/hr |

The slider value is multiplied by the hourly rate and added to the services subtotal.

### Discount
| Field | Type | Range | Default |
|---|---|---|---|
| Discount % | Number input | 0 – 100 | 0 |

Applied as a percentage reduction on `(services subtotal + hours cost)`.

### Tax Toggle
| Field | Type | Tax Rate |
|---|---|---|
| Apply Tax | Checkbox toggle | 8.5% |

Tax is calculated on the post-discount amount.

---

## 2. Live Calculation Rules

All calculations run client-side on every input event (no page reload required).

```
services_subtotal = sum of base prices for all checked services
hours_cost        = slider_value × 50.00
pre_discount      = services_subtotal + hours_cost
discount_amount   = pre_discount × (discount_pct / 100)
post_discount     = pre_discount − discount_amount
tax_amount        = post_discount × 0.085   if tax toggle is ON, else 0
grand_total       = post_discount + tax_amount
```

Display rules:
- All monetary values are shown formatted to two decimal places (e.g. `$1,234.56`).
- The discount row is hidden when `discount_pct` is 0.
- The tax row is hidden when the tax toggle is OFF.
- The grand total updates in real time as any input changes.

---

## 3. SQLite `quotes` Table Schema

Database file: `quotes.db` (project root, excluded from version control).

```sql
CREATE TABLE IF NOT EXISTS quotes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    client_name  TEXT    NOT NULL,
    project_date TEXT    NOT NULL,          -- stored as 'YYYY-MM-DD'
    services     TEXT    NOT NULL,          -- JSON array of selected service keys
    hours        INTEGER NOT NULL DEFAULT 0,
    discount_pct REAL    NOT NULL DEFAULT 0.0,
    tax_enabled  INTEGER NOT NULL DEFAULT 0, -- 0 = false, 1 = true (SQLite boolean)
    grand_total  REAL    NOT NULL,
    created_at   TEXT    NOT NULL            -- ISO 8601 UTC timestamp
);
```

### Column Notes
- `services` — stored as a JSON string (e.g. `'["photography","editing","logo"]'`); serialised before `INSERT`, deserialised after `SELECT`.
- `tax_enabled` — SQLite has no native boolean; use `INTEGER` `0`/`1`.
- `created_at` — populated server-side using `datetime.utcnow().isoformat()`.
- All `INSERT` and `SELECT` statements must use `?` placeholder parameterised queries (never string interpolation).

---

## 4. `@media print` Invoice Rules

When the user triggers `window.print()` (via a **Print / Save as PDF** button):

| Rule | Behaviour |
|---|---|
| Hide navigation & controls | The form panel, action buttons, and slider controls are hidden with `display: none` |
| Show only invoice section | The read-only invoice summary card is the sole visible element |
| Page margins | `margin: 1cm` on all sides |
| Font | Switch to a serif font (e.g. `Georgia, serif`) for professional appearance |
| Background colours | `background: white`, `color: black`; suppress decorative backgrounds (`-webkit-print-color-adjust: exact` where needed) |
| Page break | Avoid page breaks inside the line-item table (`page-break-inside: avoid`) |
| Logo / header | Business name and quote ID are printed in the header area |
| Footer | Display client name, project date, and grand total at the bottom of the page |
