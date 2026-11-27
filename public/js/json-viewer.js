import { escapeHtml } from './format.js';

/**
 * Lightweight JSON syntax highlighter. Tokens are escaped before they are
 * wrapped in spans, so response text can never inject markup.
 */
export function highlightJson(json) {
  const tokenPattern =
    /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"\s*:?)|(\btrue\b|\bfalse\b|\bnull\b)|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

  let output = '';
  let lastIndex = 0;

  for (const match of String(json).matchAll(tokenPattern)) {
    output += escapeHtml(String(json).slice(lastIndex, match.index));

    const token = match[0];
    let className = 'json-number';

    if (match[1]) {
      className = /:\s*$/.test(token) ? 'json-key' : 'json-string';
    } else if (match[2]) {
      className = 'json-literal';
    }

    output += `<span class="${className}">${escapeHtml(token)}</span>`;
    lastIndex = match.index + token.length;
  }

  output += escapeHtml(String(json).slice(lastIndex));
  return output;
}

async function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy path when clipboard permission is denied.
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }

  textarea.remove();
  return copied;
}

export function createJsonViewer(root) {
  if (!root) return null;

  const formattedEl = root.querySelector('#json-formatted');
  const rawEl = root.querySelector('#json-raw');
  const emptyEl = root.querySelector('#json-empty');
  const copyButton = root.querySelector('#copy-json');
  const copyLabel = root.querySelector('#copy-label');
  const copyStatus = root.querySelector('#copy-status');
  const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
  const panels = {
    formatted: root.querySelector('#panel-formatted'),
    raw: root.querySelector('#panel-raw')
  };

  let formattedText = '';
  let rawText = '';
  let activeTab = 'formatted';
  let hasData = false;
  let feedbackTimer = null;

  function setActiveTab(name, focus = false) {
    if (!panels[name]) return;
    activeTab = name;

    for (const tab of tabs) {
      const selected = tab.dataset.tab === name;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) tab.focus();
    }

    for (const [key, panel] of Object.entries(panels)) {
      panel.hidden = key !== name;
    }

    if (panels[name]) panels[name].scrollTop = 0;
  }

  function update(data, rawResponse) {
    formattedText = JSON.stringify(data, null, 2);
    rawText = String(rawResponse ?? '');
    hasData = true;

    formattedEl.innerHTML = highlightJson(formattedText);
    rawEl.textContent = rawText;
    emptyEl.hidden = true;
    copyButton.disabled = false;

    setActiveTab(activeTab);
  }

  function setFeedback(success) {
    if (feedbackTimer) clearTimeout(feedbackTimer);

    copyLabel.textContent = success ? 'Copied!' : 'Copy failed';
    copyButton.classList.toggle('is-copied', success);
    copyStatus.textContent = success
      ? `${activeTab === 'raw' ? 'Raw' : 'Formatted'} JSON copied to clipboard.`
      : 'Copy failed. Please try again.';

    feedbackTimer = setTimeout(() => {
      copyLabel.textContent = 'Copy JSON';
      copyButton.classList.remove('is-copied');
      feedbackTimer = null;
    }, 1800);
  }

  async function copyActive() {
    if (!hasData) return;
    const text = activeTab === 'raw' ? rawText : formattedText;
    setFeedback(await copyText(text));
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => setActiveTab(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      const currentIndex = tabs.indexOf(tab);
      let nextIndex = null;

      if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabs.length - 1;

      if (nextIndex === null) return;
      event.preventDefault();
      setActiveTab(tabs[nextIndex].dataset.tab, true);
    });
  }

  copyButton.addEventListener('click', copyActive);

  return {
    update,
    setActiveTab,
    copyActive,
    getActiveText: () => (activeTab === 'raw' ? rawText : formattedText)
  };
}
