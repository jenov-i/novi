'use strict';

const { app, BrowserWindow, ipcMain, dialog, protocol, net, nativeImage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { scanFolder, hasAudioFiles, parseLrc } = require('./library');

let mainWindow = null;

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'novi',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
  }
]);

function userDir() {
  return app.getPath('userData');
}
function coversDir() {
  return path.join(userDir(), 'covers');
}
function cacheFile() {
  return path.join(userDir(), 'library-cache.json');
}
function configFile() {
  return path.join(userDir(), 'config.json');
}
function lyricsCacheFile() {
  return path.join(userDir(), 'lyrics-cache.json');
}

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configFile(), 'utf8'));
  } catch {
    return {};
  }
}
function writeConfig(patch) {
  const next = { ...readConfig(), ...patch };
  try {
    fs.mkdirSync(userDir(), { recursive: true });
    fs.writeFileSync(configFile(), JSON.stringify(next, null, 2));
  } catch {
    /* ignore */
  }
  return next;
}

function createWindow() {
  const config = readConfig();
  const saved = config.bounds;
  const options = {
    width: 1180,
    height: 780,
    minWidth: 320,
    minHeight: 340,
    transparent: process.env.NOVI_OPAQUE ? false : true,
    frame: false,
    backgroundColor: process.env.NOVI_OPAQUE ? '#0a0a0d' : '#00000000',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  };
  if (saved && Number.isFinite(saved.width) && Number.isFinite(saved.height)) {
    options.width = Math.max(320, Math.round(saved.width));
    options.height = Math.max(340, Math.round(saved.height));
    if (Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
      options.x = Math.round(saved.x);
      options.y = Math.round(saved.y);
    }
  }
  if (process.env.NOVI_SIZE) {
    const m = /^(\d+)x(\d+)$/.exec(process.env.NOVI_SIZE);
    if (m) {
      options.width = Number(m[1]);
      options.height = Number(m[2]);
    }
  }

  mainWindow = new BrowserWindow(options);

  let saveTimer = null;
  const saveBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      const b = mainWindow.getNormalBounds();
      writeConfig({ bounds: { x: b.x, y: b.y, width: b.width, height: b.height } });
    } catch {
      /* ignore */
    }
  };
  const scheduleSaveBounds = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveBounds, 500);
  };
  mainWindow.on('resize', scheduleSaveBounds);
  mainWindow.on('move', scheduleSaveBounds);
  mainWindow.on('close', () => {
    clearTimeout(saveTimer);
    saveBounds();
  });

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  if (process.env.NOVI_DEBUG) {
    mainWindow.webContents.on('console-message', (_e, level, message, line, source) => {
      console.error(`[renderer:${level}] ${message} (${source}:${line})`);
    });
  }

  if (process.env.NOVI_SHOT) {
    mainWindow.webContents.once('did-finish-load', () => {
      const delay = Number(process.env.NOVI_SHOT_DELAY || 3500);
      const js = process.env.NOVI_SHOT_JS;
      const times = Number(process.env.NOVI_SHOT_TIMES || 1);
      let shot = 0;
      const take = async () => {
        try {
          if (js) console.log('JS RESULT', await mainWindow.webContents.executeJavaScript(js));
          await new Promise(r => setTimeout(r, 900));
          const img = await mainWindow.webContents.capturePage();
          const out = process.env.NOVI_SHOT.replace(/\.png$/, `-${shot}.png`);
          fs.writeFileSync(out, img.toPNG());
          console.log('SHOT', out);
        } catch (err) {
          console.error('SHOT ERROR', err);
        }
        shot++;
        if (shot < times) setTimeout(take, 1200);
        else app.quit();
      };
      setTimeout(take, delay);
    });
  }
}

app.whenReady().then(() => {
  fs.mkdirSync(coversDir(), { recursive: true });

  protocol.handle('novi', (request) => {
    try {
      const url = new URL(request.url);
      if (url.host === 'cover') {
        const name = path.basename(decodeURIComponent(url.pathname));
        const file = path.join(coversDir(), name);
        if (fs.existsSync(file)) {
          return net.fetch(pathToFileURL(file).toString());
        }
      }
    } catch {
      /* ignore */
    }
    return new Response('Not found', { status: 404 });
  });

  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ---------- IPC ----------
ipcMain.handle('config:get', () => {
  const config = readConfig();
  let suggestedFolder = null;
  if (!config.musicFolder) {
    const music = app.getPath('music');
    if (music && fs.existsSync(music) && hasAudioFiles(music)) suggestedFolder = music;
  }
  return { musicFolder: config.musicFolder || null, suggestedFolder };
});

ipcMain.handle('config:set', (_event, patch) => writeConfig(patch || {}));

ipcMain.handle('dialog:choose-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Choisir le dossier Musique de novi'
  });
  if (!result.canceled && result.filePaths.length) return result.filePaths[0];
  return null;
});

/* ---------- Thème dynamique depuis la pochette ---------- */

function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h, s, l];
}

