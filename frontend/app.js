(() => {
  'use strict';

  // Point at the backend — when running through nginx proxy, use relative paths
  const API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:3001/api'
    : '/api';

  // DOM refs
  const form = document.getElementById('ticket-form');
  const textarea = document.getElementById('ticket-message');
  const charCount = document.getElementById('char-current');
  const btnSubmit = document.getElementById('btn-submit');
  const btnLoader = document.getElementById('btn-loader');
  const btnClear = document.getElementById('btn-clear');
  const errorBanner = document.getElementById('error-banner');
  const errorText = document.getElementById('error-text');
  const resultSection = document.getElementById('result-section');
  const historyLoading = document.getElementById('history-loading');
  const historyEmpty = document.getElementById('history-empty');
  const historyError = document.getElementById('history-error');
  const historyErrorText = document.getElementById('history-error-text');
  const tableWrapper = document.getElementById('history-table-wrapper');
  const tbody = document.getElementById('ticket-tbody');
  const btnRefresh = document.getElementById('btn-refresh');
  const btnRetry = document.getElementById('btn-retry');
  const statusDot = document.getElementById('api-status-dot');
  const statusText = document.getElementById('api-status-text');

  // helpers
  function showError(msg) {
    errorText.textContent = msg;
    errorBanner.hidden = false;
  }
  function hideError() { errorBanner.hidden = true; }

  function setLoading(on) {
    btnSubmit.disabled = on;
    btnSubmit.querySelector('.btn-text').hidden = on;
    btnLoader.hidden = !on;
  }

  function escapeHtml(str) {
    const el = document.createElement('div');
    el.textContent = str;
    return el.innerHTML;
  }

  function truncate(str, max) {
    if (!str) return '';
    return str.length > max ? str.slice(0, max) + '...' : str;
  }

  function timeAgo(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d)) return dateStr;
    const diff = Date.now() - d.getTime();
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function categoryClass(cat) {
    return 'category-' + (cat || 'Other').replace(/\s+/g, '-');
  }

  // Render the result panel after a new analysis
  function showResult(data) {
    document.getElementById('res-category-val').innerHTML =
      `<span class="category-badge ${categoryClass(data.category)}">${data.category}</span>`;

    document.getElementById('res-priority-val').innerHTML =
      `<span class="priority-badge priority-${data.priority}">${data.priority}</span>`;

    document.getElementById('res-urgency-val').innerHTML = data.urgency
      ? '<span class="urgency-yes">Urgent</span>'
      : '<span class="urgency-no">Normal</span>';

    const pct = Math.round(data.confidence * 100);
    document.getElementById('res-confidence-val').innerHTML =
      `<div class="confidence-bar-wrapper"><span>${pct}%</span><div class="confidence-bar"><div class="confidence-fill" style="width:${pct}%"></div></div></div>`;

    const kwSection = document.getElementById('res-keywords-section');
    const kwContainer = document.getElementById('res-keywords');
    if (data.keywords && data.keywords.length) {
      kwContainer.innerHTML = data.keywords.map(k => `<span class="keyword-chip">${k}</span>`).join('');
      kwSection.hidden = false;
    } else {
      kwSection.hidden = true;
    }

    document.getElementById('res-security-banner').hidden = !data.isSecurityEscalation;
    resultSection.hidden = false;
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // Render the history table
  function renderHistory(tickets) {
    historyLoading.hidden = true;
    historyError.hidden = true;

    if (!tickets || tickets.length === 0) {
      historyEmpty.hidden = false;
      tableWrapper.hidden = true;
      return;
    }

    historyEmpty.hidden = true;
    tableWrapper.hidden = false;

    tbody.innerHTML = tickets.map(t => `
      <tr>
        <td class="message-cell" title="${escapeHtml(t.message)}">${escapeHtml(truncate(t.message, 80))}</td>
        <td><span class="category-badge ${categoryClass(t.category)}">${t.category}</span></td>
        <td><span class="priority-badge priority-${t.priority}">${t.priority}</span></td>
        <td>${t.urgency ? '<span class="urgency-yes">Urgent</span>' : '<span class="urgency-no">Normal</span>'}</td>
        <td>${Math.round(t.confidence * 100)}%</td>
        <td class="time-cell">${timeAgo(t.createdAt)}</td>
      </tr>
    `).join('');
  }

  // API calls
  async function analyzeTicket(message) {
    const res = await fetch(API_BASE + '/tickets/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || data.error || 'Analysis failed');
    return data;
  }

  async function fetchTickets() {
    const res = await fetch(API_BASE + '/tickets?limit=50');
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Failed to fetch tickets');
    return data.tickets;
  }

  async function checkHealth() {
    try {
      const healthUrl = API_BASE.replace('/api', '') + '/health';
      const res = await fetch(healthUrl, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        statusDot.className = 'status-dot online';
        statusText.textContent = 'API Online';
      } else {
        throw new Error();
      }
    } catch {
      statusDot.className = 'status-dot offline';
      statusText.textContent = 'API Offline';
    }
  }

  async function loadHistory() {
    historyLoading.hidden = false;
    historyEmpty.hidden = true;
    historyError.hidden = true;
    tableWrapper.hidden = true;

    try {
      const tickets = await fetchTickets();
      renderHistory(tickets);
    } catch (err) {
      historyLoading.hidden = true;
      historyError.hidden = false;
      historyErrorText.textContent = err.message;
    }
  }

  // Event listeners
  textarea.addEventListener('input', () => {
    charCount.textContent = textarea.value.length;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();
    const msg = textarea.value.trim();
    if (!msg) {
      showError('Please enter a ticket message.');
      return;
    }
    setLoading(true);
    try {
      const result = await analyzeTicket(msg);
      showResult(result);
      await loadHistory();
    } catch (err) {
      showError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  });

  btnClear.addEventListener('click', () => {
    textarea.value = '';
    charCount.textContent = '0';
    hideError();
    resultSection.hidden = true;
  });

  btnRefresh.addEventListener('click', () => {
    btnRefresh.classList.add('spinning');
    loadHistory().finally(() => {
      setTimeout(() => btnRefresh.classList.remove('spinning'), 600);
    });
  });

  btnRetry.addEventListener('click', loadHistory);

  // Init
  checkHealth();
  loadHistory();
  setInterval(checkHealth, 30000);
})();
