'use strict';

/* ============================================================
   novi — renderer (état, lecteur AutoMix, thème, paroles, navigation)
   ============================================================ */

const API = window.novi;
const { ICONS, escapeHtml, formatDuration } = window.NoviUI;
const VIEWS = window.NoviViews;

const LS_FAV = 'novi.favorites';
const LS_PLAYLISTS = 'novi.playlists';
const LS_VOLUME = 'novi.volume';
const LS_AUTOMIX = 'novi.automix';
const LS_AUTOMIX_DUR = 'novi.automixDur';

const DEFAULT_THEME = {
  accent: '#fa2d48',
  accent2: '#ff6a85',
  bg1: '#1b1015',
  bg2: '#110a0e',
  glow1: '#fa2d48',
  glow2: '#ff6a85'
};

const state = {
  tracks: [],
  trackById: new Map(),
  albums: [],
  albumByKey: new Map(),
  artists: [],
  artistByName: new Map(),
  currentFolder: null,
  view: 'listen',
  detail: null,
  history: [],
  preSearch: null,
  searchActive: false,
  query: '',
  searchTracks: [],
  searchAlbums: [],
  searchArtists: [],
  favorites: [],
  playlists: [],
  queue: [],
  baseQueue: [],
  queueIndex: -1,
  currentTrack: null,
  playing: false,
  shuffle: false,
  repeat: 'off',
  automix: true,
  automixDur: 4,
  volume: 0.8,
  muted: false,
  scanning: false,
  scanProgress: { done: 0, total: 0 },
  nowPlayingOpen: false,
  lyricsOpen: false,
  scrolled: false
};

/* ---------- Moteur audio : deux platines pour l'AutoMix ---------- */
function makeDeck() {
  const a = new Audio();
  a.preload = 'auto';
  return { el: a, gain: 1, id: null };
}
const decks = [makeDeck(), makeDeck()];
decks[1].gain = 0;
let activeDeck = 0;
let fade = null;
let fadeToken = 0;
let prepareTimer = null;
const curDeck = () => decks[activeDeck];
const idleDeck = () => decks[1 - activeDeck];

const lyricsByTrack = new Map();
let currentLyrics = null;
let lyricsToken = 0;
let lyricsActiveIndex = -1;

const artPreload = new Map();
let bgActive = 0;
let bgToken = 0;

/* ---------- Éléments ---------- */
const $ = (id) => document.getElementById(id);
const el = {
  view: $('view'),
  viewScroll: $('view-scroll'),
  viewTitle: $('view-title'),
  back: $('btn-back'),
  menuBtn: $('btn-menu'),
  sidebar: $('sidebar'),
  sideNav: $('side-nav'),
  sideBackdrop: $('side-backdrop'),
  search: $('search'),
  searchClear: $('search-clear'),
  folderName: $('folder-name'),
  folderMeta: $('folder-meta'),
  playerArt: $('player-art'),
  playerTitle: $('player-title'),
  playerArtist: $('player-artist'),
  btnFav: $('btn-fav'),
  btnPlay: $('btn-play'),
  btnPrev: $('btn-prev'),
  btnNext: $('btn-next'),
  btnShuffle: $('btn-shuffle'),
  btnRepeat: $('btn-repeat'),
  btnMute: $('btn-mute'),
  btnNowPlaying: $('btn-nowplaying'),
  btnAutomix: $('btn-automix'),
  seek: $('seek'),
  volume: $('volume'),
  timeCurrent: $('time-current'),
  timeTotal: $('time-total'),
  playerLeft: $('player-left'),
  nowplaying: $('nowplaying'),
  npBg: $('np-bg'),
  npArt: $('np-art'),
  npTitle: $('np-title'),
  npArtist: $('np-artist'),
  npAlbum: $('np-album'),
  npSeek: $('np-seek'),
  npPlay: $('np-play'),
  npPrev: $('np-prev'),
  npNext: $('np-next'),
  npShuffle: $('np-shuffle'),
  npRepeat: $('np-repeat'),
  npFav: $('np-fav'),
  npClose: $('np-close'),
  npLyricsBtn: $('np-lyrics-btn'),
  npLyrics: $('np-lyrics'),
  lyricsScroll: $('lyrics-scroll'),
  npTimeCurrent: $('np-time-current'),
  npTimeTotal: $('np-time-total'),
  menuLayer: $('menu-layer'),
  modalLayer: $('modal-layer')
};

/* ---------- Persistance locale ---------- */
function loadLocal() {
  try { state.favorites = JSON.parse(localStorage.getItem(LS_FAV) || '[]'); } catch { state.favorites = []; }
  try { state.playlists = JSON.parse(localStorage.getItem(LS_PLAYLISTS) || '[]'); } catch { state.playlists = []; }
  const v = parseFloat(localStorage.getItem(LS_VOLUME));
  if (isFinite(v) && v >= 0 && v <= 1) state.volume = v;
  const am = localStorage.getItem(LS_AUTOMIX);
  if (am === '0' || am === '1') state.automix = am === '1';
  const amd = parseInt(localStorage.getItem(LS_AUTOMIX_DUR), 10);
  if ([2, 4, 6, 8].includes(amd)) state.automixDur = amd;
  applyDeckVolumes();
}
function saveFavorites() { localStorage.setItem(LS_FAV, JSON.stringify(state.favorites)); }
function savePlaylists() { localStorage.setItem(LS_PLAYLISTS, JSON.stringify(state.playlists)); }
function saveVolume() { localStorage.setItem(LS_VOLUME, String(state.volume)); }
function saveAutomix() {
  localStorage.setItem(LS_AUTOMIX, state.automix ? '1' : '0');
  localStorage.setItem(LS_AUTOMIX_DUR, String(state.automixDur));
}

