/* ============================================================
   app.js — Freelance Photography & Design Quote Estimator
   Responsibilities:
     • Live invoice calculation on every input event
     • Load Sample Client shortcut
     • Reset form to defaults
     • Save Quote (POST /api/quotes)
     • Load & display saved quotes (GET /api/quotes)
     • Delete a saved quote (DELETE /api/quotes/<id>)
   ============================================================ */

'use strict';

// ---- Service price map (mirrors data-price attributes in HTML) ----
// Keys match the checkbox value attributes; prices are in USD.
const SERVICE_PRICES = {
  photography:  150,
  editing:       80,
  logo:         200,
  brand_guide:  350,
  social_media: 120,
  print_layout: 175,
};

const HOURLY_RATE = 50;   // USD per additional hour
const TAX_RATE    = 0.085; // 8.5%

// Manual Contribution: Exchange rates relative to USD
const CURRENCIES = {
  USD: { locale: 'en-US', currency: 'USD', rate: 1}, 
  ZAR: { locale: 'en-ZA', currency: 'ZAR', rate: 17.36}, 
  EUR: { locale: 'de-DE', currency: 'EUR', rate: 0.91},
};

const elCurrencySelect = document.getElementById('currency-select')
// ---- Sample client data used by the "Load Sample Client" button ----
const SAMPLE_CLIENT = {
  name:        'Jane Doe',
  date:        '2026-12-15',
  services:    ['photography', 'editing', 'logo'],
  hours:       3,
  discount:    10,
  taxEnabled:  true,
};

// ---- DOM references ----
const elClientName   = document.getElementById('client-name');
const elProjectDate  = document.getElementById('project-date');
const elHoursSlider  = document.getElementById('hours-slider');
const elHoursDisplay = document.getElementById('hours-display');
const elDiscountPct  = document.getElementById('discount-pct');
const elTaxToggle    = document.getElementById('tax-toggle');
const elServiceCbs   = document.querySelectorAll('.service-cb');

// Invoice preview elements
const elInvId          = document.getElementById('inv-id');
const elInvClientName  = document.getElementById('inv-client-name');
const elInvProjectDate = document.getElementById('inv-project-date');
const elLineItemsBody  = document.getElementById('line-items-body');
const elRowDiscount    = document.getElementById('row-discount');
const elRowTax         = document.getElementById('row-tax');
const elInvDiscountPct = document.getElementById('inv-discount-pct');
const elInvDiscountAmt = document.getElementById('inv-discount-amt');
const elInvTaxAmt      = document.getElementById('inv-tax-amt');
const elInvGrandTotal  = document.getElementById('inv-grand-total');

// Print-footer elements (shown only in @media print)
const elPfClient = document.getElementById('pf-client');
const elPfDate   = document.getElementById('pf-date');
const elPfTotal  = document.getElementById('pf-total');

// Saved quotes table elements
const elQuotesTbody = document.getElementById('quotes-tbody');
const elQuotesTable = document.getElementById('quotes-table');
const elQuotesEmpty = document.getElementById('quotes-empty');

// Status notification bar
const elStatusBar = document.getElementById('status-bar');

// ---- Manual Contribution: Format base USD into selected currency ----
function formatCurrency(usdAmount) {
  // Uses Intl.NumberFormat for locale-aware formatting, e.g. $1,234.56
  const code = elCurrencySelect ? elCurrencySelect.value : 'USD';
  const cfg = CURRENCIES[code] || CURRENCIES.USD;

  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency: cfg.currency,
  }).format(usdAmount * cfg.rate);
}
// Manual Contribution: Update the price hints next to the checkboxes when currency changes
function updateFormPriceHints(){
  document.querySelectorAll('.service-label').forEach(label => {
    const cb = label.querySelector('.service-cb');
    const hint = label.querySelector('.price-hint');
    if (cb && hint){
      hint.textContent = formatCurrency(parseFloat(cb.dataset.price));
    }
  });
}

// ---- Utility: Show a temporary status notification ----
function showStatus(msg, type = 'info') {
  elStatusBar.textContent = msg;
  elStatusBar.className   = `status-bar ${type}`;
  // Auto-hide after 3 seconds
  clearTimeout(elStatusBar._timer);
  elStatusBar._timer = setTimeout(() => {
    elStatusBar.className = 'status-bar hidden';
  }, 3000);
}

