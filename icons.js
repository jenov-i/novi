'use strict';

/* Icônes et petits utilitaires partagés par le renderer
   Charte « facettes » : contours géométriques 24 px + aplats translucides,
   écho au monogramme N angulaire de novi. */

(() => {

const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const S2 = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

const ICONS = {
  /* Marque : N angulaire (deux facettes) — recadré sur le tracé */
  logo: '<svg viewBox="122 180 268 152" fill="currentColor" aria-hidden="true"><path d="M122.9 181.3h55.6l94.9 94.9v54.5h-63.3l-87.2-89.3z"/><path d="M239.7 181.3h55.6l93.8 93.8v55.6h-59.4l-90-90z"/></svg>',

  /* --- Transport --- */
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.8 5.1v13.8a1.25 1.25 0 0 0 1.93 1.05l10.6-6.9a1.25 1.25 0 0 0 0-2.1L9.73 4.05A1.25 1.25 0 0 0 7.8 5.1z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.2" y="4.4" width="4.1" height="15.2" rx="1.5"/><rect x="13.7" y="4.4" width="4.1" height="15.2" rx="1.5"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="4.6" y="5.4" width="2.6" height="13.2" rx="1.3"/><path d="M19.2 6.4v11.2a1 1 0 0 1-1.6.8l-9.2-5.6a1 1 0 0 1 0-1.7l9.2-5.6a1 1 0 0 1 1.6.9z"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="16.8" y="5.4" width="2.6" height="13.2" rx="1.3"/><path d="M4.8 6.4v11.2a1 1 0 0 0 1.6.8l9.2-5.6a1 1 0 0 0 0-1.7l-9.2-5.6a1 1 0 0 0-1.6.9z"/></svg>',
  shuffle: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M16.4 3.6h4.1a.8.8 0 0 1 .8.8v4.1"/><path d="M3.6 20.4 20.4 3.6"/><path d="M20.8 15.5v4.1a.8.8 0 0 1-.8.8h-4.1"/><path d="M15.2 15.2l5.6 5.6"/><path d="M3.6 3.6l5.1 5.1"/></svg>`,
  repeat: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M16.8 3.4 20.4 7l-3.6 3.6"/><path d="M3.6 12V10a3 3 0 0 1 3-3h13.8"/><path d="M7.2 20.6 3.6 17l3.6-3.6"/><path d="M20.4 12v2a3 3 0 0 1-3 3H3.6"/></svg>`,
  volume: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M3.8 9.2v5.6a1 1 0 0 0 1 1h2.1l3.5 2.9a.8.8 0 0 0 1.3-.62V5.9a.8.8 0 0 0-1.3-.62L6.9 8.2H4.8a1 1 0 0 0-1 1z" fill="currentColor" stroke="none"/><path d="M15.4 9a4.2 4.2 0 0 1 0 6"/><path d="M18.1 6.4a8.1 8.1 0 0 1 0 11.2"/></svg>`,
  volumeOff: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M3.8 9.2v5.6a1 1 0 0 0 1 1h2.1l3.5 2.9a.8.8 0 0 0 1.3-.62V5.9a.8.8 0 0 0-1.3-.62L6.9 8.2H4.8a1 1 0 0 0-1 1z" fill="currentColor" stroke="none"/><path d="M15.4 9.4l5 5.2M20.4 9.4l-5 5.2"/></svg>`,
  automix: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M3.4 8.2c3.7 0 4.7 7.6 8.6 7.6s4.9-7.6 8.6-7.6"/><path d="M3.4 15.8c3.7 0 4.7-7.6 8.6-7.6s4.9 7.6 8.6 7.6" opacity=".45"/></svg>`,

  /* --- Bibliothèque / navigation --- */
  listen: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5.2" fill="currentColor" stroke="none" opacity=".13"/><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5.2"/><path d="M7.2 12h1.9l1.5-3.6 2.3 7.2 1.6-3.6h2.3"/></svg>`,
  note: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 17.6V6.2l10-2v11.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><ellipse cx="6.2" cy="17.6" rx="3.1" ry="2.5"/><ellipse cx="16.2" cy="15.6" rx="3.1" ry="2.5"/></svg>',
  album: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><circle cx="12" cy="12" r="8.6"/><path d="M12 3.4a8.6 8.6 0 0 1 0 17.2z" fill="currentColor" stroke="none" opacity=".22"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/><path d="M12 6.8a5.2 5.2 0 0 1 5.2 5.2" opacity=".65"/></svg>`,
  artist: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><rect x="9" y="3.2" width="6" height="10.6" rx="3"/><path d="M12 3.2a3 3 0 0 1 3 3v4.6a3 3 0 0 1-3 3z" fill="currentColor" stroke="none" opacity=".28"/><path d="M5.6 11.2a6.4 6.4 0 0 0 12.8 0"/><path d="M12 17.6v3.2M8.6 20.8h6.8"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path class="hf" d="M12 6.2c.8-1.1 2.1-1.7 3.5-1.7 2.8 0 5 2.2 5 4.9 0 4.8-4.9 8.5-7.8 10.66-.2.16-.45.24-.7.24z" fill="currentColor" stroke="none" opacity=".24"/><path class="hm" d="M12 20.3c-.25 0-.5-.08-.7-.24C8.4 17.9 3.5 14.2 3.5 9.4 3.5 6.7 5.7 4.5 8.5 4.5c1.4 0 2.7.6 3.5 1.7.8-1.1 2.1-1.7 3.5-1.7 2.8 0 5 2.2 5 4.9 0 4.8-4.9 8.5-7.8 10.66-.2.16-.45.24-.7.24z"/></svg>`,
  heartFill: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.3c-.25 0-.5-.08-.7-.24C8.4 17.9 3.5 14.2 3.5 9.4 3.5 6.7 5.7 4.5 8.5 4.5c1.4 0 2.7.6 3.5 1.7.8-1.1 2.1-1.7 3.5-1.7 2.8 0 5 2.2 5 4.9 0 4.8-4.9 8.5-7.8 10.66-.2.16-.45.24-.7.24z"/><path d="M12 6.2c.8-1.1 2.1-1.7 3.5-1.7 2.8 0 5 2.2 5 4.9 0 4.8-4.9 8.5-7.8 10.66-.2.16-.45.24-.7.24z" fill="#fff" opacity=".16"/></svg>',
  playlist: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M4 6.5h12M4 11.5h9.5M4 16.5h7"/><path d="M15.4 13.6v6.8a.8.8 0 0 0 1.25.66l5-3.4a.8.8 0 0 0 0-1.32l-5-3.4a.8.8 0 0 0-1.25.66z" fill="currentColor" stroke="none"/></svg>`,
  folder: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M3.5 10.4h17v6.6a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2z" fill="currentColor" stroke="none" opacity=".2"/><path d="M3.5 7.2a2.2 2.2 0 0 1 2.2-2.2h3.5l2 2h7.1a2.2 2.2 0 0 1 2.2 2.2v7.6a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2z"/></svg>`,
  lyrics: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M4.4 4h15.2a1.8 1.8 0 0 1 1.8 1.8v9.4a1.8 1.8 0 0 1-1.8 1.8h-8.2l-4.8 3.4V17H4.4a1.8 1.8 0 0 1-1.8-1.8V5.8A1.8 1.8 0 0 1 4.4 4z" fill="currentColor" stroke="none" opacity=".14"/><path d="M4.4 4h15.2a1.8 1.8 0 0 1 1.8 1.8v9.4a1.8 1.8 0 0 1-1.8 1.8h-8.2l-4.8 3.4V17H4.4a1.8 1.8 0 0 1-1.8-1.8V5.8A1.8 1.8 0 0 1 4.4 4z"/><path d="M7.2 8.3h9.6M7.2 11.9h5.8" stroke-width="1.9"/></svg>`,
  nowplaying: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M9 4.4H6.6a2.2 2.2 0 0 0-2.2 2.2V9"/><path d="M15 4.4h2.4a2.2 2.2 0 0 1 2.2 2.2V9"/><path d="M19.6 15v2.4a2.2 2.2 0 0 1-2.2 2.2H15"/><path d="M9 19.6H6.6a2.2 2.2 0 0 1-2.2-2.2V15"/><path d="M9.6 14.4l4.8-4.8M10.4 9.6h4v4"/></svg>`,

  /* --- Actions --- */
  plus: `<svg viewBox="0 0 24 24" ${S2} aria-hidden="true"><path d="M12 5.4v13.2M5.4 12h13.2"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M7.9 9.5h8.2l-.6 9.2a1.3 1.3 0 0 1-1.3 1.2H9.8a1.3 1.3 0 0 1-1.3-1.2z" fill="currentColor" stroke="none" opacity=".22"/><path d="M4.5 7h15M9.5 7V5.4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7"/><path d="M6.5 7l.8 11.6a1.6 1.6 0 0 0 1.6 1.4h6.2a1.6 1.6 0 0 0 1.6-1.4L17.5 7"/><path d="M10.3 10.8v5.2M13.7 10.8v5.2" opacity=".65"/></svg>`,
  edit: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M8.1 18.9l-3.9.9.9-3.9 9.7-9.7 3 3z" fill="currentColor" stroke="none" opacity=".18"/><path d="M4.2 19.8l.9-3.9L16.4 4.6a2 2 0 0 1 2.83 0l.17.17a2 2 0 0 1 0 2.83L8.1 18.9z"/><path d="M14.8 6.2l3 3"/><path d="M5.1 15.9l3 3" opacity=".65"/></svg>`,
  more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.2" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.8" cy="12" r="1.6"/></svg>',
  arrowRight: `<svg viewBox="0 0 24 24" ${S2} aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M4 7h8.4M17.6 7H20M4 12h2.4M11.6 12H20M4 17h9.4M18.6 17H20"/><circle cx="15" cy="7" r="2.3" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="2.3" fill="currentColor" stroke="none"/><circle cx="16" cy="17" r="2.3" fill="currentColor" stroke="none"/></svg>`,

  /* --- Fenêtre / navigation --- */
  menu: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><path d="M3.2 8.6A4 4 0 0 1 7.2 4.6h2.4v14.8H7.2a4 4 0 0 1-4-4z" fill="currentColor" stroke="none" opacity=".24"/><rect x="3.2" y="4.6" width="17.6" height="14.8" rx="4"/><path d="M9.6 4.6v14.8"/></svg>`,
  back: `<svg viewBox="0 0 24 24" ${S2} aria-hidden="true"><path d="M14.4 5.6 8 12l6.4 6.4"/></svg>`,
  chevronDown: `<svg viewBox="0 0 24 24" ${S2} aria-hidden="true"><path d="M6.2 9.4 12 15.2l5.8-5.8"/></svg>`,
  search: `<svg viewBox="0 0 24 24" ${S} aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="M10.8 4a6.8 6.8 0 0 1 0 13.6z" fill="currentColor" stroke="none" opacity=".22"/><path d="M15.8 15.8l4.2 4.2" stroke-width="2"/></svg>`,
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>',
  min: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg>',
  max: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="5.4" y="5.4" width="13.2" height="13.2" rx="3.2"/></svg>'
};

/* Remplace les <... data-icon="nom"> du HTML par leur SVG */
function hydrateIcons(root) {
  (root || document).querySelectorAll('[data-icon]').forEach((node) => {
    const icon = ICONS[node.getAttribute('data-icon')];
    if (icon && !node.querySelector('svg')) node.innerHTML = icon;
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => hydrateIcons());
} else {
  hydrateIcons();
}

/* Dégradés de secours quand une pochette est absente */
const GRADIENTS = [
  ['#ff6482', '#c9184a'],
  ['#ff9f0a', '#ff375f'],
  ['#5e5ce6', '#bf5af2'],
  ['#0a84ff', '#5ac8fa'],
  ['#30d158', '#0a84ff'],
  ['#ffd60a', '#ff9f0a'],
  ['#bf5af2', '#5e5ce6'],
  ['#ff453a', '#ff9f0a']
];

function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function gradientFor(seed) {
  const idx = hashString(String(seed || 'novi')) % GRADIENTS.length;
  return GRADIENTS[idx];
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDuration(sec) {
  if (!sec || !isFinite(sec) || sec < 0) return '0:00';
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

function formatTotalDuration(sec) {
  const s = Math.round(sec || 0);
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

function formatSize(bytes) {
  if (!bytes) return '0 o';
  const k = 1024;
  const sizes = ['o', 'Ko', 'Mo', 'Go'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

/* Pochette (image réelle ou dégradé avec note) */
function artHtml(coverUrl, seed, extraClass) {
  const cls = extraClass ? ' ' + extraClass : '';
  if (coverUrl) {
    return `<img class="art${cls}" src="${escapeHtml(coverUrl)}" alt="" draggable="false" loading="lazy" />`;
  }
  const g = gradientFor(seed);
  return `<div class="art art-ph${cls}" style="--g1:${g[0]};--g2:${g[1]}" aria-hidden="true"><span>${ICONS.note}</span></div>`;
}

function artBlock(coverUrl, seed, extraClass) {
  if (coverUrl) {
    return `<img class="art${extraClass ? ' ' + extraClass : ''}" src="${escapeHtml(coverUrl)}" alt="" draggable="false" loading="lazy" />`;
  }
  const g = gradientFor(seed);
  return `<div class="art art-ph${extraClass ? ' ' + extraClass : ''}" style="--g1:${g[0]};--g2:${g[1]}" aria-hidden="true">${ICONS.note}</div>`;
}

window.NoviUI = {
  ICONS,
  hydrateIcons,
  gradientFor,
  escapeHtml,
  formatDuration,
  formatTotalDuration,
  formatSize,
  artHtml,
  artBlock
};

})();