/* ---------- Thème dynamique (pochette de la musique en cours) ---------- */
function lighten(hex, amt) {
  try {
    const c = String(hex).replace('#', '');
    const n = c.length === 3 ? c.split('').map(x => x + x).join('') : c;
    const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16);
    const mix = (v) => Math.round(v + (255 - v) * amt);
    return '#' + [mix(r), mix(g), mix(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  } catch {
    return '#ff5e7e';
  }
}

function themeFor(track) {
  if (track && track.theme) return track.theme;
  if (track && track.accent) {
    const a2 = lighten(track.accent, 0.22);
    return {
      accent: track.accent, accent2: a2,
      bg1: DEFAULT_THEME.bg1, bg2: DEFAULT_THEME.bg2,
      glow1: track.accent, glow2: a2
    };
  }
  return DEFAULT_THEME;
}

function applyTheme(track) {
  const t = themeFor(track);
  const root = document.documentElement.style;
  root.setProperty('--accent', t.accent || DEFAULT_THEME.accent);
  root.setProperty('--accent-2', t.accent2 || lighten(t.accent || DEFAULT_THEME.accent, 0.22));
  root.setProperty('--theme-bg1', t.bg1 || DEFAULT_THEME.bg1);
  root.setProperty('--theme-bg2', t.bg2 || DEFAULT_THEME.bg2);
  root.setProperty('--glow-1', t.glow1 || t.accent || DEFAULT_THEME.glow1);
  root.setProperty('--glow-2', t.glow2 || t.accent2 || DEFAULT_THEME.glow2);
}

/* ---------- Pochettes : fondu enchaîné sans clignotement ---------- */
function placeholderHtml(seed) {
  return NoviUI.artBlock(null, seed || 'novi', '');
}

function preloadArt(track) {
  if (!track || !track.coverUrl) return;
  if (artPreload.has(track.coverUrl)) return;
  const img = new Image();
  img.src = track.coverUrl;
  if (img.decode) img.decode().catch(() => {});
  artPreload.set(track.coverUrl, img);
  if (artPreload.size > 14) artPreload.delete(artPreload.keys().next().value);
}

function swapArt(container, token, nodeOrHtml) {
  if (Number(container.dataset.token) !== token) return;
  const layers = container.querySelectorAll('.art-layer');
  if (layers.length < 2) return;
  const active = Number(container.dataset.active) || 0;
  const next = 1 - active;
  const oldL = layers[active], newL = layers[next];
  newL.innerHTML = '';
  if (typeof nodeOrHtml === 'string') newL.innerHTML = nodeOrHtml;
  else newL.appendChild(nodeOrHtml);
  newL.style.zIndex = '2';
  oldL.style.zIndex = '1';
  void newL.offsetWidth;
  newL.classList.add('on');
  container.dataset.active = String(next);
  clearTimeout(container._artTimer);
  container._artTimer = setTimeout(() => {
    oldL.classList.remove('on');
    oldL.innerHTML = '';
  }, 620);
}

function setArt(container, coverUrl, seed) {
  if (!container) return;
  const key = coverUrl ? 'c:' + coverUrl : 'p:' + String(seed || 'novi');
  if (container.dataset.artKey === key) return;
  container.dataset.artKey = key;
  const token = (Number(container.dataset.token) || 0) + 1;
  container.dataset.token = String(token);
  if (coverUrl) {
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.className = 'art';
    img.decoding = 'async';
    img.onload = () => {
      if (Number(container.dataset.token) !== token) return;
      const apply = () => swapArt(container, token, img);
      if (img.decode) img.decode().then(apply).catch(apply);
      else apply();
    };
    img.onerror = () => swapArt(container, token, placeholderHtml(seed));
    img.src = coverUrl;
  } else {
    swapArt(container, token, placeholderHtml(seed));
  }
}

function fallbackGradient(track) {
  const g = NoviUI.gradientFor((track && (track.album || track.title || track.id)) || 'novi');
  return `linear-gradient(145deg, ${g[0]}, ${g[1]})`;
}

function setNpBg(track) {
  const key = track ? (track.coverUrl || 'g:' + (track.album || track.id)) : 'default';
  if (el.npBg.dataset.key === key) return;
  el.npBg.dataset.key = key;
  const layers = el.npBg.querySelectorAll('.np-bg-layer');
  const apply = (bg) => {
    const next = 1 - bgActive;
    layers[next].style.backgroundImage = bg;
    layers[next].classList.add('on');
    layers[bgActive].classList.remove('on');
    bgActive = next;
  };
  const token = ++bgToken;
  if (track && track.coverUrl) {
    const img = new Image();
    const done = () => { if (token === bgToken) apply(`url("${track.coverUrl}")`); };
    img.onload = done;
    img.onerror = () => { if (token === bgToken) apply(fallbackGradient(track)); };
    img.src = track.coverUrl;
    if (img.complete && img.naturalWidth) done();
  } else {
    apply(track ? fallbackGradient(track) : 'radial-gradient(60% 60% at 30% 20%, #3a1a2a, #120a10 70%, #09090c)');
  }
}

/* ---------- Construction de la bibliothèque ---------- */
function buildLibrary() {
  const albums = new Map();
  const artists = new Map();
  state.trackById = new Map();
  state.tracks = state.tracks.filter(t => t && t.id);
  state.tracks.forEach(t => {
    state.trackById.set(t.id, t);
    const artistName = t.albumArtist || t.artist || 'Artiste inconnu';
    const albumTitle = t.album || 'Album inconnu';
    const albumKey = artistName + '\u0000' + albumTitle;

    if (!albums.has(albumKey)) {
      albums.set(albumKey, {
        key: albumKey, title: albumTitle, artist: artistName,
        year: t.year || null, coverUrl: t.coverUrl || null, tracks: []
      });
    }
    const alb = albums.get(albumKey);
    alb.tracks.push(t);
    if (!alb.coverUrl && t.coverUrl) alb.coverUrl = t.coverUrl;
    if (!alb.year && t.year) alb.year = t.year;

    if (!artists.has(artistName)) {
      artists.set(artistName, { name: artistName, coverUrl: t.coverUrl || null, tracks: [], albums: [] });
    }
    const art = artists.get(artistName);
    art.tracks.push(t);
    if (!art.coverUrl && t.coverUrl) art.coverUrl = t.coverUrl;
  });

  state.albums = [...albums.values()].map(a => {
    a.tracks.sort((x, y) => {
      if (x.diskNo && y.diskNo && x.diskNo !== y.diskNo) return x.diskNo - y.diskNo;
      if (x.trackNo && y.trackNo) return x.trackNo - y.trackNo;
      if (x.trackNo) return -1;
      if (y.trackNo) return 1;
      return (x.title || '').localeCompare(y.title || '');
    });
    return a;
  }).sort((a, b) => a.title.localeCompare(b.title));

  state.albumByKey = new Map(state.albums.map(a => [a.key, a]));

  state.artists = [...artists.values()].map(a => {
    a.tracks.sort((x, y) => (x.title || '').localeCompare(y.title || ''));
    return a;
  }).sort((a, b) => a.name.localeCompare(b.name));

  state.artistByName = new Map(state.artists.map(a => [a.name, a]));

  state.favorites = state.favorites.filter(id => state.trackById.has(id));
  state.playlists.forEach(p => { p.trackIds = p.trackIds.filter(id => state.trackById.has(id)); });
}

/* ---------- Listes par contexte ---------- */
function recentTracks() {
  return [...state.tracks].sort((a, b) => (b.modified || 0) - (a.modified || 0));
}

function resolveList(ctx) {
  if (!ctx) return state.tracks;
  if (ctx === 'all') return state.tracks;
  if (ctx === 'recent') return recentTracks();
  if (ctx === 'favorites') return state.tracks.filter(t => state.favorites.includes(t.id));
  if (ctx === 'search') return state.searchTracks;
  if (ctx.startsWith('album:')) {
    const a = state.albumByKey.get(ctx.slice(6));
    return a ? a.tracks : [];
  }
  if (ctx.startsWith('artist:')) {
    const a = state.artistByName.get(ctx.slice(7));
    return a ? a.tracks : [];
  }
  if (ctx.startsWith('playlist:')) {
    const p = state.playlists.find(x => x.id === ctx.slice(9));
    return p ? p.trackIds.map(id => state.trackById.get(id)).filter(Boolean) : [];
  }
  return state.tracks;
}

/* ---------- Navigation ---------- */
const VIEW_TITLES = {
  listen: 'Écouter', songs: 'Chansons', albums: 'Albums', artists: 'Artistes',
  favorites: 'Favoris', playlists: 'Playlists', settings: 'Réglages', search: 'Recherche'
};
const VIEW_NAV = {
  listen: 'listen', songs: 'songs', albums: 'albums', artists: 'artists',
  favorites: 'favorites', playlists: 'playlists', settings: 'settings'
};

function currentTitle() {
  if (state.view === 'album' && state.detail) {
    const a = state.albumByKey.get(state.detail);
    return a ? a.title : 'Album';
  }
  if (state.view === 'artist' && state.detail) return state.detail;
  if (state.view === 'playlist' && state.detail) {
    const p = state.playlists.find(x => x.id === state.detail);
    return p ? p.name : 'Playlist';
  }
  return VIEW_TITLES[state.view] || 'novi';
}

function activeNavKey() {
  if (state.view === 'album') return 'albums';
  if (state.view === 'artist') return 'artists';
  if (state.view === 'playlist') return 'playlists';
  if (state.view === 'search') {
    const base = state.preSearch ? state.preSearch.view : null;
    return VIEW_NAV[base] || '';
  }
  return VIEW_NAV[state.view] || '';
}

function snapshot() {
  return {
    view: state.view,
    detail: state.detail,
    query: state.query,
    searchActive: state.searchActive || state.view === 'search',
    preSearch: state.preSearch
  };
}

function go(view, detail = null, opts = {}) {
  const isSame = state.view === view && state.detail === detail && !state.searchActive;
  if (!isSame && !opts.replace) {
    state.history.push(snapshot());
    if (state.history.length > 40) state.history.shift();
  }
  state.view = view;
  state.detail = detail;
  state.searchActive = view === 'search';
  if (view !== 'search') state.preSearch = null;
  if (view !== 'search') {
    state.query = '';
    el.search.value = '';
    el.searchClear.hidden = true;
  }
  renderAll();
}

function goRoot(view) {
  state.history = [];
  clearSearchSilently();
  state.view = view;
  state.detail = null;
  state.searchActive = false;
  state.preSearch = null;
  state.query = '';
  el.search.value = '';
  el.searchClear.hidden = true;
  renderAll();
}

function back() {
  if (!state.history.length) return;
  const prev = state.history.pop();
  state.view = prev.view;
  state.detail = prev.detail;
  state.query = prev.query || '';
  state.searchActive = !!prev.searchActive || prev.view === 'search';
  state.preSearch = prev.preSearch || null;
  el.search.value = state.query;
  el.searchClear.hidden = !state.query;
  if (state.view === 'search') computeSearch();
  renderAll();
}

function renderAll() {
  renderChrome();
  renderView();
}

function renderChrome() {
  el.viewTitle.textContent = currentTitle();
  el.back.hidden = state.history.length === 0;
  updateTopbar();
  const navKey = activeNavKey();
  el.sideNav.querySelectorAll('.side-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === navKey);
  });
  if (state.currentFolder) {
    const parts = state.currentFolder.split('/').filter(Boolean);
    el.folderName.textContent = parts[parts.length - 1] || state.currentFolder;
    el.folderMeta.textContent = state.tracks.length + ' morceau' + (state.tracks.length > 1 ? 'x' : '');
  } else {
    el.folderName.textContent = 'Aucun dossier';
    el.folderMeta.textContent = 'Choisir une bibliothèque';
  }
}