// ---- Utility: Format a service key into a human-readable label ----
function serviceLabel(key) {
  const labels = {
    photography:  'Photography Session',
    editing:      'Photo Editing & Retouching',
    logo:         'Logo Design',
    brand_guide:  'Brand Style Guide',
    social_media: 'Social Media Package',
    print_layout: 'Print Layout / Brochure',
  };
  return labels[key] || key;
}

/* ============================================================
   calculateTotal()
   Reads all current form values, applies the formula from
   requirements.md §2, and updates the invoice preview DOM.
   ============================================================ */
function calculateTotal() {
  // 1. Collect selected services and sum their base prices
  let servicesSubtotal = 0;
  const selectedServices = [];
  elServiceCbs.forEach(cb => {
    if (cb.checked) {
      const price = parseFloat(cb.dataset.price);
      servicesSubtotal += price;
      selectedServices.push(cb.value);
    }
  });

  // 2. Hours cost: slider value × $50/hr
  const hours     = parseInt(elHoursSlider.value, 10);
  const hoursCost = hours * HOURLY_RATE;

  // 3. Pre-discount total
  const preDiscount = servicesSubtotal + hoursCost;

  // 4. Discount amount
  const discountPct    = parseFloat(elDiscountPct.value) || 0;
  const discountAmount = preDiscount * (discountPct / 100);
  const postDiscount   = preDiscount - discountAmount;

  // 5. Tax (applied on post-discount amount)
  const taxEnabled = elTaxToggle.checked;
  const taxAmount  = taxEnabled ? postDiscount * TAX_RATE : 0;

  // 6. Grand total
  const grandTotal = postDiscount + taxAmount;

  // ---- Update invoice preview DOM ----

  // Client info header
  elInvClientName.textContent  = elClientName.value.trim() || '—';
  elInvProjectDate.textContent = elProjectDate.value        || '—';

  // Sync print-footer values
  elPfClient.textContent = elClientName.value.trim() || '—';
  elPfDate.textContent   = elProjectDate.value        || '—';
  elPfTotal.textContent  = formatCurrency(grandTotal);

  // Rebuild line-items tbody
  elLineItemsBody.innerHTML = '';

  selectedServices.forEach(key => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${serviceLabel(key)}</td>
      <td class="col-amt">${formatCurrency(SERVICE_PRICES[key])}</td>
    `;
    elLineItemsBody.appendChild(tr);
  });

  if (hoursCost > 0) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>Additional Hours (${hours} hr${hours !== 1 ? 's' : ''} × ${formatCurrency(HOURLY_RATE)})</td>
      <td class="col-amt">${formatCurrency(hoursCost)}</td>
    `;
    elLineItemsBody.appendChild(tr);
  }

  // Show/hide discount row (hidden when discount is 0)
  if (discountPct > 0) {
    elInvDiscountPct.textContent = discountPct;
    elInvDiscountAmt.textContent = `−${formatCurrency(discountAmount)}`;
    elRowDiscount.classList.remove('hidden');
  } else {
    elRowDiscount.classList.add('hidden');
  }

  // Show/hide tax row (hidden when tax toggle is OFF)
  if (taxEnabled) {
    elInvTaxAmt.textContent = formatCurrency(taxAmount);
    elRowTax.classList.remove('hidden');
  } else {
    elRowTax.classList.add('hidden');
  }

  // Grand total
  elInvGrandTotal.textContent = formatCurrency(grandTotal);
  elPfTotal.textContent       = formatCurrency(grandTotal);

  // Update hours display label
  elHoursDisplay.textContent = `${hours} hr${hours !== 1 ? 's' : ''}`;

  return grandTotal; // returned for use by saveQuote()
}

/* ============================================================
   loadSampleClient()
   Populates the form with SAMPLE_CLIENT data so reviewers can
   quickly see the estimator in action.
   ============================================================ */
