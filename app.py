"""
app.py — Freelance Photography & Design Quote Estimator
Stack: Python, Flask, built-in sqlite3 (no SQLAlchemy)

Routes
  GET  /                   Serve the single-page application
  GET  /api/quotes         Return all saved quotes as JSON
  POST /api/quotes         Save a new quote; return its new ID
  DELETE /api/quotes/<id>  Delete a quote by primary key
"""

import json
import sqlite3
from datetime import datetime, timezone, date
from flask import Flask, g, jsonify, render_template, request, abort

app = Flask(__name__)

# Path to the SQLite database file (created automatically on first run)
DATABASE = 'quotes.db'


# ------------------------------------------------------------------
# Database helpers
# ------------------------------------------------------------------

def get_db():
    """
    Open (or reuse) a SQLite connection stored on Flask's 'g' object.
    Using g ensures the same connection is reused within a single request
    and closed cleanly when the request context tears down.
    """
    if 'db' not in g:
        g.db = sqlite3.connect(DATABASE)
        # Return rows as dict-like objects so we can access columns by name
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(exc):
    """Close the database connection at the end of every request."""
    db = g.pop('db', None)
    if db is not None:
        db.close()


def init_db():
    """
    Create the 'quotes' table if it does not already exist.
    Called once at startup via app context so the DB is ready before
    the first request arrives.
    Schema mirrors requirements.md §3.
    """
    db = get_db()
    db.execute("""
        CREATE TABLE IF NOT EXISTS quotes (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            client_name  TEXT    NOT NULL,
            project_date TEXT    NOT NULL,
            services     TEXT    NOT NULL,
            hours        INTEGER NOT NULL DEFAULT 0,
            discount_pct REAL    NOT NULL DEFAULT 0.0,
            tax_enabled  INTEGER NOT NULL DEFAULT 0,
            grand_total  REAL    NOT NULL,
            created_at   TEXT    NOT NULL
        )
    """)
    db.commit()


# ------------------------------------------------------------------
# Routes
# ------------------------------------------------------------------

@app.route('/')
def index():
    """Serve the single-page application."""
    return render_template('index.html')


@app.route('/api/quotes', methods=['GET'])
def get_quotes():
    """
    Return all saved quotes ordered newest-first.
    'services' is stored as a JSON string; deserialise it before
    sending so the client receives a proper array.
    """
    db = get_db()
    rows = db.execute(
        'SELECT * FROM quotes ORDER BY created_at DESC'
    ).fetchall()

    quotes = []
    for row in rows:
        q = dict(row)
        # Deserialise the JSON services string into a Python list
        q['services'] = json.loads(q['services'])
        # Convert SQLite integer boolean to a real Python bool
        q['tax_enabled'] = bool(q['tax_enabled'])
        quotes.append(q)

    return jsonify(quotes), 200


@app.route('/api/quotes', methods=['POST'])
def create_quote():
    """
    Accept a JSON body, validate required fields, persist the quote
    with parameterised '?' placeholders, and return the new row's ID.

    Expected JSON keys:
        client_name, project_date, services (list), hours,
        discount_pct, tax_enabled (bool), grand_total
    """
    data = request.get_json(silent=True)

    if not data:
        abort(400, description='Request body must be JSON.')

    # Validate required fields
    required = ('client_name', 'project_date', 'services', 'grand_total')
    missing  = [f for f in required if not data.get(f)]
    if missing:
        return jsonify({'error': f'Missing required fields: {", ".join(missing)}'}), 400

    # MANUAL ADDITION: Make sure Client name cannot be blank spaces, hours or grand total cannot be negative.
    client_name = str(data.get('client_name', ' ')).strip()
    hours = float(data.get('hours', 0))
    grand_total = float(data.get('grand_total', 0))

    if not client_name:
        return jsonify({'error': f'Client name cannot be blank spaces.'}), 400
    if hours < 0 or grand_total < 0:
        return jsonify({'error': f'Hours must be greater than 0 and total cannot be negative.'}), 400

    # Reject dates earlier than today
    project_date_str = str(data.get('project_date', '')).strip()
    try: 
        chosen_date = date.fromisoformat(project_date_str)
        if chosen_date < date.today():
            return jsonify({'error': f'Project Date cannot be done in the past.'}), 400
    except ValueError:
        return jsonify({'error': f'Invalid Project Date format.'})


    # END OF MANUAL ADDITION

    # Serialise the services list to a JSON string for SQLite TEXT storage
    services_json = json.dumps(data['services'])

    # Stamp creation time in UTC (ISO 8601, no timezone suffix for simplicity)
    created_at = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S')

    db = get_db()
    # All values passed as '?' parameters — never interpolated into the query string
    cursor = db.execute(
        """
        INSERT INTO quotes
            (client_name, project_date, services, hours,
             discount_pct, tax_enabled, grand_total, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            data['client_name'],
            data['project_date'],
            services_json,
            int(data.get('hours', 0)),
            float(data.get('discount_pct', 0.0)),
            1 if data.get('tax_enabled') else 0,   # bool → SQLite integer
            float(data['grand_total']),
            created_at,
        )
    )
    db.commit()

    return jsonify({'id': cursor.lastrowid}), 201


@app.route('/api/quotes/<int:quote_id>', methods=['DELETE'])
def delete_quote(quote_id):
    """
    Delete a quote by its primary key.
    Returns 404 if no row with that ID exists.
    Uses a '?' placeholder for the ID — never string interpolation.
    """
    db = get_db()

    # Check the row exists before attempting deletion
    row = db.execute(
        'SELECT id FROM quotes WHERE id = ?', (quote_id,)
    ).fetchone()

    if row is None:
        return jsonify({'error': f'Quote {quote_id} not found.'}), 404

    db.execute('DELETE FROM quotes WHERE id = ?', (quote_id,))
    db.commit()

    return jsonify({'deleted': quote_id}), 200


# ------------------------------------------------------------------
# Startup
# ------------------------------------------------------------------

if __name__ == '__main__':
    # Initialise the database table before accepting any requests
    with app.app_context():
        init_db()
    app.run(debug=True)