function renderView() {
  let html = '';
  switch (state.view) {
    case 'listen': html = VIEWS.viewListen(state); break;
    case 'songs': html = VIEWS.viewSongs(state); break;
    case 'albums': html = VIEWS.viewAlbums(state); break;
    case 'artists': html = VIEWS.viewArtists(state); break;
    case 'favorites': html = VIEWS.viewFavorites(state); break;
    case 'playlists': html = VIEWS.viewPlaylists(state); break;
    case 'settings': html = VIEWS.viewSettings(state); break;
    case 'search': html = VIEWS.viewSearch(state); break;
    case 'album': html = VIEWS.viewAlbumDetail(state, state.detail); break;
    case 'artist': html = VIEWS.viewArtistDetail(state, state.detail); break;
    case 'playlist': html = VIEWS.viewPlaylistDetail(state, state.detail); break;
    default: html = VIEWS.viewListen(state);
  }
  el.view.innerHTML = html;
  el.viewScroll.scrollTop = 0;
  state.scrolled = false;
  updateTopbar();
}

function updateTopbar() {
  const topbar = $('topbar');
  const isRootWithBigTitle = ['songs', 'albums', 'artists', 'favorites', 'playlists', 'settings'].includes(state.view);
  const show = !isRootWithBigTitle || state.scrolled;
  const always = ['listen', 'album', 'artist', 'playlist', 'search', 'settings', 'favorites', 'playlists', 'albums', 'artists', 'songs'].includes(state.view);
  topbar.classList.toggle('title-visible', always && show);
  topbar.classList.toggle('is-root', isRootWithBigTitle);
}

/* ---------- Tiroir de navigation (petites fenêtres) ---------- */
function openSidebar() {
  if (window.innerWidth > 700) return;
  el.sidebar.classList.add('open');
  el.sideBackdrop.hidden = false;
  el.menuBtn.setAttribute('aria-expanded', 'true');
}
function closeSidebar() {
  el.sidebar.classList.remove('open');
  el.sideBackdrop.hidden = true;
  el.menuBtn.setAttribute('aria-expanded', 'false');
}
function toggleSidebar() {
  if (el.sidebar.classList.contains('open')) closeSidebar();
  else openSidebar();
}

/* ---------- Chargement / scan ---------- */
async function loadFolder(folder) {
  state.currentFolder = folder;
  state.scanning = true;
  state.scanProgress = { done: 0, total: 0 };
  state.view = 'listen';
  state.detail = null;
  state.history = [];
  renderAll();
  try {
    const res = await API.scanFolder(folder);
    if (res && res.error) throw new Error(res.error);
    state.tracks = res.tracks || [];
  } catch (err) {
    console.error('Scan échoué', err);
    state.tracks = [];
  }
  state.scanning = false;
  buildLibrary();

  if (state.currentTrack) {
    const updated = state.trackById.get(state.currentTrack.id);
    if (!updated) {
      cancelFade();
      resetDeck(decks[0]);
      resetDeck(decks[1]);
      state.currentTrack = null;
      state.playing = false;
      state.queue = [];
      state.baseQueue = [];
      state.queueIndex = -1;
      setArt(el.playerArt, null, 'novi');
      setArt(el.npArt, null, 'novi');
      setNpBg(null);
      el.playerTitle.textContent = 'Aucun morceau';
      el.playerArtist.textContent = 'novi';
      el.npTitle.textContent = 'Aucun morceau en lecture';
      el.npArtist.textContent = 'novi';
      el.npAlbum.textContent = '';
      currentLyrics = null;
      if (state.nowPlayingOpen) closeNowPlaying();
    } else if (updated !== state.currentTrack) {
      state.currentTrack = updated;
      applyTheme(updated);
      updateNowPlayingInfo(updated);
    }
    state.queue = state.queue.filter(id => state.trackById.has(id));
    state.baseQueue = state.baseQueue.filter(id => state.trackById.has(id));
    if (state.currentTrack) state.queueIndex = Math.max(0, state.queue.indexOf(state.currentTrack.id));
    updatePlayerUI();
  }
  renderAll();
}

/* ---------- Moteur de lecture / AutoMix ---------- */
function resetDeck(d) {
  if (!d) return;
  try { d.el.pause(); } catch { /* ignore */ }
  d.el.removeAttribute('src');
  try { d.el.load(); } catch { /* ignore */ }
  d.gain = 0;
  d.id = null;
}

function applyDeckVolumes() {
  decks.forEach(d => {
    const g = Math.max(0, Math.min(1, d.gain));
    d.el.volume = Math.max(0, Math.min(1, state.volume * g));
    d.el.muted = state.muted;
  });
}

function cancelFade() {
  fadeToken++;
  if (!fade) return;
  const f = fade;
  fade = null;
  cancelAnimationFrame(f.raf);
  if (f.started) {
    resetDeck(f.outDeck);
    f.inDeck.gain = 1;
  } else {
    resetDeck(f.inDeck);
  }
  applyDeckVolumes();
}

function finishFade(f) {
  if (fade !== f) return;
  fade = null;
  resetDeck(f.outDeck);
  f.inDeck.gain = 1;
  applyDeckVolumes();
  state.playing = !f.inDeck.el.paused;
  updatePlayerUI();
  syncRowStates();
  schedulePrepareNext();
}

function fadeLoop() {
  if (!fade || !fade.started) return;
  const f = fade;
  const now = performance.now();
  const dt = Math.min(0.25, (now - f.last) / 1000);
  f.last = now;
  // Horloge murale : le fondu se termine toujours, même si le morceau sortant
  // s'arrête (fin naturelle) quelques millisecondes avant la fin du fondu.
  if (state.playing) f.elapsed += dt;
  const p = Math.min(1, f.elapsed / Math.max(0.2, f.dur));
  const angle = (p * Math.PI) / 2;
  f.outDeck.gain = Math.cos(angle);
  f.inDeck.gain = Math.sin(angle);
  applyDeckVolumes();
  if (p >= 1) {
    finishFade(f);
    return;
  }
  f.raf = requestAnimationFrame(fadeLoop);
}

function startFade(nextIndex, fadeDur) {
  if (fade) return;
  const nextTrack = state.trackById.get(state.queue[nextIndex]);
  if (!nextTrack) return;
  const outDeck = curDeck();
  const inDeck = idleDeck();
  const token = ++fadeToken;
  inDeck.id = nextTrack.id;
  inDeck.gain = 0;
  if (!inDeck.el.getAttribute('src') || inDeck.el.getAttribute('src') !== fileUrlFor(nextTrack.path)) {
    inDeck.el.src = fileUrlFor(nextTrack.path);
  }
  try { inDeck.el.currentTime = 0; } catch { /* ignore */ }
  applyDeckVolumes();
  const f = { outDeck, inDeck, token, dur: fadeDur, elapsed: 0, last: performance.now(), started: false, raf: 0 };
  fade = f;
  const fail = () => {
    if (fade === f) {
      fade = null;
      resetDeck(inDeck);
      applyDeckVolumes();
    }
  };
  let p;
  try { p = inDeck.el.play(); } catch { fail(); return; }
  Promise.resolve(p).then(() => {
    if (fade !== f || token !== fadeToken) return;
    f.started = true;
    f.last = performance.now();
    activeDeck = 1 - activeDeck;
    state.queueIndex = nextIndex;
    state.currentTrack = nextTrack;
    nextTrack.playCount = (nextTrack.playCount || 0) + 1;
    state.playing = true;
    f.outDeck.gain = 1;
    f.inDeck.gain = 0.0001;
    applyDeckVolumes();
    applyTheme(nextTrack);
    updateNowPlayingInfo(nextTrack);
    updatePlayerUI();
    syncRowStates();
    f.raf = requestAnimationFrame(fadeLoop);
  }).catch(fail);
}

function getNextIndex(auto) {
  if (!state.queue.length) return -1;
  if (auto && state.repeat === 'one') return state.queueIndex;
  let next = state.queueIndex + 1;
  if (next >= state.queue.length) {
    if (state.repeat === 'all') next = 0;
    else return -1;
  }
  return next;
}

function maybeStartAutoMix() {
  if (!state.automix || fade || !state.playing || state.repeat === 'one') return;
  const deck = curDeck();
  const dur = deck.el.duration;
  if (!isFinite(dur) || dur <= 0) return;
  const remain = dur - (deck.el.currentTime || 0);
  const fadeDur = Math.min(state.automixDur, Math.max(1.2, dur * 0.3));
  if (remain > fadeDur || remain <= 0.12) return;
  const nextIndex = getNextIndex(true);
  if (nextIndex < 0) return;
  const nextTrack = state.trackById.get(state.queue[nextIndex]);
  if (!nextTrack) return;
  startFade(nextIndex, Math.min(fadeDur, Math.max(0.5, remain)));
}

