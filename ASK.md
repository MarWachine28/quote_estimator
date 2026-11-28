Here is the complete step-by-step journey, grounded in the actual code in both files.

---

## The Full Data Flow: Browser → Flask → SQLite

```mermaid
sequenceDiagram
    participant U as User
    participant JS as app.js (browser)
    participant Flask as app.py (Flask)
    participant DB as quotes.db (SQLite)

    U->>JS: Clicks Save Quote button
    JS->>JS: saveQuote() validates form
    JS->>JS: calculateTotal() computes grand total
    JS->>JS: JSON.stringify() serialises payload
    JS->>Flask: POST /api/quotes\nContent-Type: application/json
    Flask->>Flask: request.get_json() parses body
    Flask->>Flask: validates required fields
    Flask->>Flask: json.dumps() serialises services list
    Flask->>Flask: stamps UTC created_at timestamp
    Flask->>DB: INSERT with ? placeholders
    DB-->>Flask: cursor.lastrowid = new ID
    Flask-->>JS: 201 {"id": 3}
    JS->>JS: displays Quote #3 in invoice header
    JS->>Flask: GET /api/quotes
    Flask->>DB: SELECT * ORDER BY created_at DESC
    DB-->>Flask: rows
    Flask->>Flask: json.loads services, bool tax_enabled
    Flask-->>JS: 200 JSON array
    JS->>JS: renders Saved Quotes table
```

---

## Step-by-Step Breakdown

### Step 1 — User clicks "Save Quote"

The button in [`templates/index.html`](templates/index.html:99) has `id="btn-save"`. At the bottom of [`static/app.js`](static/app.js:412), this event listener is registered:

```js
document.getElementById('btn-save').addEventListener('click', saveQuote);
```

---

### Step 2 — Client-side validation in `saveQuote()`

[`saveQuote()`](static/app.js:243) runs first. It reads the DOM directly and blocks the network call early if data is missing:

```js
const clientName  = elClientName.value.trim();   // text input
const projectDate = elProjectDate.value;          // date input

if (!clientName || !projectDate) {
    showStatus('Please fill in Client Name and Project Date.', 'error');
    return;  // ← stops here, no fetch is sent
}
```

It also checks that at least one service checkbox is ticked. Only if everything is valid does it proceed.

---

### Step 3 — Grand total is (re)calculated

[`calculateTotal()`](static/app.js:109) is called at [`app.js:260`](static/app.js:260) to get a fresh `grandTotal` value. This function:

1. Loops over every `.service-cb` checkbox and sums `data-price` values for checked ones.
2. Adds `hoursSlider × 50`.
3. Subtracts the discount percentage.
4. Adds 8.5% tax if the toggle is on.
5. Returns the final number.

The result is used directly in the payload — the server never recalculates it.

---

### Step 4 — Payload object is assembled

[`saveQuote()`](static/app.js:262) builds a plain JavaScript object:

```js
const payload = {
    client_name:  clientName,              // "Jane Doe"
    project_date: projectDate,             // "2026-12-15"
    services:     selectedServices,        // ["photography", "logo"]  ← JS array
    hours:        parseInt(elHoursSlider.value, 10),  // 3
    discount_pct: parseFloat(elDiscountPct.value) || 0,  // 10
    tax_enabled:  elTaxToggle.checked,     // true  ← JS boolean
    grand_total:  grandTotal,              // 418.61
};
```

Notice `services` is a **JS array** and `tax_enabled` is a **JS boolean** at this point.

---

### Step 5 — `fetch()` serialises and sends the request

[`app.js:273`](static/app.js:273):

```js
const res = await fetch('/api/quotes', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(payload),
});
```

`JSON.stringify()` converts the object to a UTF-8 string:
```json
{"client_name":"Jane Doe","project_date":"2026-12-15","services":["photography","logo"],"hours":3,"discount_pct":10,"tax_enabled":true,"grand_total":418.61}
```

This string travels as the HTTP request body. The `Content-Type: application/json` header tells Flask how to decode it.

---

### Step 6 — Flask receives and parses the JSON body

In [`app.py`](app.py:116), the `create_quote()` route handler runs:

```python
data = request.get_json(silent=True)
```

Flask's `request.get_json()` reads the raw body, checks the `Content-Type` header, and parses the JSON string back into a **Python dict**. `silent=True` means it returns `None` instead of raising an exception if the body is malformed — the next line catches that case.

---

### Step 7 — Server-side validation

[`app.py:121`](app.py:121):

```python
required = ('client_name', 'project_date', 'services', 'grand_total')
missing  = [f for f in required if not data.get(f)]
if missing:
    return jsonify({'error': f'Missing required fields: ...'}), 400
```

A second validation layer on the server — the browser can be bypassed (e.g. via `curl`), so the server never trusts the client alone.

---

### Step 8 — Type conversions before INSERT

SQLite has specific type requirements that differ from JavaScript's types:

| Value | JS type | Conversion in `app.py` | SQLite type |
|---|---|---|---|
| `services` array | `list` | [`json.dumps(data['services'])`](app.py:127) → `'["photography","logo"]'` | `TEXT` |
| `tax_enabled: true` | `bool` | [`1 if data.get('tax_enabled') else 0`](app.py:147) | `INTEGER` |
| `hours` | `int` | [`int(data.get('hours', 0))`](app.py:145) | `INTEGER` |
| `grand_total` | `float` | [`float(data['grand_total'])`](app.py:148) | `REAL` |
| `created_at` | *(none in JS)* | [`datetime.now(timezone.utc).strftime(...)`](app.py:130) — added by server | `TEXT` |

The `created_at` timestamp is **not sent by the browser**; it is stamped server-side so it cannot be forged.

---

### Step 9 — Parameterised INSERT into `quotes.db`

[`app.py:134`](app.py:134):

```python
cursor = db.execute(
    """
    INSERT INTO quotes
        (client_name, project_date, services, hours,
         discount_pct, tax_enabled, grand_total, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """,
    (
        data['client_name'],     # "Jane Doe"
        data['project_date'],    # "2026-12-15"
        services_json,           # '["photography","logo"]'
        3,                       # int
        10.0,                    # float
        1,                       # int (was true)
        418.61,                  # float
        "2026-11-28T17:46:30",  # str, UTC
    )
)
db.commit()
```

Each `?` is a **placeholder** — the SQLite driver substitutes each value safely, preventing SQL injection. The values are never concatenated into the query string.

[`db.commit()`](app.py:152) flushes the write from SQLite's in-memory journal to the actual `quotes.db` file on disk.

---

### Step 10 — The new ID is returned to the browser

[`app.py:154`](app.py:154):

```python
return jsonify({'id': cursor.lastrowid}), 201
```

`cursor.lastrowid` is the auto-incremented primary key SQLite assigned to the new row (e.g. `3`). Flask serialises it to `{"id": 3}` and sends a `201 Created` HTTP response.

---

### Step 11 — Browser displays the ID and refreshes the table

Back in [`saveQuote()`](static/app.js:285):

```js
const data = await res.json();              // { id: 3 }
elInvId.textContent = data.id;             // shows "Quote #3" in invoice header
showStatus(`Quote #3 saved successfully.`, 'success');
loadQuotes();                               // re-fetches GET /api/quotes
```

[`loadQuotes()`](static/app.js:300) calls `GET /api/quotes`, which reverses the type conversions — [`json.loads()`](app.py:98) turns the `TEXT` column back into a Python list, and [`bool()`](app.py:100) turns `1` back into `True` — before sending the JSON array to the browser, where it is rendered as new rows in the Saved Quotes table.