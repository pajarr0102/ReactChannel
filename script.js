/* ═══════════════════════════════════════════════════════════════
   ReactFREEjar — script.js
   Free WhatsApp Channel Reaction Sender
   Developer: Pajar
   ═══════════════════════════════════════════════════════════════ */

'use strict';

/* ────────────────────────────────────────────────────────────────
   CONSTANTS
──────────────────────────────────────────────────────────────── */
const API_ENDPOINT = 'https://api-nanzz.my.id/docs/api/tools/react-ch-free.php';
const API_KEY      = 'nanasfree';
const MAX_DAILY    = 5;
const STORAGE_KEY  = 'reactfreejar_usage';
const REQUEST_TIMEOUT_MS = 20000; // 20s timeout

/* ────────────────────────────────────────────────────────────────
   DOM REFERENCES — cache once on DOMContentLoaded
──────────────────────────────────────────────────────────────── */
let DOM = {};

function cacheDom() {
  DOM = {
    urlInput:      document.getElementById('wa-url'),
    emojiInput:    document.getElementById('emoji-input'),
    sendBtn:       document.getElementById('send-btn'),
    btnDefault:    document.querySelector('.btn-default-state'),
    btnLoading:    document.querySelector('.btn-loading-state'),
    btnRipple:     document.querySelector('.btn-ripple-el'),
    limitText:     document.getElementById('limit-text'),
    limitDisplay:  document.getElementById('limit-display'),
    resultSection: document.getElementById('result-section'),
    resultGrid:    document.getElementById('result-grid'),
    resultBadge:   document.getElementById('result-status-badge'),
    resultBadgeTxt: document.getElementById('result-status-text'),
    limitOverlay:  document.getElementById('limit-overlay'),
    toastContainer: document.getElementById('toast-container'),
  };
}

/* ────────────────────────────────────────────────────────────────
   DAILY LIMIT SYSTEM (localStorage)
──────────────────────────────────────────────────────────────── */

/**
 * Get today's date string as YYYY-MM-DD
 */
function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Load usage from localStorage.
 * If the stored date differs from today, reset to 0.
 * @returns {{ date: string, count: number }}
 */
function loadUsage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data.date === todayKey()) return data;
    }
  } catch (_) { /* ignore parse errors */ }
  // No data or different day → fresh start
  return { date: todayKey(), count: 0 };
}

/**
 * Persist usage to localStorage.
 * @param {{ date: string, count: number }} usage
 */
function saveUsage(usage) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(usage));
  } catch (_) { /* storage unavailable */ }
}

/**
 * Increment today's request counter.
 * @returns {number} new count
 */
function incrementUsage() {
  const usage = loadUsage();
  usage.count = Math.min(usage.count + 1, MAX_DAILY);
  usage.date  = todayKey();
  saveUsage(usage);
  return usage.count;
}

/**
 * Check remaining requests.
 * @returns {number} requests left (0 to MAX_DAILY)
 */
function remaining() {
  const { count } = loadUsage();
  return Math.max(0, MAX_DAILY - count);
}

/**
 * Update the limit counter display and lock UI if needed.
 */
function refreshLimitDisplay() {
  const left = remaining();
  const used = MAX_DAILY - left;

  if (DOM.limitText) {
    DOM.limitText.textContent = `${left}/${MAX_DAILY}`;
  }

  // Color shift as limit runs low
  if (DOM.limitDisplay) {
    if (left === 0) {
      DOM.limitDisplay.style.color = '#ef4444';
    } else if (left <= 2) {
      DOM.limitDisplay.style.color = '#f59e0b';
    } else {
      DOM.limitDisplay.style.color = '';
    }
  }

  // Show fullscreen overlay and lock form if exhausted
  if (left === 0) {
    showLimitOverlay();
    lockForm();
  }
}

/**
 * Show fullscreen limit overlay (cannot be dismissed).
 */
function showLimitOverlay() {
  if (DOM.limitOverlay) {
    DOM.limitOverlay.hidden = false;
  }
}

/**
 * Disable all inputs and the send button.
 */
function lockForm() {
  if (DOM.urlInput)   DOM.urlInput.disabled   = true;
  if (DOM.emojiInput) DOM.emojiInput.disabled = true;
  if (DOM.sendBtn)    DOM.sendBtn.disabled    = true;
}

/* ────────────────────────────────────────────────────────────────
   TOAST NOTIFICATION SYSTEM
──────────────────────────────────────────────────────────────── */

const TOAST_ICONS = {
  success: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M2 6l3 3 5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  error: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  warning: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M6 2v5M6 9v.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  info: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <circle cx="6" cy="6" r="4.5" stroke="currentColor" stroke-width="1.5"/>
    <path d="M6 5.5v3M6 4v-.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,
};