function schedulePrepareNext() {
  clearTimeout(prepareTimer);
  prepareTimer = setTimeout(prepareNext, 350);
}

function prepareNext() {
  if (fade) return;
  const nextIndex = getNextIndex(true);
  if (nextIndex < 0 || state.repeat === 'one' || !state.queue.length) {
    const d = idleDeck();
    if (d.id) resetDeck(d);
    return;
  }
  const t = state.trackById.get(state.queue[nextIndex]);
  if (!t) return;
  preloadArt(t);
  if (fade) return;
  const d = idleDeck();
  if (d.id !== t.id || !d.el.getAttribute('src')) {
    d.id = t.id;
    d.gain = 0;
    applyDeckVolumes();
    d.el.src = fileUrlFor(t.path);
    d.el.load();
  }
}

function playList(tracks, startIndex = 0, opts = {}) {
  if (!tracks.length) return;
  let ids = tracks.map(t => t.id);
  let index = Math.max(0, Math.min(startIndex, ids.length - 1));
  if (opts.shuffle) {
    const currentId = ids[index];
    const rest = ids.filter(id => id !== currentId);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    ids = [currentId, ...rest];
    index = 0;
  }
  state.baseQueue = opts.shuffle ? tracks.map(t => t.id) : [...ids];
  state.queue = ids;
  state.queueIndex = index;
  loadTrackById(ids[index], true);
}

function loadTrackById(id, autoplay = true) {
  const track = state.trackById.get(id);
  if (!track) return;
  cancelFade();
  clearTimeout(prepareTimer);
  resetDeck(idleDeck());
  const deck = curDeck();
  deck.id = track.id;
  deck.gain = 1;
  deck.el.src = fileUrlFor(track.path);
  deck.el.load();
  applyDeckVolumes();
  state.currentTrack = track;
  track.playCount = (track.playCount || 0) + 1;
  applyTheme(track);
  updateNowPlayingInfo(track);
  state.playing = autoplay;
  updatePlayerUI();
  syncRowStates();
  if (autoplay) {
    const p = deck.el.play();
    if (p && p.catch) {
      p.catch(err => {
        if (state.currentTrack !== track) return;
        console.error('Lecture impossible', err);
        state.playing = false;
        updatePlayerUI();
        syncRowStates();
      });
    }
  }
  schedulePrepareNext();
}

function fileUrlFor(p) {
  return 'file://' + p.split('/').map(encodeURIComponent).join('/');
}

function togglePlay() {
  if (!state.currentTrack) {
    const list = resolveList(stateViewContext());
    if (list.length) playList(list, 0, { shuffle: state.shuffle });
    return;
  }
  const deck = curDeck();
  if (state.playing) {
    deck.el.pause();
    if (fade && fade.started) fade.outDeck.el.pause();
    state.playing = false;
    updatePlayerUI();
    syncRowStates();
  } else {
    if (fade && fade.started) {
      fade.last = performance.now();
      fade.outDeck.el.play().catch(() => {});
    }
    const p = deck.el.play();
    if (p && p.catch) p.catch(() => {});
  }
}

function playNext(auto = false) {
  if (!state.queue.length) return;
  if (state.repeat === 'one' && auto) {
    cancelFade();
    const deck = curDeck();
    deck.gain = 1;
    applyDeckVolumes();
    try { deck.el.currentTime = 0; } catch { /* ignore */ }
    deck.el.play().catch(() => {});
    return;
  }
  const next = getNextIndex(true);
  if (next < 0) {
    cancelFade();
    const deck = curDeck();
    deck.gain = 1;
    applyDeckVolumes();
    deck.el.pause();
    try { deck.el.currentTime = 0; } catch { /* ignore */ }
    state.playing = false;
    updatePlayerUI();
    syncRowStates();
    return;
  }
  state.queueIndex = next;
  loadTrackById(state.queue[next], true);
}

function playPrev() {
  if (!state.queue.length) return;
  const deck = curDeck();
  if (!fade && deck.el.currentTime > 3) {
    deck.el.currentTime = 0;
    return;
  }
  const wasFading = !!fade;
  cancelFade();
  let prev = state.queueIndex - 1;
  if (prev < 0) prev = state.repeat === 'all' ? state.queue.length - 1 : 0;
  state.queueIndex = prev;
  loadTrackById(state.queue[prev], true);
  if (wasFading) updatePlayerUI();
}

function toggleShuffle() {
  state.shuffle = !state.shuffle;
  if (state.currentTrack && state.baseQueue.length) {
    const currentId = state.currentTrack.id;
    if (state.shuffle) {
      const rest = state.baseQueue.filter(id => id !== currentId);
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      state.queue = [currentId, ...rest];
      state.queueIndex = 0;
    } else {
      state.queue = [...state.baseQueue];
      state.queueIndex = Math.max(0, state.queue.indexOf(currentId));
    }
  }
  if (!fade) schedulePrepareNext();
  updatePlayerUI();
}

function cycleRepeat() {
  state.repeat = state.repeat === 'off' ? 'all' : state.repeat === 'all' ? 'one' : 'off';
  if (!fade) schedulePrepareNext();
  updatePlayerUI();
}

function toggleAutomix() {
  state.automix = !state.automix;
  saveAutomix();
  if (!state.automix) cancelFade();
  else schedulePrepareNext();
  updatePlayerUI();
  if (state.view === 'settings') renderView();
}

function setAutomixDur(sec) {
  const d = parseInt(sec, 10);
  if (![2, 4, 6, 8].includes(d)) return;
  state.automixDur = d;
  state.automix = true;
  saveAutomix();
  if (!fade) schedulePrepareNext();
  updatePlayerUI();
  if (state.view === 'settings') renderView();
}

function toggleFavorite(id) {
  if (!id) return;
  const idx = state.favorites.indexOf(id);
  if (idx >= 0) state.favorites.splice(idx, 1);
  else state.favorites.push(id);
  saveFavorites();
  updatePlayerUI();
  if (state.view === 'favorites' || state.view === 'search') renderView();
  else syncRowStates();
}

function syncRowStates() {
  const currentId = state.currentTrack ? state.currentTrack.id : null;
  document.querySelectorAll('.row[data-id]').forEach(row => {
    const id = decodeURIComponent(row.dataset.id || '');
    const isCurrent = currentId && id === currentId;
    row.classList.toggle('active', !!isCurrent);
    row.classList.toggle('playing', !!(isCurrent && state.playing));
  });
}

/* ---------- Paroles ---------- */
function renderLyricsMessage(text) {
  if (!el.lyricsScroll) return;
  el.lyricsScroll.innerHTML = text ? `<div class="lyrics-empty">${escapeHtml(text)}</div>` : '';
  el.lyricsScroll.scrollTop = 0;
}

function renderLyrics() {
  if (!el.lyricsScroll) return;
  if (!currentLyrics) {
    renderLyricsMessage('Aucune parole trouvée pour ce morceau.');
    return;
  }
  if (currentLyrics.synced && currentLyrics.synced.length) {
    el.lyricsScroll.innerHTML = currentLyrics.synced.map((l, i) =>
      `<button class="lyrics-line" type="button" data-lyric-index="${i}" data-lyric-time="${l.time}">${escapeHtml(l.text)}</button>`
    ).join('');
  } else if (currentLyrics.plain) {
    const lines = String(currentLyrics.plain).split('\n');
    el.lyricsScroll.innerHTML = lines.map(line => line.trim()
      ? `<div class="lyrics-line plain">${escapeHtml(line.trim())}</div>`
      : `<div class="lyrics-line plain" aria-hidden="true">&nbsp;</div>`
    ).join('');
  } else {
    renderLyricsMessage('Aucune parole trouvée pour ce morceau.');
    return;
  }
  el.lyricsScroll.scrollTop = 0;
}

async function fetchLyricsForTrack(track) {
  if (!track) return;
  if (lyricsByTrack.has(track.id)) {
    currentLyrics = lyricsByTrack.get(track.id) || null;
    renderLyrics();
    updateLyricsHighlight(curDeck().el.currentTime || 0, true);
    return;
  }
  const token = ++lyricsToken;
  renderLyricsMessage('Recherche des paroles…');
  let res = null;
  if (track.lyrics && (track.lyrics.synced || track.lyrics.plain)) {
    res = track.lyrics;
  } else {
    try {
      res = await API.fetchLyrics({
        title: track.title,
        artist: track.artist,
        album: track.album,
        duration: track.duration
      });
    } catch {
      res = null;
    }
  }
  lyricsByTrack.set(track.id, res || null);
  if (token !== lyricsToken || state.currentTrack !== track) return;
  currentLyrics = res || null;
  lyricsActiveIndex = -1;
  renderLyrics();
  updateLyricsHighlight(curDeck().el.currentTime || 0, true);
}

