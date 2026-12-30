'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { nativeImage } = require('electron');

const CACHE_VERSION = 2;
const COVER_MAX = 768;

const AUDIO_EXTS = new Set([
  '.mp3', '.m4a', '.aac', '.flac', '.wav', '.ogg', '.opus', '.wma', '.aiff', '.aif'
]);

function listAudioFiles(rootDir) {
  const out = [];
  function walk(dir) {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (AUDIO_EXTS.has(ext)) {
          try {
            const stat = fs.statSync(full);
            out.push({ path: full, ext, size: stat.size, mtimeMs: stat.mtimeMs });
          } catch {
            /* fichier illisible */
          }
        }
      }
    }
  }
  walk(rootDir);
  return out;
}

function hasAudioFiles(dir, depth = 0) {
  if (depth > 3) return false;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return false;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    if (entry.isFile() && AUDIO_EXTS.has(path.extname(entry.name).toLowerCase())) return true;
    if (entry.isDirectory() && hasAudioFiles(path.join(dir, entry.name), depth + 1)) return true;
  }
  return false;
}

/* ---------- Paroles ---------- */

function parseLrc(text) {
  if (!text || typeof text !== 'string') return null;
  const re = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const lines = [];
  for (const raw of text.split(/\r?\n/)) {
    let m;
    const times = [];
    let lastIndex = 0;
    re.lastIndex = 0;
    while ((m = re.exec(raw))) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      let frac = 0;
      if (m[3]) frac = parseInt(m[3].padEnd(3, '0').slice(0, 3), 10) / 1000;
      times.push(min * 60 + sec + frac);
      lastIndex = re.lastIndex;
    }
    const txt = raw.slice(lastIndex).replace(/<[^>]+>/g, '').replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim();
    if (times.length && txt) {
      for (const t of times) lines.push({ time: t, text: txt });
    }
  }
  if (!lines.length) return null;
  lines.sort((a, b) => a.time - b.time);
  // dédoublonne les timestamps identiques
  return lines.filter((l, i) => i === 0 || l.time !== lines[i - 1].time || l.text !== lines[i - 1].text);
}

function normalizeLyrics(lyricsData) {
  const synced = [];
  const plainLines = [];
  for (const item of lyricsData || []) {
    if (!item) continue;
    const text = item.text || '';
    if (text.trim()) {
      const parsed = parseLrc(text);
      if (parsed) synced.push(...parsed);
      else plainLines.push(...text.split(/\r?\n/).map(s => s.trim()));
    }
    for (const s of item.syncText || []) {
      if (s && s.text && typeof s.timestamp === 'number') {
        const t = s.timestamp > 10000 ? s.timestamp / 1000 : s.timestamp;
        synced.push({ time: t, text: s.text });
      }
    }
  }
  if (synced.length) {
    synced.sort((a, b) => a.time - b.time);
    return { synced, plain: null };
  }
  const plain = plainLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return plain ? { synced: null, plain } : null;
}

function readSidecarLyrics(audioPath) {
  const dir = path.dirname(audioPath);
  const base = path.basename(audioPath, path.extname(audioPath));
  for (const ext of ['.lrc', '.LRC']) {
    const file = path.join(dir, base + ext);
    try {
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, 'utf8');
        const parsed = parseLrc(raw);
        if (parsed) return { synced: parsed, plain: null };
        const plain = raw.trim();
        if (plain) return { synced: null, plain };
      }
    } catch {
      /* ignore */
    }
  }
  return null;
}

/* ---------- Pochettes ---------- */