function loadSampleClient() {
  elClientName.value  = SAMPLE_CLIENT.name;
  elProjectDate.value = SAMPLE_CLIENT.date;
  elHoursSlider.value = SAMPLE_CLIENT.hours;
  elDiscountPct.value = SAMPLE_CLIENT.discount;
  elTaxToggle.checked = SAMPLE_CLIENT.taxEnabled;

  // Check only the sample's services; uncheck everything else
  elServiceCbs.forEach(cb => {
    cb.checked = SAMPLE_CLIENT.services.includes(cb.value);
  });

  calculateTotal();
  showStatus('Sample client loaded.', 'info');
}
// Manual Contribution: populate quote from records into invoice preview
function populateQuoteFromRecords(q, services){
  elClientName.value = q.client_name || '';
  elProjectDate.value = q.project_date || '';
  elHoursSlider.value = q.hours || 0;
  elDiscountPct.value = q.discount_pct || 0;
  elTaxToggle.checked = Boolean(q.tax_enabled);

  // Restore checked service
  elServiceCbs.forEach(cb => {
    cb.checked = services.includes(cb.value);
  });

  // Clear red validation if needed
  elClientName.classList.remove('input-error');
  elProjectDate.classList.remove('input-error');

  // Show QUote ID to the invoice header & recalc the preview
  elInvId.textContent = q.id;
  calculateTotal();

  // Smooth Scroll up to invoice preview & notify user
  window.scrollTo({top: 0, behavior: 'smooth'});
  showStatus(`Loaded Quote #${q.id} for ${q.client_name}`, 'info')
} 

/* ============================================================
   resetForm()
   Clears all form inputs back to their default values and
   refreshes the invoice preview to its empty state.
   ============================================================ */
function resetForm() {
  elClientName.value  = '';
  elProjectDate.value = '';
  elHoursSlider.value = 0;
  elDiscountPct.value = 0;
  elTaxToggle.checked = false;
  elServiceCbs.forEach(cb => { cb.checked = false; });
  elInvId.textContent = '—';
  calculateTotal();
  showStatus('Form reset.', 'info');
}

/* ============================================================
   saveQuote()
   Collects current form values, validates required fields,
   then POSTs to /api/quotes. On success the quote ID is shown
   in the invoice header and the saved-quotes list is refreshed.
   ============================================================ */
async function saveQuote() {
  const clientName  = elClientName.value.trim();
  const projectDate = elProjectDate.value;

  // Manual Contribution: Highlight Missing required input fields in red
  elClientName.classList.toggle('input-error', !clientName);
  elProjectDate.classList.toggle('input-error', !projectDate);

  if (!clientName || !projectDate) {
    showStatus('Please fill in Client Name and Project Date.', 'error');
    return;
  }

  const selectedServices = [];
  elServiceCbs.forEach(cb => { if (cb.checked) selectedServices.push(cb.value); });

  if (selectedServices.length === 0) {
    showStatus('Please select at least one service.', 'error');
    return;
  }

  const grandTotal = calculateTotal(); // recalculate to get current value

  const payload = {
    client_name:  clientName,
    project_date: projectDate,
    services:     selectedServices,
    hours:        parseInt(elHoursSlider.value, 10),
    discount_pct: parseFloat(elDiscountPct.value) || 0,
    tax_enabled:  elTaxToggle.checked,
    grand_total:  grandTotal,
  };

  try {
    const res = await fetch('/api/quotes', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showStatus(`Save failed: ${err.error || res.statusText}`, 'error');
      return;
    }

    const data = await res.json();
    elInvId.textContent = data.id; // display new quote ID in invoice header
    showStatus(`Quote #${data.id} saved successfully.`, 'success');
    loadQuotes(); // refresh the saved quotes table
  } catch (e) {
    showStatus('Network error — could not save quote.', 'error');
  }
}

/* ============================================================
   loadQuotes()
   Fetches all saved quotes from GET /api/quotes and renders
   them in the saved-quotes table. Called on page load and after
   every save or delete action.
   ============================================================ */