function loadLyricsForTrack(track) {
  lyricsToken++;
  lyricsActiveIndex = -1;
  if (lyricsByTrack.has(track.id)) {
    currentLyrics = lyricsByTrack.get(track.id) || null;
    renderLyrics();
  } else {
    currentLyrics = null;
    renderLyricsMessage('');
    if (state.nowPlayingOpen || state.lyricsOpen) fetchLyricsForTrack(track);
  }
  updateLyricsHighlight(curDeck().el.currentTime || 0, true);
}

function updateLyricsHighlight(cur, force = false) {
  if (!currentLyrics || !currentLyrics.synced || !state.lyricsOpen) return;
  const lines = currentLyrics.synced;
  if (!lines.length) return;
  let idx = -1;
  let lo = 0, hi = lines.length - 1;
  const target = (cur || 0) + 0.2;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= target) { idx = mid; lo = mid + 1; }
    else hi = mid - 1;
  }
  if (idx === lyricsActiveIndex && !force) return;
  lyricsActiveIndex = idx;
  const nodes = el.lyricsScroll.querySelectorAll('.lyrics-line[data-lyric-index]');
  nodes.forEach(node => {
    const i = Number(node.dataset.lyricIndex);
    node.classList.toggle('active', i === idx);
    node.classList.toggle('past', i < idx);
  });
  if (idx >= 0 && nodes[idx]) {
    const node = nodes[idx];
    const top = node.offsetTop - el.lyricsScroll.clientHeight / 2 + node.offsetHeight / 2;
    el.lyricsScroll.scrollTo({ top: Math.max(0, top), behavior: force ? 'instant' : 'smooth' });
  }
}

function toggleLyrics(force) {
  state.lyricsOpen = force == null ? !state.lyricsOpen : !!force;
  el.nowplaying.classList.toggle('lyrics-open', state.lyricsOpen);
  el.npLyrics.hidden = !state.lyricsOpen;
  el.npLyricsBtn.classList.toggle('active', state.lyricsOpen);
  el.npLyricsBtn.setAttribute('aria-pressed', state.lyricsOpen ? 'true' : 'false');
  el.npLyricsBtn.title = state.lyricsOpen ? 'Masquer les paroles' : 'Afficher les paroles';
  if (state.lyricsOpen) {
    const t = state.currentTrack;
    if (!t) return;
    if (!lyricsByTrack.has(t.id)) {
      fetchLyricsForTrack(t);
      return;
    }
    const cached = lyricsByTrack.get(t.id) || null;
    if (currentLyrics !== cached) {
      currentLyrics = cached;
      renderLyrics();
    }
    requestAnimationFrame(() => updateLyricsHighlight(curDeck().el.currentTime || 0, true));
  }
}

/* ---------- UI lecteur ---------- */
function updateNowPlayingInfo(track) {
  if (!track) return;
  el.playerTitle.textContent = track.title || 'Sans titre';
  el.playerArtist.textContent = track.artist || 'Artiste inconnu';
  el.playerTitle.title = track.title || '';
  el.playerArtist.title = track.album ? `${track.artist || ''} — ${track.album}` : (track.artist || '');
  el.npTitle.textContent = track.title || 'Sans titre';
  el.npArtist.textContent = track.artist || 'Artiste inconnu';
  el.npAlbum.textContent = track.album ? `${track.album}${track.year ? ' · ' + track.year : ''}` : '';
  const seed = (track.album || '') + (track.albumArtist || track.artist || '');
  setArt(el.playerArt, track.coverUrl || null, seed);
  setArt(el.npArt, track.coverUrl || null, seed);
  setNpBg(track);
  preloadArt(track);
  loadLyricsForTrack(track);
}

function updatePlayerUI() {
  const t = state.currentTrack;

  // Favori
  const fav = t && state.favorites.includes(t.id);
  el.btnFav.classList.toggle('fav', !!fav);
  el.btnFav.title = fav ? 'Retirer des favoris' : 'Ajouter aux favoris';
  el.btnFav.setAttribute('aria-pressed', fav ? 'true' : 'false');
  el.npFav.classList.toggle('fav', !!fav);
  el.npFav.title = fav ? 'Retirer des favoris' : 'Ajouter aux favoris';
  el.npFav.setAttribute('aria-pressed', fav ? 'true' : 'false');

  // Bouton lecture
  const playIcon = state.playing ? ICONS.pause : ICONS.play;
  el.btnPlay.innerHTML = playIcon;
  el.btnPlay.title = state.playing ? 'Pause' : 'Lire';
  el.btnPlay.setAttribute('aria-label', state.playing ? 'Pause' : 'Lire');
  el.npPlay.innerHTML = playIcon;

  // Shuffle / repeat
  [el.btnShuffle, el.npShuffle].forEach(b => {
    b.classList.toggle('active', state.shuffle);
    b.setAttribute('aria-pressed', state.shuffle ? 'true' : 'false');
  });
  [el.btnRepeat, el.npRepeat].forEach(b => {
    b.classList.toggle('active', state.repeat !== 'off');
    b.classList.toggle('repeat-one-on', state.repeat === 'one');
    b.title = state.repeat === 'all' ? 'Répéter tout' : state.repeat === 'one' ? 'Répéter un titre' : 'Répéter';
  });

  // AutoMix
  el.btnAutomix.classList.toggle('active', state.automix);
  el.btnAutomix.setAttribute('aria-pressed', state.automix ? 'true' : 'false');
  el.btnAutomix.title = state.automix ? `AutoMix activé (fondu ${state.automixDur} s)` : 'AutoMix désactivé';

  // Paroles
  el.npLyricsBtn.disabled = !t;
  el.npLyricsBtn.classList.toggle('active', state.lyricsOpen);
  el.npLyricsBtn.setAttribute('aria-pressed', state.lyricsOpen ? 'true' : 'false');

  // Volume
  const volPct = Math.round((state.muted ? 0 : state.volume) * 100);
  el.volume.value = volPct;
  el.volume.style.setProperty('--p', volPct + '%');
  const muted = state.muted || state.volume === 0;
  el.btnMute.classList.toggle('active', muted);
  el.btnMute.title = muted ? 'Rétablir le son' : 'Couper le son';
  const muteState = muted ? 'off' : 'on';
  if (el.btnMute.dataset.muteState !== muteState) {
    el.btnMute.dataset.muteState = muteState;
    el.btnMute.innerHTML = muted ? ICONS.volumeOff : ICONS.volume;
  }

  // Progression
  if (!t) {
    el.seek.value = 0;
    el.seek.style.setProperty('--p', '0%');
    el.npSeek.value = 0;
    el.npSeek.style.setProperty('--p', '0%');
    el.timeCurrent.textContent = '0:00';
    el.timeTotal.textContent = '0:00';
    el.npTimeCurrent.textContent = '0:00';
    el.npTimeTotal.textContent = '0:00';
  }

  el.btnFav.disabled = !t;
  el.npFav.disabled = !t;
}

function updateProgressUI() {
  const audio = curDeck().el;
  const dur = audio.duration;
  if (!isFinite(dur) || dur <= 0) return;
  const cur = audio.currentTime || 0;
  const pct = Math.max(0, Math.min(99.8, (cur / dur) * 100));
  el.seek.value = Math.round(pct * 10);
  el.seek.style.setProperty('--p', pct + '%');
  el.npSeek.value = Math.round(pct * 10);
  el.npSeek.style.setProperty('--p', pct + '%');
  el.timeCurrent.textContent = formatDuration(cur);
  el.timeTotal.textContent = formatDuration(dur);
  el.npTimeCurrent.textContent = formatDuration(cur);
  el.npTimeTotal.textContent = formatDuration(dur);
}

function seekFromRange(input) {
  const audio = curDeck().el;
  if (!state.currentTrack || !isFinite(audio.duration) || audio.duration <= 0) return;
  if (fade) cancelFade();
  const pct = parseFloat(input.value) / 1000;
  audio.currentTime = pct * audio.duration;
  input.style.setProperty('--p', (Math.min(100, pct * 100)) + '%');
  updateProgressUI();
  updateLyricsHighlight(audio.currentTime || 0);
}

