import { t, localizeDocument } from './i18n.js';
import { defaults, normalizeSettings, validateSettings } from './core.js';
import { icon, mountIcons, animateIn, setStatus } from './ui.js';
localizeDocument();
mountIcons();
const fields = Object.keys(defaults);
const form = document.querySelector('#form');
const status = document.querySelector('#status');
const provider = document.querySelector('#provider');
const intervalInput = document.querySelector('#intervalSeconds');
const presetChips = [...document.querySelectorAll('.preset-chip')];
const saved = normalizeSettings((await chrome.storage.local.get('settings')).settings);
for (const key of fields) {
  const element = document.getElementById(key);
  if (element.type === 'checkbox') element.checked = saved[key] ?? defaults[key];
  else element.value = saved[key] ?? defaults[key];
}
const providerDefaults = {
  openai: { baseUrl: defaults.baseUrl, model: '', apiKey: '' },
  anthropic: { baseUrl: 'https://api.anthropic.com/v1', model: '', apiKey: '' },
};
const drafts = {
  [saved.provider]: { baseUrl: saved.baseUrl, model: saved.model, apiKey: saved.apiKey },
};
function visibility() {
  document.querySelector(`input[name="providerChoice"][value="${provider.value}"]`).checked = true;
}
function syncPresets() {
  const current = Number(intervalInput.value);
  const automatic = document.querySelector('#automatic').checked;
  for (const chip of presetChips) {
    const active = Number(chip.dataset.seconds) === current;
    chip.setAttribute('aria-pressed', String(active));
    chip.disabled = !automatic;
  }
}
function scheduleState() {
  const automatic = document.querySelector('#automatic').checked;
  intervalInput.disabled = !automatic;
  document.querySelector('.interval-row').dataset.disabled = String(!automatic);
  syncPresets();
}
for (const radio of document.querySelectorAll('[name="providerChoice"]')) radio.onchange = () => {
  const previous = provider.value;
  drafts[previous] = {
    baseUrl: document.querySelector('#baseUrl').value,
    model: document.querySelector('#model').value,
    apiKey: document.querySelector('#apiKey').value,
  };
  provider.value = radio.value;
  const next = drafts[radio.value] || providerDefaults[radio.value];
  document.querySelector('#baseUrl').value = next.baseUrl;
  document.querySelector('#model').value = next.model;
  document.querySelector('#apiKey').value = next.apiKey;
  visibility();
  setStatus(status, t('unsaved'));
  animateIn('.connection-fields .field');
};
for (const chip of presetChips) chip.onclick = () => {
  intervalInput.value = chip.dataset.seconds;
  syncPresets();
  setStatus(status, t('unsaved'));
};
intervalInput.addEventListener('input', syncPresets);
document.querySelector('#automatic').onchange = () => {
  scheduleState();
  setStatus(status, t('unsaved'));
};
visibility();
scheduleState();
document.querySelector('#toggle-key').onclick = () => {
  const input = document.querySelector('#apiKey');
  const toggle = document.querySelector('#toggle-key');
  const visible = input.type === 'password';
  input.type = visible ? 'text' : 'password';
  toggle.setAttribute('aria-label', visible ? t('hideKey') : t('showKey'));
  toggle.setAttribute('aria-pressed', String(visible));
  toggle.innerHTML = icon(visible ? 'eyeOff' : 'eye');
};
form.addEventListener('input', () => setStatus(status, t('unsaved')));
const navLinks = [...document.querySelectorAll('.settings-nav nav a')];
function setActiveNav(href) {
  for (const item of navLinks) {
    if (item.getAttribute('href') === href) item.setAttribute('aria-current', 'true');
    else item.removeAttribute('aria-current');
  }
}
for (const link of navLinks) link.onclick = () => setActiveNav(link.getAttribute('href'));
setActiveNav('#connection');
if (typeof IntersectionObserver === 'function') {
  const observer = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    if (visible.length) setActiveNav('#' + visible[0].target.id);
  }, { rootMargin: '-20% 0px -60% 0px' });
  for (const section of document.querySelectorAll('.settings-section')) observer.observe(section);
}
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    form.requestSubmit();
  }
});
animateIn('.settings-nav, .settings-section, .save-bar');
form.onsubmit = async event => {
  event.preventDefault();
  const save = document.querySelector('#save');
  try {
    const settings = validateSettings(Object.fromEntries(fields.map(key => {
      const element = document.getElementById(key);
      return [key, element.type === 'checkbox' ? element.checked : element.value.trim()];
    })));
    {
      const granted = await chrome.permissions.request({ origins: [new URL(settings.baseUrl).origin + '/*'] });
      if (!granted) throw new Error(t('permissionDenied'));
    }
    save.disabled = true;
    await chrome.storage.local.set({ settings });
    drafts[settings.provider] = { baseUrl: settings.baseUrl, model: settings.model, apiKey: settings.apiKey };
    setStatus(status, t('saved'), 'success');
  } catch (error) { setStatus(status, error.message, 'error'); }
  finally { save.disabled = false; }
};