function saveCover(pic, hash, coversDir) {
  const jpgFile = path.join(coversDir, hash + '.jpg');
  if (fs.existsSync(jpgFile)) return 'novi://cover/' + hash + '.jpg';
  try {
    const img = nativeImage.createFromBuffer(Buffer.from(pic.data || pic));
    if (!img.isEmpty()) {
      const { width, height } = img.getSize();
      let out = img;
      if (width > COVER_MAX || height > COVER_MAX) {
        out = width >= height
          ? img.resize({ width: COVER_MAX, quality: 'good' })
          : img.resize({ height: COVER_MAX, quality: 'good' });
      }
      const jpg = out.toJPEG(86);
      if (jpg && jpg.length) {
        fs.writeFileSync(jpgFile, jpg);
        return 'novi://cover/' + hash + '.jpg';
      }
    }
  } catch {
    /* repli sur l'image brute */
  }
  const rawExt = pic.format && String(pic.format).includes('png') ? 'png' : 'jpg';
  const rawFile = path.join(coversDir, hash + '.' + rawExt);
  if (!fs.existsSync(rawFile)) {
    try {
      fs.writeFileSync(rawFile, Buffer.from(pic.data || pic));
    } catch {
      return null;
    }
  }
  return 'novi://cover/' + hash + '.' + rawExt;
}

/* ---------- Métadonnées ---------- */

async function extractMeta(parseFile, file, coversDir) {
  const fallbackTitle = path.basename(file.path, path.extname(file.path)).trim() || 'Sans titre';
  const fallbackAlbum = path.basename(path.dirname(file.path)).trim() || 'Album inconnu';
  let common = {};
  let duration = 0;
  let coverUrl = null;
  let lyrics = null;

  try {
    const meta = await parseFile(file.path, { duration: true });
    common = meta.common || {};
    duration = (meta.format && meta.format.duration) || 0;
    if (common.picture && common.picture.length) {
      const hash = crypto
        .createHash('sha1')
        .update(file.path + ':' + file.mtimeMs + ':v2')
        .digest('hex');
      coverUrl = saveCover(common.picture[0], hash, coversDir);
    }
  } catch {
    /* métadonnées illisibles : on garde les valeurs de repli */
  }

  try {
    lyrics = readSidecarLyrics(file.path) || normalizeLyrics(common.lyrics);
  } catch {
    lyrics = null;
  }

  return {
    title: String(common.title || fallbackTitle).trim() || fallbackTitle,
    artist: String(common.artist || common.albumartist || 'Artiste inconnu').trim(),
    albumArtist: String(common.albumartist || common.artist || 'Artiste inconnu').trim(),
    album: String(common.album || fallbackAlbum).trim(),
    year: common.year || null,
    trackNo: (common.track && common.track.no) || null,
    diskNo: (common.disk && common.disk.no) || null,
    genre: (common.genre && common.genre[0]) || null,
    duration,
    coverUrl,
    lyrics
  };
}

async function scanFolder(folderPath, options = {}) {
  const coversDir = options.coversDir;
  const cacheFile = options.cacheFile;
  const onProgress = options.onProgress || (() => {});

  fs.mkdirSync(coversDir, { recursive: true });

  const { parseFile } = await import('music-metadata');

  let cache = {};
  try {
    const raw = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    if (raw && raw.version === CACHE_VERSION && raw.files) cache = raw.files;
  } catch {
    cache = {};
  }

  const files = listAudioFiles(folderPath);
  const results = new Array(files.length);
  const newCache = {};
  let nextIndex = 0;
  let done = 0;

  onProgress(0, files.length);

  async function worker() {
    while (true) {
      const index = nextIndex++;
      if (index >= files.length) break;
      const file = files[index];
      const cached = cache[file.path];
      let meta;
      if (
        cached &&
        cached.mtimeMs === file.mtimeMs &&
        cached.size === file.size &&
        cached.meta
      ) {
        meta = cached.meta;
      } else {
        meta = await extractMeta(parseFile, file, coversDir);
      }
      newCache[file.path] = { mtimeMs: file.mtimeMs, size: file.size, meta };
      results[index] = {
        id: file.path,
        path: file.path,
        ext: file.ext,
        size: file.size,
        modified: file.mtimeMs,
        ...meta
      };
      done++;
      if (done === files.length || done % 6 === 0) onProgress(done, files.length);
    }
  }

  const workerCount = Math.min(6, Math.max(1, files.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  try {
    fs.writeFileSync(cacheFile, JSON.stringify({ version: CACHE_VERSION, files: newCache }));
  } catch {
    /* cache non critique */
  }

  return results;
}

module.exports = { scanFolder, listAudioFiles, hasAudioFiles, parseLrc, AUDIO_EXTS };