/**
 * Show a toast notification.
 * @param {'success'|'error'|'warning'|'info'} type
 * @param {string} title
 * @param {string} [message]
 * @param {number} [duration=3800] ms before auto-dismiss
 */
function showToast(type, title, message = '', duration = 3800) {
  if (!DOM.toastContainer) return;

  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.setAttribute('role', 'alert');
  el.innerHTML = `
    <div class="toast-icon">${TOAST_ICONS[type] || TOAST_ICONS.info}</div>
    <div class="toast-body">
      <p class="toast-title">${escapeHtml(title)}</p>
      ${message ? `<p class="toast-msg">${escapeHtml(message)}</p>` : ''}
    </div>
  `;

  DOM.toastContainer.prepend(el);

  // Auto-dismiss
  const remove = () => {
    el.classList.add('toast-out');
    el.addEventListener('animationend', () => el.remove(), { once: true });
  };

  const timer = setTimeout(remove, duration);

  // Click to dismiss early
  el.addEventListener('click', () => {
    clearTimeout(timer);
    remove();
  });
}

/* ────────────────────────────────────────────────────────────────
   INPUT VALIDATION
──────────────────────────────────────────────────────────────── */

/**
 * Validate the two form inputs.
 * Shows a toast and returns false if invalid.
 * @returns {boolean}
 */
function validateInputs() {
  const url   = (DOM.urlInput?.value   || '').trim();
  const emoji = (DOM.emojiInput?.value || '').trim();

  if (!url) {
    showToast('error', 'URL Kosong', 'Masukkan URL WhatsApp Channel terlebih dahulu.');
    DOM.urlInput?.focus();
    return false;
  }

  if (!url.includes('whatsapp.com/channel/')) {
    showToast('error', 'URL Tidak Valid', 'URL harus mengandung whatsapp.com/channel/');
    DOM.urlInput?.focus();
    return false;
  }

  if (!emoji) {
    showToast('error', 'Emoji Kosong', 'Masukkan emoji reaction terlebih dahulu.');
    DOM.emojiInput?.focus();
    return false;
  }

  return true;
}

/* ────────────────────────────────────────────────────────────────
   LOADING STATE
──────────────────────────────────────────────────────────────── */

let _isLoading = false;

function setLoading(state) {
  _isLoading = state;
  if (!DOM.sendBtn) return;

  DOM.sendBtn.disabled = state;

  if (DOM.btnDefault) DOM.btnDefault.hidden  =  state;
  if (DOM.btnLoading) DOM.btnLoading.hidden  = !state;

  if (DOM.urlInput)   DOM.urlInput.disabled   = state;
  if (DOM.emojiInput) DOM.emojiInput.disabled = state;
}

/* ────────────────────────────────────────────────────────────────
   RIPPLE EFFECT
──────────────────────────────────────────────────────────────── */

/**
 * Trigger a ripple animation on the send button.
 * @param {MouseEvent|PointerEvent} e
 */
function triggerRipple(e) {
  const el = DOM.btnRipple;
  if (!el) return;

  const btn  = DOM.sendBtn;
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const x    = (e.clientX - rect.left - size / 2);
  const y    = (e.clientY - rect.top  - size / 2);

  el.style.cssText = `
    width: ${size}px;
    height: ${size}px;
    left: ${x}px;
    top: ${y}px;
  `;
  el.classList.remove('ripple-active');
  // Reflow to restart animation
  void el.offsetWidth;
  el.classList.add('ripple-active');
}

/* ────────────────────────────────────────────────────────────────
   API REQUEST
──────────────────────────────────────────────────────────────── */

/**
 * Send reaction via the external API.
 * Uses AbortController for timeout handling.
 * @param {string} url       - WhatsApp channel URL
 * @param {string} emojis    - Emoji reaction string
 * @returns {Promise<object>} API response JSON
 */
async function sendReaction(url, emojis) {
  const params = new URLSearchParams({ url, emojis, apikey: API_KEY });
  const fullUrl = `${API_ENDPOINT}?${params.toString()}`;

  const controller = new AbortController();
  const timeoutId  = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(fullUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'Accept': 'application/json' },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    return data;

  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error('Request timeout. Coba lagi.');
    }
    throw err;
  }
}

/* ────────────────────────────────────────────────────────────────
   RESULT CARD
──────────────────────────────────────────────────────────────── */

/**
 * Render the API response into the result card.
 * @param {object} data - API response
 */