function hslToHex(h, s, l) {
  h = ((h % 1) + 1) % 1;
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const r = hue2rgb(p, q, h + 1 / 3);
  const g = hue2rgb(p, q, h);
  const b = hue2rgb(p, q, h - 1 / 3);
  return '#' + [r, g, b].map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
}

function hueDist(a, b) {
  const d = Math.abs(a - b) % 1;
  return d > 0.5 ? 1 - d : d;
}

function kmeans(points, k) {
  if (points.length <= k) return points.map(p => ({ rgb: p, w: 1 / points.length }));
  const sorted = [...points].sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
  let centers = Array.from({ length: k }, (_, i) => sorted[Math.floor((i + 0.5) * sorted.length / k)].slice());
  const assign = new Array(points.length).fill(0);
  for (let it = 0; it < 8; it++) {
    for (let i = 0; i < points.length; i++) {
      let best = 0;
      let bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const dx = points[i][0] - centers[c][0];
        const dy = points[i][1] - centers[c][1];
        const dz = points[i][2] - centers[c][2];
        const d = dx * dx + dy * dy + dz * dz;
        if (d < bd) { bd = d; best = c; }
      }
      assign[i] = best;
    }
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < points.length; i++) {
      const a = assign[i];
      const p = points[i];
      sums[a][0] += p[0];
      sums[a][1] += p[1];
      sums[a][2] += p[2];
      sums[a][3]++;
    }
    centers = centers.map((c, ci) => sums[ci][3]
      ? [sums[ci][0] / sums[ci][3], sums[ci][1] / sums[ci][3], sums[ci][2] / sums[ci][3]]
      : c);
  }
  const counts = new Array(centers.length).fill(0);
  for (const a of assign) counts[a]++;
  return centers
    .map((c, i) => ({ rgb: c, w: counts[i] / points.length }))
    .filter(c => c.w > 0.001);
}

const DEFAULT_THEME = {
  accent: '#fa2d48',
  accent2: '#ff6a85',
  bg1: '#1a0d12',
  bg2: '#120a10',
  glow1: '#fa2d48',
  glow2: '#ff6a85'
};

const themeCache = new Map();

function computeTheme(coverUrl) {
  if (!coverUrl) return null;
  if (themeCache.has(coverUrl)) return themeCache.get(coverUrl);
  let theme = null;
  try {
    const name = coverUrl.split('/').pop();
    const file = path.join(coversDir(), name);
    const img = nativeImage.createFromPath(file);
    if (!img.isEmpty()) {
      const small = img.resize({ width: 24, height: 24, quality: 'good' });
      const bmp = small.toBitmap(); // BGRA
      const pts = [];
      for (let i = 0; i < bmp.length; i += 4) {
        if (bmp[i + 3] < 128) continue;
        pts.push([bmp[i + 2] / 255, bmp[i + 1] / 255, bmp[i] / 255]);
      }
      if (pts.length) {
        const clusters = kmeans(pts, 5).map(c => {
          const [h, s, l] = rgbToHsl(c.rgb[0], c.rgb[1], c.rgb[2]);
          return { h, s, l, w: c.w };
        });
        // Couleur la plus « vibrante » et présente (candidate accent)
        const score = (c) => Math.pow(c.w, 0.5) * (0.3 + c.s) * (1 - Math.min(1, Math.abs(c.l - 0.5) * 1.3) * 0.6);
        const colored = clusters.filter(c => c.s > 0.14 && c.l > 0.08 && c.l < 0.95);
        const byScore = [...colored].sort((a, b) => score(b) - score(a));
        const maxSat = clusters.reduce((m, c) => Math.max(m, c.s), 0);

        let accentH, accentS, accentL, accent2H, accent2S, accent2L;
        if (maxSat < 0.16 || !byScore.length) {
          // Pochette très sombre / monochrome : accent signature de novi, fonds gris-bleutés
          accentH = 0.96; accentS = 0.8; accentL = 0.56;
          accent2H = 0.99; accent2S = 0.72; accent2L = 0.66;
          const dom = [...clusters].sort((a, b) => b.w - a.w)[0] || { h: 0.6, s: 0.1, l: 0.2 };
          theme = {
            accent: hslToHex(accentH, accentS, accentL),
            accent2: hslToHex(accent2H, accent2S, accent2L),
            bg1: hslToHex(dom.h, Math.min(0.2, dom.s + 0.06), 0.085),
            bg2: hslToHex(dom.h + 0.04, Math.min(0.22, dom.s + 0.08), 0.12),
            glow1: hslToHex(accentH, 0.75, 0.5),
            glow2: hslToHex(accent2H, 0.65, 0.6)
          };
        } else {
          const a = byScore[0];
          accentH = a.h;
          accentS = Math.min(0.92, Math.max(0.66, a.s));
          accentL = Math.min(0.6, Math.max(0.52, a.l));
          // Deuxième couleur : cluster éloigné en teinte, sinon teinte décalée
          let b = null;
          for (const c of byScore.slice(1)) {
            if (hueDist(c.h, accentH) > 0.06) { b = c; break; }
          }
          if (b) {
            accent2H = b.h;
            accent2S = Math.min(0.9, Math.max(0.58, b.s));
            accent2L = Math.min(0.64, Math.max(0.5, b.l));
          } else {
            accent2H = accentH + 0.055;
            accent2S = Math.min(0.9, Math.max(0.62, accentS - 0.05));
            accent2L = Math.min(0.68, accentL + 0.08);
          }
          const dom = [...clusters].sort((a2, b2) => (b2.w * (0.5 + b2.s)) - (a2.w * (0.5 + a2.s)))[0];
          const bgH = dom ? dom.h : accentH;
          theme = {
            accent: hslToHex(accentH, accentS, accentL),
            accent2: hslToHex(accent2H, accent2S, accent2L),
            bg1: hslToHex(bgH, Math.min(0.55, Math.max(0.3, (dom ? dom.s : 0.5) * 0.7)), 0.1),
            bg2: hslToHex(accent2H, Math.min(0.5, Math.max(0.28, accent2S * 0.6)), 0.13),
            glow1: hslToHex(accentH, accentS, Math.min(0.56, accentL + 0.02)),
            glow2: hslToHex(accent2H, accent2S, Math.min(0.62, accent2L + 0.02))
          };
        }
      }
    }
  } catch {
    theme = null;
  }
  themeCache.set(coverUrl, theme);
  return theme;
}

