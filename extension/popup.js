import { t, language, localizeDocument } from './i18n.js';
import { normalizeSettings, eligible, domainGroups, buildMatchingGroups } from './core.js';
import { icon, mountIcons, setStatus } from './ui.js';
localizeDocument();
mountIcons();
const button = document.querySelector('#group');
const ungroupButton = document.querySelector('#ungroup');
const status = document.querySelector('#status');
const badgeTones = ['sage', 'moss', 'slate', 'amber', 'clay', 'plum'];
let currentWindowId;
let busy = false;
let available = 0;
function domainTone(domain) {
  let hash = 0;
  for (let i = 0; i < domain.length; i++) hash = (hash * 31 + domain.charCodeAt(i)) >>> 0;
  return badgeTones[hash % badgeTones.length];
}
function domainInitial(domain) {
  const clean = domain.replace(/^www\./, '');
  return (clean[0] || '?').toUpperCase();
}
function setBusy(value) {
  busy = value;
  button.disabled = busy || available === 0;
  ungroupButton.disabled = busy;
  button.setAttribute('aria-busy', String(busy));
}
async function refreshTabs(prefetchedTabs) {
  const tabs = prefetchedTabs ?? await chrome.tabs.query(currentWindowId !== undefined ? { windowId: currentWindowId } : { currentWindow: true });
  const candidates = tabs.filter(eligible);
  available = candidates.length;
  document.querySelector('#count').textContent = available;
  document.querySelector('#group-count').textContent = new Set(tabs.filter(tab => tab.groupId !== -1).map(tab => tab.groupId)).size;
  document.querySelector('#pinned-count').textContent = tabs.filter(tab => tab.pinned).length;
  const groups = domainGroups(candidates).sort((a, b) => b.tabs.length - a.tabs.length);
  const matchingGroups = buildMatchingGroups(tabs);
  document.querySelector('#domain-count').textContent = groups.length ? t('domainsCount', { count: groups.length }) : '';
  const list = document.querySelector('#domains');
  const fragment = document.createDocumentFragment();
  if (!groups.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = icon('check');
    empty.append(t('empty'));
    fragment.append(empty);
  }
  for (const group of groups) {
    const row = document.createElement('div');
    row.className = 'domain-row';
    const badge = document.createElement('span');
    badge.className = 'domain-badge';
    badge.dataset.tone = domainTone(group.domain);
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = domainInitial(group.domain);
    const meta = document.createElement('span');
    meta.className = 'domain-meta';
    const name = document.createElement('span');
    name.className = 'domain-name';
    name.textContent = group.domain;
    name.title = group.domain;
    meta.append(name);
    if (matchingGroups.has(group.domain)) {
      const pill = document.createElement('span');
      pill.className = 'join-pill';
      pill.textContent = t('joinsGroup');
      meta.append(pill);
    }
    const count = document.createElement('span');
    count.className = 'domain-tabs';
    const ticks = document.createElement('span');
    ticks.className = 'tab-ticks';
    ticks.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < Math.min(group.tabs.length, 5); i++) ticks.append(document.createElement('i'));
    count.append(ticks, String(group.tabs.length));
    count.setAttribute('aria-label', t('tabsCount', { count: group.tabs.length }));
    row.append(badge, meta, count);
    fragment.append(row);
  }
  list.replaceChildren(fragment);
  setBusy(busy);
}
function renderSettings(saved) {
  const settings = normalizeSettings(saved);
  const configured = Boolean(settings.model && settings.apiKey);
  document.querySelector('#provider-name').textContent = configured ? t(settings.provider === 'anthropic' ? 'anthropicCompatible' : 'openaiCompatible') : t('unconfigured');
  document.querySelector('#provider-link').dataset.configured = String(configured);
  document.querySelector('#schedule-label').textContent = settings.automatic ? t('everySeconds', { count: settings.intervalSeconds }) : t('manual');
}
for (const id of ['settings', 'provider-link', 'schedule-link']) document.getElementById(id).onclick = () => chrome.runtime.openOptionsPage();
function render(value) {
  if (!value || value.locale !== language()) return;
  const active = value.running && Date.now() - (value.updated || value.started) < 240000;
  setBusy(active);
  setStatus(status, value.error || value.message || '', active ? 'busy' : value.error ? 'error' : 'success');
}
const [currentWindow, stored, initialTabs] = await Promise.all([
  chrome.windows.getCurrent(),
  chrome.storage.local.get(['status', 'settings']),
  chrome.tabs.query({ currentWindow: true }),
]);
currentWindowId = currentWindow.id;
renderSettings(stored.settings);
render(stored.status);
await refreshTabs(initialTabs);
chrome.storage.onChanged.addListener(changes => {
  if (changes.status) { render(changes.status.newValue); if (!changes.status.newValue?.running) refreshTabs(); }
  if (changes.settings) renderSettings(changes.settings.newValue);
});
async function perform(type) {
  setBusy(true);
  setStatus(status, type === 'ungroupAll' ? t('ungrouping') : t('organizing'), 'busy');
  try {
    const response = await chrome.runtime.sendMessage({ type, windowId: currentWindowId });
    if (!response) throw new Error(t('backgroundUnavailable'));
    if (response.error) throw new Error(response.error);
    render(response.result);
    await refreshTabs();
  } catch (error) {
    setStatus(status, /Receiving end does not exist|Could not establish connection/.test(error.message) ? t('backgroundUnavailable') : error.message, 'error');
  } finally { setBusy(false); }
}
button.onclick = () => perform('group');
ungroupButton.onclick = () => perform('ungroupAll');