function seekToTime(time) {
  const audio = curDeck().el;
  if (!state.currentTrack || !isFinite(audio.duration)) return;
  if (fade) cancelFade();
  audio.currentTime = Math.max(0, Math.min(audio.duration - 0.05, time));
  updateProgressUI();
  updateLyricsHighlight(audio.currentTime || 0);
}

/* ---------- Recherche ---------- */
function computeSearch() {
  const q = state.query.trim().toLowerCase();
  if (!q) {
    state.searchTracks = [];
    state.searchAlbums = [];
    state.searchArtists = [];
    return;
  }
  state.searchTracks = state.tracks.filter(t =>
    (t.title || '').toLowerCase().includes(q) ||
    (t.artist || '').toLowerCase().includes(q) ||
    (t.album || '').toLowerCase().includes(q)
  );
  state.searchAlbums = state.albums.filter(a =>
    a.title.toLowerCase().includes(q) || a.artist.toLowerCase().includes(q)
  );
  state.searchArtists = state.artists.filter(a => a.name.toLowerCase().includes(q));
}

function onSearchInput() {
  const q = el.search.value;
  state.query = q;
  el.searchClear.hidden = !q;
  if (q.trim()) {
    if (!state.searchActive) {
      state.preSearch = { view: state.view, detail: state.detail };
      // La page d'origine est mémorisée dans l'historique : « Retour » depuis
      // la recherche (ou un résultat ouvert) y ramène naturellement.
      state.history.push({
        view: state.preSearch.view,
        detail: state.preSearch.detail,
        query: '',
        searchActive: false,
        preSearch: null
      });
      if (state.history.length > 40) state.history.shift();
      state.searchActive = true;
      state.view = 'search';
      state.detail = null;
    }
    computeSearch();
    renderChrome();
    renderView();
  } else {
    if (state.searchActive) {
      state.searchActive = false;
      const prev = state.preSearch;
      state.view = prev ? prev.view : 'listen';
      state.detail = prev ? prev.detail : null;
      state.preSearch = null;
      const top = state.history[state.history.length - 1];
      if (prev && top && top.view === prev.view && top.detail === prev.detail && !top.searchActive && !top.query) {
        state.history.pop();
      }
      state.searchTracks = [];
      state.searchAlbums = [];
      state.searchArtists = [];
      renderAll();
    }
  }
}

function clearSearchInput() {
  el.search.value = '';
  onSearchInput();
  el.search.focus();
}

function clearSearchSilently() {
  el.search.value = '';
  state.query = '';
  state.searchActive = false;
  state.preSearch = null;
  state.searchTracks = [];
  state.searchAlbums = [];
  state.searchArtists = [];
  el.searchClear.hidden = true;
}

/* ---------- Menus contextuels ---------- */
function closeMenu() {
  el.menuLayer.hidden = true;
  el.menuLayer.innerHTML = '';
}

function openMenu(anchorRect, items) {
  closeMenu();
  const menu = document.createElement('div');
  menu.className = 'menu';
  items.forEach(item => {
    if (item.sep) {
      const sep = document.createElement('div');
      sep.className = 'menu-sep';
      menu.appendChild(sep);
      return;
    }
    if (item.title) {
      const t = document.createElement('div');
      t.className = 'menu-title';
      t.textContent = item.title;
      menu.appendChild(t);
      return;
    }
    const b = document.createElement('button');
    b.className = 'menu-item' + (item.danger ? ' danger' : '');
    b.innerHTML = (item.icon || '') + `<span>${escapeHtml(item.label)}</span>`;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      closeMenu();
      if (item.onClick) item.onClick();
    });
    menu.appendChild(b);
  });
  el.menuLayer.hidden = false;
  el.menuLayer.appendChild(menu);
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  let x = anchorRect.right - mw;
  let y = anchorRect.bottom + 6;
  if (x < 8) x = anchorRect.left;
  if (x + mw > window.innerWidth - 8) x = window.innerWidth - mw - 8;
  if (y + mh > window.innerHeight - 8) y = Math.max(8, anchorRect.top - mh - 6);
  menu.style.left = Math.max(8, x) + 'px';
  menu.style.top = y + 'px';
}

function openTrackMenu(track, rect, ctx) {
  const fav = state.favorites.includes(track.id);
  const items = [
    { label: 'Lire', icon: ICONS.play, onClick: () => playFromCtx(ctx, track.id) },
    {
      label: fav ? 'Retirer des favoris' : 'Ajouter aux favoris',
      icon: fav ? ICONS.heartFill : ICONS.heart,
      onClick: () => toggleFavorite(track.id)
    },
    { label: 'Ajouter à une playlist…', icon: ICONS.plus, onClick: () => openPlaylistPicker(track) },
    { sep: true },
    { label: 'Aller à l’album', icon: ICONS.album, onClick: () => openAlbum(track.albumArtist || track.artist, track.album) },
    { label: 'Aller à l’artiste', icon: ICONS.artist, onClick: () => go('artist', track.albumArtist || track.artist || 'Artiste inconnu') }
  ];
  if (ctx && ctx.startsWith('playlist:')) {
    const pid = ctx.slice(9);
    items.push({ sep: true });
    items.push({
      label: 'Retirer de la playlist', icon: ICONS.trash, danger: true,
      onClick: () => removeFromPlaylist(pid, track.id)
    });
  }
  items.push({ sep: true });
  items.push({ label: 'Voir les détails du fichier', icon: ICONS.folder, onClick: () => showFileInfo(track) });
  openMenu(rect, items);
}

function openAlbum(artistName, albumTitle) {
  const key = (artistName || 'Artiste inconnu') + '\u0000' + (albumTitle || 'Album inconnu');
  if (state.albumByKey.has(key)) go('album', key);
}

/* ---------- Modales ---------- */
function closeModal() {
  el.modalLayer.hidden = true;
  el.modalLayer.innerHTML = '';
}

function openModal(html, onMount) {
  closeModal();
  el.modalLayer.hidden = false;
  el.modalLayer.innerHTML = `<div class="modal">${html}</div>`;
  const modal = el.modalLayer.querySelector('.modal');
  modal.addEventListener('click', (e) => e.stopPropagation());
  if (onMount) onMount(modal);
}

function promptModal({ title, text, value = '', placeholder = '', confirmLabel = 'Créer' }) {
  return new Promise(resolve => {
    openModal(`
      <div class="modal-title">${escapeHtml(title)}</div>
      ${text ? `<div class="modal-text">${escapeHtml(text)}</div>` : ''}
      <input class="modal-input" id="modal-input" type="text" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" />
      <div class="modal-actions">
        <button class="btn btn-ghost" data-modal="cancel">Annuler</button>
        <button class="btn btn-primary" data-modal="ok">${escapeHtml(confirmLabel)}</button>
      </div>`, (modal) => {
      const input = modal.querySelector('#modal-input');
      input.focus();
      input.select();
      const finish = (val) => { closeModal(); resolve(val); };
      modal.querySelector('[data-modal="cancel"]').addEventListener('click', () => finish(null));
      modal.querySelector('[data-modal="ok"]').addEventListener('click', () => finish(input.value.trim() || null));
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') finish(input.value.trim() || null);
        if (e.key === 'Escape') finish(null);
      });
    });
    el.modalLayer.onclick = () => { closeModal(); resolve(null); };
  });
}

function confirmModal({ title, text, confirmLabel = 'Supprimer' }) {
  return new Promise(resolve => {
    openModal(`
      <div class="modal-title">${escapeHtml(title)}</div>
      <div class="modal-text">${escapeHtml(text)}</div>
      <div class="modal-actions">
        <button class="btn btn-ghost" data-modal="cancel">Annuler</button>
        <button class="btn btn-primary" data-modal="ok">${escapeHtml(confirmLabel)}</button>
      </div>`, (modal) => {
      modal.querySelector('[data-modal="cancel"]').addEventListener('click', () => { closeModal(); resolve(false); });
      modal.querySelector('[data-modal="ok"]').addEventListener('click', () => { closeModal(); resolve(true); });
    });
    el.modalLayer.onclick = () => { closeModal(); resolve(false); };
  });
}

function showFileInfo(track) {
  const rows = [
    ['Titre', track.title],
    ['Artiste', track.artist],
    ['Album', track.album],
    ['Année', track.year || '—'],
    ['Genre', track.genre || '—'],
    ['Durée', formatDuration(track.duration)],
    ['Format', (track.ext || '').replace('.', '').toUpperCase()],
    ['Taille', NoviUI.formatSize(track.size)],
    ['Chemin', track.path]
  ];
  openModal(`
    <div class="modal-title">Détails du fichier</div>
    <div class="settings-card" style="margin-top:12px;padding:6px 14px;background:rgba(0,0,0,.22);">
      ${rows.map(([k, v]) => `<div class="settings-row" style="padding:7px 0;flex-wrap:nowrap;">
        <div class="settings-label" style="font-size:12px;color:var(--text-2);font-weight:500;">${escapeHtml(k)}</div>
        <div class="settings-hint" style="margin:0;font-size:12px;color:var(--text);max-width:230px;overflow-wrap:anywhere;text-align:right;">${escapeHtml(String(v))}</div>
      </div>`).join('')}
    </div>
    <div class="modal-actions"><button class="btn btn-primary" data-modal="ok">Fermer</button></div>`, (modal) => {
    modal.querySelector('[data-modal="ok"]').addEventListener('click', closeModal);
  });
  el.modalLayer.onclick = closeModal;
}