/* ---------- Paroles en ligne (LRCLIB) ---------- */

let lyricsCache = null;
const lyricsMiss = new Set();

function getLyricsCache() {
  if (!lyricsCache) {
    try {
      lyricsCache = JSON.parse(fs.readFileSync(lyricsCacheFile(), 'utf8'));
    } catch {
      lyricsCache = {};
    }
  }
  return lyricsCache;
}
function saveLyricsCache() {
  try {
    fs.writeFileSync(lyricsCacheFile(), JSON.stringify(lyricsCache));
  } catch {
    /* ignore */
  }
}
function lyricsKey(t) {
  return crypto
    .createHash('sha1')
    .update([t.title, t.artist, t.album || '', Math.round(t.duration || 0)].join('|'))
    .digest('hex');
}

async function fetchJson(url, ms = 7000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await net.fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'novi/2.0 (lecteur local Linux)' }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

ipcMain.handle('lyrics:fetch', async (_event, track) => {
  if (!track || !track.title) return null;
  const key = lyricsKey(track);
  const cache = getLyricsCache();
  if (cache[key]) return cache[key];
  if (lyricsMiss.has(key)) return null;

  const q = new URLSearchParams();
  q.set('artist_name', track.artist || '');
  q.set('track_name', track.title || '');
  if (track.album) q.set('album_name', track.album);
  if (track.duration) q.set('duration', String(Math.round(track.duration)));

  let data = await fetchJson('https://lrclib.net/api/get?' + q.toString());
  if (!data || data.error || (!data.syncedLyrics && !data.plainLyrics)) {
    const s = new URLSearchParams();
    s.set('q', [track.title, track.artist].filter(Boolean).join(' '));
    const list = await fetchJson('https://lrclib.net/api/search?' + s.toString());
    if (Array.isArray(list) && list.length) {
      const scored = list
        .map(x => ({
          x,
          score: (x.syncedLyrics ? 3 : 0) + (x.plainLyrics ? 1 : 0) -
            Math.min(4, Math.abs((x.duration || 0) - (track.duration || 0)) / 20) -
            ((x.artistName || '').toLowerCase() === (track.artist || '').toLowerCase() ? 0 : 1.5)
        }))
        .sort((a, b) => b.score - a.score);
      data = scored[0].x;
    }
  }

  let result = null;
  if (data) {
    if (data.syncedLyrics) {
      const synced = parseLrc(data.syncedLyrics);
      if (synced && synced.length) result = { synced, plain: null, source: 'lrclib' };
    }
    if (!result && data.plainLyrics && data.plainLyrics.trim()) {
      result = { synced: null, plain: data.plainLyrics.trim(), source: 'lrclib' };
    }
  }
  if (result) {
    cache[key] = result;
    saveLyricsCache();
  } else {
    lyricsMiss.add(key);
  }
  return result;
});

/* ---------- Scan bibliothèque ---------- */

ipcMain.handle('library:scan', async (_event, folderPath) => {
  if (!folderPath) return { error: 'Aucun dossier' };
  const tracks = await scanFolder(folderPath, {
    coversDir: coversDir(),
    cacheFile: cacheFile(),
    onProgress: (done, total) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('scan:progress', { done, total });
      }
    }
  });
  for (const track of tracks) {
    track.theme = computeTheme(track.coverUrl);
  }
  writeConfig({ musicFolder: folderPath });
  return { tracks, folderPath };
});

ipcMain.handle('app:minimize', () => mainWindow && mainWindow.minimize());
ipcMain.handle('app:maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.handle('app:close', () => app.quit());