async function loadQuotes() {
  try {
    const res = await fetch('/api/quotes');
    if (!res.ok) return;
    const quotes = await res.json();

    elQuotesTbody.innerHTML = '';

    if (quotes.length === 0) {
      elQuotesTable.classList.add('hidden');
      elQuotesEmpty.classList.remove('hidden');
      return;
    }

    elQuotesEmpty.classList.add('hidden');
    elQuotesTable.classList.remove('hidden');

    quotes.forEach(q => {
      // Deserialise services array (may arrive as array or JSON string)
      const services = Array.isArray(q.services) ? q.services : JSON.parse(q.services || '[]');
      const serviceNames = services.map(serviceLabel).join(', ') || '—';

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${q.id}</td>
        <td>${escapeHtml(q.client_name)}</td>
        <td>${escapeHtml(q.project_date)}</td>
        <td title="${escapeHtml(serviceNames)}">${escapeHtml(truncate(serviceNames, 30))}</td>
        <td>${q.hours}</td>
        <td>${q.discount_pct}%</td>
        <td>${q.tax_enabled ? 'Yes' : 'No'}</td>
        <td>${formatCurrency(q.grand_total)}</td>
        <td>${formatDate(q.created_at)}</td>
        <td>
        <button class="btn-load" type="button">Load</button>
        <button class="btn btn-danger" data-id="${q.id}">Delete</button>
        </td>
      `;
      // Manual Contribution: Load button to load a Saved Quote into preview 
      tr.querySelector('.btn-load').addEventListener('click', () => {
        populateQuoteFromRecords(q, services);
      });

      elQuotesTbody.appendChild(tr);
    });

    // Attach delete handlers to all rendered buttons
    elQuotesTbody.querySelectorAll('button[data-id]').forEach(btn => {
      btn.addEventListener('click', () => deleteQuote(parseInt(btn.dataset.id, 10)));
    });

  } catch (e) {
    // Non-fatal: table just stays empty if the API is unavailable
    console.warn('loadQuotes error:', e);
  }
}

/* ============================================================
   deleteQuote(id)
   Sends DELETE /api/quotes/<id>. On success the table is
   refreshed to remove the deleted row.
   ============================================================ */
async function deleteQuote(id) {
  if (!confirm(`Delete Quote #${id}? This cannot be undone.`)) return;

  try {
    const res = await fetch(`/api/quotes/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showStatus(`Quote #${id} deleted.`, 'success');
      loadQuotes();
    } else {
      showStatus(`Delete failed (status ${res.status}).`, 'error');
    }
  } catch (e) {
    showStatus('Network error — could not delete quote.', 'error');
  }
}

// ---- Utility helpers ----

/** Escape special HTML characters to prevent XSS in rendered table cells */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Truncate a string to maxLen characters, adding '…' if needed */
function truncate(str, maxLen) {
  return str.length > maxLen ? str.slice(0, maxLen) + '…' : str;
}

/** Format an ISO timestamp into a readable local date+time string */
function formatDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso + 'Z').toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit',
    });
  } catch { return iso; }
}

// ============================================================
// Event Listeners
// ============================================================

// Recalculate on every input change (live update)
elClientName.addEventListener('input',  calculateTotal);
elProjectDate.addEventListener('change', calculateTotal);
elHoursSlider.addEventListener('input',  calculateTotal);
elDiscountPct.addEventListener('input',  calculateTotal);
elTaxToggle.addEventListener('change',  calculateTotal);
elServiceCbs.forEach(cb => cb.addEventListener('change', calculateTotal));

// Button actions
document.getElementById('btn-sample').addEventListener('click', loadSampleClient);
document.getElementById('btn-reset').addEventListener('click',  resetForm);
document.getElementById('btn-save').addEventListener('click',   saveQuote);

// Manual Contribution: Clear red highlights once invalid input is entered
elClientName.addEventListener('input', () => {
  if (elClientName.value.trim() !== ''){
    elClientName.classList.remove('input-error');
  }
  calculateTotal();
});

// Manual Contribution: Clear red highlights once invalid input is entered
elProjectDate.addEventListener('change', () => {
  if (elProjectDate.value){
    elProjectDate.classList.remove('input-error');
  }
  calculateTotal();
});

// Manual Contribution: Clamp discount between 0 and 100 percent
elDiscountPct.addEventListener('input', () => {
  const val = parseFloat(elDiscountPct.value);
  if (val > 100) elDiscountPct.value = 100;
  if (val < 0) elDiscountPct.value = 0;
  calculateTotal();
});

// Manual Contribution: Re-renders with chosen currency
elCurrencySelect.addEventListener('change', () => {
  updateFormPriceHints();
  calculateTotal();
  loadQuotes();
});

// ============================================================
// Initialisation — run when the DOM is ready
// ============================================================
// Manual Contribution: Disable Past dates in browser
elProjectDate.min = new Date().toLocaleDateString('en-CA');
calculateTotal(); // render invoice in its default empty state
loadQuotes();     // populate the saved-quotes table from the API