function renderResult(data) {
  if (!DOM.resultGrid || !DOM.resultSection) return;

  const isSuccess = data.status === true || data.status === 'true';

  // Update status badge
  if (DOM.resultBadge) {
    DOM.resultBadge.className = `result-status-badge ${isSuccess ? 'success' : 'error'}`;
  }
  if (DOM.resultBadgeTxt) {
    DOM.resultBadgeTxt.textContent = isSuccess ? 'Success' : 'Error';
  }

  // Build rows
  const rows = [
    { key: 'Status',  val: isSuccess ? '✅ True' : '❌ False', type: 'text' },
    { key: 'Message', val: data.message  || '—', type: 'text' },
    { key: 'URL',     val: data.url      || '—', type: 'url'  },
    { key: 'Emoji',   val: data.emojis   || '—', type: 'emoji'},
  ];

  DOM.resultGrid.innerHTML = rows.map(row => {
    let valHtml;
    if (row.type === 'url' && row.val !== '—') {
      valHtml = `<a href="${escapeHtml(row.val)}" target="_blank" rel="noopener noreferrer">${escapeHtml(row.val)}</a>`;
    } else if (row.type === 'emoji') {
      valHtml = `<span class="result-emoji">${escapeHtml(row.val)}</span>`;
    } else {
      valHtml = escapeHtml(row.val);
    }
    return `
      <div class="result-row">
        <span class="result-row-key">${escapeHtml(row.key)}</span>
        <span class="result-row-val">${valHtml}</span>
      </div>
    `;
  }).join('');

  // Show with animation
  DOM.resultSection.hidden = false;
  DOM.resultSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ────────────────────────────────────────────────────────────────
   MAIN SEND HANDLER
──────────────────────────────────────────────────────────────── */

async function handleSend(e) {
  // Prevent double-click / spam
  if (_isLoading) return;

  // Trigger ripple animation
  triggerRipple(e);

  // Check daily limit BEFORE doing anything
  if (remaining() <= 0) {
    showLimitOverlay();
    lockForm();
    return;
  }

  // Validate inputs
  if (!validateInputs()) return;

  const url   = DOM.urlInput.value.trim();
  const emoji = DOM.emojiInput.value.trim();

  // Set loading state
  setLoading(true);

  try {
    // Call API
    const data = await sendReaction(url, emoji);

    // Increment counter AFTER successful request
    incrementUsage();
    refreshLimitDisplay();

    // Show result
    renderResult(data);

    const isSuccess = data.status === true || data.status === 'true';
    if (isSuccess) {
      showToast('success', 'Reaksi Terkirim!', data.message ? truncate(data.message, 80) : 'Request berhasil diproses.');
    } else {
      showToast('warning', 'Request Diproses', data.message ? truncate(data.message, 80) : 'Cek hasil di bawah.');
    }

  } catch (err) {
    console.error('[ReactFREEjar] API error:', err);
    showToast('error', 'Gagal Mengirim', err.message || 'Terjadi kesalahan. Coba lagi.');
  } finally {
    setLoading(false);
  }
}

/* ────────────────────────────────────────────────────────────────
   UTILITY HELPERS
──────────────────────────────────────────────────────────────── */

/**
 * Escape HTML special characters to prevent XSS.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  if (typeof str !== 'string') return String(str ?? '');
  return str
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;')
    .replace(/'/g,  '&#39;');
}

/**
 * Truncate a string with ellipsis.
 * @param {string} str
 * @param {number} max
 * @returns {string}
 */
function truncate(str, max) {
  if (!str || str.length <= max) return str;
  return str.slice(0, max) + '…';
}

/* ────────────────────────────────────────────────────────────────
   KEYBOARD SHORTCUTS
──────────────────────────────────────────────────────────────── */

function handleKeydown(e) {
  // Enter on emoji input → trigger send
  if (e.key === 'Enter' && document.activeElement === DOM.emojiInput) {
    e.preventDefault();
    DOM.sendBtn?.click();
  }
  // Enter on URL input → move to emoji
  if (e.key === 'Enter' && document.activeElement === DOM.urlInput) {
    e.preventDefault();
    DOM.emojiInput?.focus();
  }
}

/* ────────────────────────────────────────────────────────────────
   INIT
──────────────────────────────────────────────────────────────── */

function init() {
  cacheDom();
  refreshLimitDisplay();

  // Attach send button click
  if (DOM.sendBtn) {
    DOM.sendBtn.addEventListener('click', handleSend);
  }

  // Keyboard navigation
  document.addEventListener('keydown', handleKeydown);

  // Auto-trim URL input on blur
  if (DOM.urlInput) {
    DOM.urlInput.addEventListener('blur', () => {
      DOM.urlInput.value = DOM.urlInput.value.trim();
    });
  }

  // Clear result on input change (UX: don't show stale results)
  const clearResult = () => {
    if (DOM.resultSection && !DOM.resultSection.hidden) {
      DOM.resultSection.hidden = true;
    }
  };
  DOM.urlInput?.addEventListener('input', clearResult);
  DOM.emojiInput?.addEventListener('input', clearResult);
}

/* ────────────────────────────────────────────────────────────────
   BOOTSTRAP
──────────────────────────────────────────────────────────────── */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  // DOM already ready (e.g. script at bottom of body)
  init();
}