/* ---------- Playlists ---------- */
function uid() {
  return 'pl_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

async function createPlaylist(thenAddTrack = null) {
  const name = await promptModal({
    title: 'Nouvelle playlist',
    text: 'Donnez un nom à votre playlist.',
    placeholder: 'Ma playlist',
    confirmLabel: 'Créer'
  });
  if (!name) return null;
  const playlist = { id: uid(), name, trackIds: thenAddTrack ? [thenAddTrack.id] : [] };
  state.playlists.push(playlist);
  savePlaylists();
  if (thenAddTrack) renderView();
  return playlist;
}

async function newPlaylistFlow() {
  const playlist = await createPlaylist();
  if (playlist) go('playlist', playlist.id);
}

function openPlaylistPicker(track) {
  const existing = state.playlists;
  const items = existing.map(p => `
    <button class="menu-item" data-pick="${escapeHtml(p.id)}">
      ${ICONS.playlist}<span>${escapeHtml(p.name)}</span>
    </button>`).join('');
  openModal(`
    <div class="modal-title">Ajouter à une playlist</div>
    <div class="modal-text">« ${escapeHtml(track.title)} »</div>
    <div style="display:flex;flex-direction:column;gap:2px;margin-top:12px;max-height:240px;overflow:auto;">
      ${items || `<div class="modal-text" style="margin:0;">Aucune playlist pour l'instant.</div>`}
    </div>
    <div class="modal-actions" style="justify-content:space-between;">
      <button class="btn btn-ghost" data-modal="new">${ICONS.plus} Nouvelle playlist</button>
      <button class="btn btn-ghost" data-modal="cancel">Annuler</button>
    </div>`, (modal) => {
    modal.querySelectorAll('[data-pick]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = state.playlists.find(x => x.id === btn.dataset.pick);
        if (p && !p.trackIds.includes(track.id)) {
          p.trackIds.push(track.id);
          savePlaylists();
        }
        closeModal();
        if (state.view === 'playlist' || state.view === 'playlists') renderView();
      });
    });
    modal.querySelector('[data-modal="new"]').addEventListener('click', async () => {
      const playlist = await createPlaylist(track);
      if (playlist) {
        if (state.view === 'playlist' || state.view === 'playlists') renderView();
      }
    });
    modal.querySelector('[data-modal="cancel"]').addEventListener('click', closeModal);
  });
  el.modalLayer.onclick = closeModal;
}

function removeFromPlaylist(playlistId, trackId) {
  const p = state.playlists.find(x => x.id === playlistId);
  if (!p) return;
  p.trackIds = p.trackIds.filter(id => id !== trackId);
  savePlaylists();
  renderView();
}

async function renamePlaylist(playlistId) {
  const p = state.playlists.find(x => x.id === playlistId);
  if (!p) return;
  const name = await promptModal({
    title: 'Renommer la playlist', value: p.name, confirmLabel: 'Enregistrer'
  });
  if (!name) return;
  p.name = name;
  savePlaylists();
  renderChrome();
  renderView();
}

async function deletePlaylist(playlistId) {
  const p = state.playlists.find(x => x.id === playlistId);
  if (!p) return;
  const ok = await confirmModal({
    title: 'Supprimer la playlist ?',
    text: `« ${p.name} » sera supprimée. Les fichiers audio ne sont pas affectés.`,
    confirmLabel: 'Supprimer'
  });
  if (!ok) return;
  state.playlists = state.playlists.filter(x => x.id !== playlistId);
  savePlaylists();
  state.history = [];
  go('playlists', null, { replace: true });
}

/* ---------- Lecture depuis un contexte ---------- */
function playFromCtx(ctx, trackId) {
  const list = resolveList(ctx);
  if (!list.length) return;
  const index = list.findIndex(t => t.id === trackId);
  playList(list, index >= 0 ? index : 0);
}

function shuffleCtx(ctx) {
  const list = resolveList(ctx);
  if (!list.length) return;
  const index = Math.floor(Math.random() * list.length);
  playList(list, index, { shuffle: true });
  state.shuffle = true;
  updatePlayerUI();
}

function stateViewContext() {
  if (state.view === 'album') return 'album:' + state.detail;
  if (state.view === 'artist') return 'artist:' + state.detail;
  if (state.view === 'playlist') return 'playlist:' + state.detail;
  if (state.view === 'favorites') return 'favorites';
  if (state.view === 'search') return 'search';
  if (state.view === 'songs') return 'all';
  return 'all';
}

/* ---------- Now playing ---------- */
function openNowPlaying() {
  if (!state.currentTrack) return;
  closeMenu();
  closeSidebar();
  state.nowPlayingOpen = true;
  el.nowplaying.classList.add('open');
  el.nowplaying.setAttribute('aria-hidden', 'false');
  const t = state.currentTrack;
  if (!lyricsByTrack.has(t.id)) {
    if (state.lyricsOpen) fetchLyricsForTrack(t);
  } else {
    const cached = lyricsByTrack.get(t.id) || null;
    if (currentLyrics !== cached) {
      currentLyrics = cached;
      renderLyrics();
    }
  }
  if (state.lyricsOpen) {
    el.npLyrics.hidden = false;
    el.nowplaying.classList.add('lyrics-open');
    requestAnimationFrame(() => updateLyricsHighlight(curDeck().el.currentTime || 0, true));
  }
}

function closeNowPlaying() {
  state.nowPlayingOpen = false;
  el.nowplaying.classList.remove('open');
  el.nowplaying.setAttribute('aria-hidden', 'true');
}

/* ---------- Événements ---------- */
function bindEvents() {
  // Icônes statiques
  el.btnAutomix.innerHTML = ICONS.automix;
  el.npLyricsBtn.innerHTML = ICONS.lyrics;

  // Fenêtre
  $('btn-close').addEventListener('click', () => API.close());
  $('btn-min').addEventListener('click', () => API.minimize());
  $('btn-max').addEventListener('click', () => API.maximize());
  document.querySelectorAll('[data-win]').forEach(btn => {
    btn.addEventListener('click', () => {
      const a = btn.dataset.win;
      if (a === 'close') API.close();
      else if (a === 'min') API.minimize();
      else if (a === 'max') API.maximize();
    });
  });

  // Navigation mobile (tiroir)
  el.menuBtn.addEventListener('click', toggleSidebar);
  el.sideBackdrop.addEventListener('click', closeSidebar);
  window.addEventListener('resize', () => {
    if (window.innerWidth > 700) closeSidebar();
  });

  // Sidebar nav
  el.sideNav.addEventListener('click', (e) => {
    const btn = e.target.closest('.side-item');
    if (!btn) return;
    closeSidebar();
    goRoot(btn.dataset.nav);
  });

  // Dossier
  $('btn-choose-folder').addEventListener('click', chooseFolderFlow);

  // Topbar
  el.back.addEventListener('click', back);
  el.viewScroll.addEventListener('scroll', () => {
    const scrolled = el.viewScroll.scrollTop > 96;
    if (scrolled !== state.scrolled) {
      state.scrolled = scrolled;
      updateTopbar();
    }
  }, { passive: true });
  el.search.addEventListener('input', onSearchInput);
  el.search.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { clearSearchInput(); el.search.blur(); }
  });
  el.searchClear.addEventListener('click', clearSearchInput);

  // View delegation
  el.view.addEventListener('click', onViewClick);
  el.view.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-action][role="button"]')) {
      e.preventDefault();
      e.stopPropagation();
      e.target.click();
    }
  });
  el.view.addEventListener('contextmenu', (e) => {
    const row = e.target.closest('.row[data-id]');
    if (!row) return;
    e.preventDefault();
    const track = state.trackById.get(decodeURIComponent(row.dataset.id));
    if (track) openTrackMenu(track, { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }, row.dataset.ctx);
  });

  // Player
  el.btnPlay.addEventListener('click', togglePlay);
  el.npPlay.addEventListener('click', togglePlay);
  el.btnPrev.addEventListener('click', playPrev);
  el.npPrev.addEventListener('click', playPrev);
  el.btnNext.addEventListener('click', () => playNext(false));
  el.npNext.addEventListener('click', () => playNext(false));
  el.btnShuffle.addEventListener('click', toggleShuffle);
  el.npShuffle.addEventListener('click', toggleShuffle);
  el.btnRepeat.addEventListener('click', cycleRepeat);
  el.npRepeat.addEventListener('click', cycleRepeat);
  el.btnAutomix.addEventListener('click', toggleAutomix);
  el.btnFav.addEventListener('click', () => state.currentTrack && toggleFavorite(state.currentTrack.id));
  el.npFav.addEventListener('click', () => state.currentTrack && toggleFavorite(state.currentTrack.id));
  el.btnMute.addEventListener('click', toggleMute);
  el.playerLeft.addEventListener('click', (e) => {
    if (e.target.closest('#btn-fav')) return;
    openNowPlaying();
  });
  el.btnNowPlaying.addEventListener('click', openNowPlaying);
  el.npClose.addEventListener('click', closeNowPlaying);
  el.npLyricsBtn.addEventListener('click', () => toggleLyrics());
  el.lyricsScroll.addEventListener('click', (e) => {
    const line = e.target.closest('.lyrics-line[data-lyric-time]');
    if (!line) return;
    const time = parseFloat(line.dataset.lyricTime);
    if (isFinite(time)) seekToTime(time);
  });

  // Seek (lecteur + now playing)
  el.seek.addEventListener('input', (e) => seekFromRange(e.target));
  el.npSeek.addEventListener('input', (e) => seekFromRange(e.target));

  // Volume
  el.volume.addEventListener('input', (e) => {
    const v = parseFloat(e.target.value) / 100;
    state.volume = Math.max(0, Math.min(1, v));
    state.muted = false;
    applyDeckVolumes();
    saveVolume();
    updatePlayerUI();
  });

  // Événements des deux platines
  decks.forEach((deck, i) => {
    const audio = deck.el;
    audio.addEventListener('timeupdate', () => {
      if (i !== activeDeck) return;
      updateProgressUI();
      updateLyricsHighlight(audio.currentTime || 0);
      maybeStartAutoMix();
    });
    audio.addEventListener('loadedmetadata', () => { if (i === activeDeck) updateProgressUI(); });
    audio.addEventListener('durationchange', () => { if (i === activeDeck) updateProgressUI(); });
    audio.addEventListener('ended', () => {
      // Le morceau sortant d'un fondu est arrivé au bout : on termine le fondu
      // sans attendre (évite tout blocage si la fin précède l'horloge).
      if (fade && fade.started) {
        if (deck === fade.outDeck) fade.elapsed = fade.dur;
        return;
      }
      if (i !== activeDeck) return;
      playNext(true);
    });
    audio.addEventListener('play', () => {
      if (i !== activeDeck) return;
      state.playing = true;
      updatePlayerUI();
      syncRowStates();
    });
    audio.addEventListener('pause', () => {
      if (i !== activeDeck) return;
      if (audio.ended) return;
      state.playing = false;
      updatePlayerUI();
      syncRowStates();
    });
    audio.addEventListener('error', () => {
      if (i !== activeDeck) return;
      if (!audio.getAttribute('src')) return;
      console.error('Erreur audio', audio.error);
      state.playing = false;
      updatePlayerUI();
    });
  });
  applyDeckVolumes();

  // Fermetures
  el.menuLayer.addEventListener('click', closeMenu);
  el.modalLayer.addEventListener('click', closeModal);
  document.addEventListener('click', (e) => {
    if (!el.menuLayer.hidden && e.target === el.menuLayer) closeMenu();
  });

  // Clavier
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
    if (e.key === 'Escape') {
      if (!el.modalLayer.hidden) { closeModal(); return; }
      if (!el.menuLayer.hidden) { closeMenu(); return; }
      if (state.nowPlayingOpen) { closeNowPlaying(); return; }
      if (el.sidebar.classList.contains('open')) { closeSidebar(); return; }
      if (typing) { e.target.blur(); return; }
    }
    if (typing || e.defaultPrevented) return;
    const audio = curDeck().el;
    if (e.code === 'Space') {
      if (e.target.closest && e.target.closest('button')) return;
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'ArrowRight' && state.currentTrack) {
      if (isFinite(audio.duration)) seekToTime(Math.min(audio.duration, (audio.currentTime || 0) + 5));
    } else if (e.key === 'ArrowLeft' && state.currentTrack) {
      seekToTime(Math.max(0, (audio.currentTime || 0) - 5));
    } else if (e.key === 'ArrowUp' && state.currentTrack) {
      state.volume = Math.min(1, state.volume + 0.05);
      applyDeckVolumes();
      saveVolume();
      updatePlayerUI();
    } else if (e.key === 'ArrowDown' && state.currentTrack) {
      state.volume = Math.max(0, state.volume - 0.05);
      applyDeckVolumes();
      saveVolume();
      updatePlayerUI();
    } else if ((e.key === 'm' || e.key === 'M') && state.currentTrack) {
      toggleMute();
    }
  });

  // Progression du scan
  API.onScanProgress((p) => {
    state.scanProgress = p;
    const txt = document.getElementById('scan-text');
    if (txt) txt.textContent = `Analyse de la bibliothèque… ${p.done} / ${p.total}`;
  });
}

function toggleMute() {
  state.muted = !state.muted;
  applyDeckVolumes();
  updatePlayerUI();
}

async function chooseFolderFlow() {
  const folder = await API.chooseFolder();
  if (!folder) return;
  await loadFolder(folder);
}

async function onViewClick(e) {
  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  const stop = () => { e.preventDefault(); e.stopPropagation(); };

  switch (action) {
    case 'choose-folder':
      stop();
      chooseFolderFlow();
      return;
    case 'nav':
      stop();
      goRoot(actionEl.dataset.nav);
      return;
    case 'play-ctx': {
      stop();
      const list = resolveList(actionEl.dataset.ctx);
      if (list.length) playList(list, 0, { shuffle: false });
      state.shuffle = false;
      updatePlayerUI();
      return;
    }
    case 'shuffle-ctx': {
      stop();
      shuffleCtx(actionEl.dataset.ctx);
      return;
    }
    case 'play-track': {
      stop();
      if (e.target.closest('[data-action="track-menu"]')) return;
      playFromCtx(actionEl.dataset.ctx, decodeURIComponent(actionEl.dataset.id));
      return;
    }
    case 'track-menu': {
      stop();
      const id = decodeURIComponent(actionEl.dataset.id);
      const track = state.trackById.get(id);
      if (!track) return;
      const r = actionEl.getBoundingClientRect();
      openTrackMenu(track, { left: r.left, right: r.right, top: r.top, bottom: r.bottom }, actionEl.dataset.ctx);
      return;
    }
    case 'open-album': {
      stop();
      go('album', decodeURIComponent(actionEl.dataset.key));
      return;
    }
    case 'play-album': {
      stop();
      const key = decodeURIComponent(actionEl.dataset.key);
      const album = state.albumByKey.get(key);
      if (album && album.tracks.length) {
        state.shuffle = false;
        playList(album.tracks, 0);
        updatePlayerUI();
      }
      return;
    }
    case 'open-artist': {
      stop();
      go('artist', decodeURIComponent(actionEl.dataset.name));
      return;
    }
    case 'open-playlist': {
      stop();
      go('playlist', decodeURIComponent(actionEl.dataset.id));
      return;
    }
    case 'new-playlist':
      stop();
      newPlaylistFlow();
      return;
    case 'rename-playlist':
      stop();
      renamePlaylist(decodeURIComponent(actionEl.dataset.id));
      return;
    case 'delete-playlist':
      stop();
      deletePlaylist(decodeURIComponent(actionEl.dataset.id));
      return;
    case 'toggle-automix':
      stop();
      toggleAutomix();
      return;
    case 'automix-dur':
      stop();
      setAutomixDur(actionEl.dataset.dur);
      return;
    case 'rescan':
      stop();
      if (state.currentFolder) loadFolder(state.currentFolder);
      return;
    default:
      return;
  }
}

/* ---------- Démarrage ---------- */
async function boot() {
  loadLocal();
  applyTheme(null);
  bindEvents();
  setArt(el.playerArt, null, 'novi');
  setArt(el.npArt, null, 'novi');
  setNpBg(null);
  updatePlayerUI();
  renderAll();

  try {
    const cfg = await API.getConfig();
    const folder = cfg.musicFolder || cfg.suggestedFolder;
    if (folder) {
      await loadFolder(folder);
      if (!cfg.musicFolder) await API.setConfig({ musicFolder: folder });
    }
  } catch (err) {
    console.error('Initialisation', err);
  }
}

boot();
