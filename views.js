'use strict';

/* Vues (HTML) de novi — dépend de icons.js (NoviUI) */

(() => {

const V = {
  esc: NoviUI.escapeHtml,
  enc: encodeURIComponent,
  dur: NoviUI.formatDuration,
  totalDur: NoviUI.formatTotalDuration,
  art: NoviUI.artBlock,
  I: NoviUI.ICONS
};

/* ---------- Helpers de données ---------- */

function trackArtist(t) { return t.artist || 'Artiste inconnu'; }
function trackAlbum(t) { return t.album || 'Album inconnu'; }
function trackCover(t) { return t.coverUrl || null; }

function isFav(state, id) { return state.favorites.includes(id); }

function trackRow(state, t, index, opts = {}) {
  const current = state.currentTrack && state.currentTrack.id === t.id;
  const activeCls = current ? ' active' : '';
  const playingCls = current && state.playing ? ' playing' : '';
  const fav = isFav(state, t.id);
  const cls = 'row' + (opts.variant ? ' ' + opts.variant : '') + activeCls + playingCls;
  const number = `<div class="row-index">
      <span class="row-num">${index + 1}</span>
      <span class="row-play">${V.I.play}</span>
      <span class="row-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    </div>`;
  const main = `<div class="row-main">
      ${opts.showArt ? V.art(trackCover(t), t.album + (t.albumArtist || t.artist || ''), '') : ''}
      <div class="row-titles">
        <div class="row-title">
          ${fav ? `<span class="row-fav" title="Favori">${V.I.heartFill}</span>` : ''}
          <span class="row-title-text">${V.esc(t.title)}</span>
        </div>
      </div>
    </div>`;
  const ctx = V.enc(opts.ctx || 'all');
  const id = V.enc(t.id);
  let cols = '';
  if (!opts.variant || opts.variant === 'with-art') {
    cols = `<div class="row-artist">${V.esc(trackArtist(t))}</div>
            <div class="row-album">${V.esc(trackAlbum(t))}</div>`;
  }
  return `<div class="${cls}" data-action="play-track" data-ctx="${ctx}" data-id="${id}" role="button" tabindex="0" aria-label="Lire ${V.esc(t.title)}">
    ${number}
    ${main}
    ${cols}
    <div class="row-time">${V.dur(t.duration)}</div>
    <button class="row-menu" data-action="track-menu" data-id="${id}" data-ctx="${ctx}" aria-label="Plus d'options">${V.I.more}</button>
  </div>`;
}

function listHead(opts = {}) {
  const cls = 'list-head' + (opts.variant ? ' ' + opts.variant : '');
  if (opts.variant === 'condensed') {
    return `<div class="${cls}"><div></div><div>Titre</div><div>Durée</div><div></div></div>`;
  }
  if (opts.variant === 'compact') {
    return `<div class="${cls}"><div>#</div><div>Titre</div><div>Durée</div><div></div></div>`;
  }
  return `<div class="${cls}"><div>#</div><div>Titre</div><div>Artiste</div><div>Album</div><div>Durée</div><div></div></div>`;
}

function albumCard(a, opts = {}) {
  const seed = a.key;
  return `<div class="card${opts.shelf ? ' shelf-card' : ''}" data-action="open-album" data-key="${V.enc(a.key)}" role="button" tabindex="0">
    <div class="art-wrap" data-action="play-album" data-key="${V.enc(a.key)}" title="Lire l'album">
      ${V.art(a.coverUrl, seed)}
      <span class="play-fab">${V.I.play}</span>
    </div>
    <div class="card-title">${V.esc(a.title)}</div>
    <div class="card-sub">${V.esc(a.artist)}${a.year ? ' · ' + a.year : ''}</div>
  </div>`;
}

function artistCard(name, coverUrl, opts = {}) {
  return `<div class="artist-card${opts.shelf ? ' shelf-card' : ''}" data-action="open-artist" data-name="${V.enc(name)}" role="button" tabindex="0">
    <div class="art-wrap">${V.art(coverUrl, name)}</div>
    <div class="card-title">${V.esc(name)}</div>
    <div class="card-sub">${V.esc(name)}</div>
  </div>`;
}

/* ---------- Page headers ---------- */

function pageHead({ kicker, title, sub, actions = '' }) {
  return `<div class="page-head">
    <div>
      ${kicker ? `<div class="page-kicker">${V.esc(kicker)}</div>` : ''}
      <h2 class="page-big-title">${V.esc(title)}</h2>
      ${sub ? `<div class="page-sub">${sub}</div>` : ''}
    </div>
    <div class="page-actions">${actions}</div>
  </div>`;
}

function playAllButtons(ctx) {
  const c = V.enc(ctx);
  return `<button class="btn btn-primary" data-action="play-ctx" data-ctx="${c}">
      ${V.I.play} Tout lire
    </button>
    <button class="btn btn-ghost" data-action="shuffle-ctx" data-ctx="${c}">
      ${V.I.shuffle} Aléatoire
    </button>`;
}

/* ---------- Vues ---------- */

function emptyLibrary() {
  return `<div class="empty-state">
    <div class="empty-art">${V.I.note}</div>
    <div class="empty-title">Votre musique, en mieux</div>
    <div class="empty-text">Choisissez le dossier qui contient vos fichiers audio (MP3, M4A, FLAC, WAV, OGG…) pour créer votre bibliothèque novi.</div>
    <button class="btn btn-primary" data-action="choose-folder">${V.I.folder} Choisir un dossier</button>
  </div>`;
}

function scanView(state) {
  const p = state.scanProgress;
  const txt = p.total
    ? `Analyse de la bibliothèque… ${p.done} / ${p.total}`
    : 'Analyse de la bibliothèque…';
  return `<div class="scan-state"><div class="spinner"></div><div class="scan-text" id="scan-text">${txt}</div></div>`;
}

function viewListen(state) {
  if (state.scanning) return scanView(state);
  if (!state.tracks.length) return emptyLibrary();

  const recent = [...state.tracks].sort((a, b) => (b.modified || 0) - (a.modified || 0)).slice(0, 8);
  const albums = state.albums.slice(0, 10);
  const artists = state.artists.slice(0, 10);
  const heroTiles = state.albums.slice(0, 2)
    .map(a => `<div class="hero-tile">${V.art(a.coverUrl, a.key)}</div>`).join('');

  const hour = new Date().getHours();
  const greeting = hour >= 18 || hour < 5 ? 'Bonsoir' : 'Bonjour';

  return `<section class="hero">
      <div class="hero-copy">
        <div class="hero-eyebrow">${greeting}</div>
        <div class="hero-title">${state.tracks.length} morceaux dans votre bibliothèque</div>
        <div class="hero-sub">${state.albums.length} albums · ${state.artists.length} artistes · ${V.totalDur(state.tracks.reduce((s, t) => s + (t.duration || 0), 0))}</div>
        <div class="detail-actions">
          <button class="btn btn-primary" data-action="play-ctx" data-ctx="all">${V.I.play} Tout lire</button>
          <button class="btn btn-ghost" data-action="shuffle-ctx" data-ctx="all">${V.I.shuffle} Aléatoire</button>
        </div>
      </div>
      <div class="hero-art">${heroTiles}</div>
    </section>

    <div class="shelf">
      <div class="shelf-head">
        <h2 class="shelf-title">Ajouts récents</h2>
        <button class="shelf-more" data-action="nav" data-nav="songs">Tout voir</button>
      </div>
      <div class="shelf-row">
        ${recent.map(t => `<div class="card shelf-card" data-action="play-track" data-ctx="recent" data-id="${V.enc(t.id)}" role="button" tabindex="0">
          <div class="art-wrap">${V.art(trackCover(t), trackAlbum(t) + trackArtist(t))}</div>
          <div class="card-title">${V.esc(t.title)}</div>
          <div class="card-sub">${V.esc(trackArtist(t))}</div>
        </div>`).join('')}
      </div>
    </div>

    <div class="shelf">
      <div class="shelf-head">
        <h2 class="shelf-title">Albums</h2>
        <button class="shelf-more" data-action="nav" data-nav="albums">Tout voir</button>
      </div>
      <div class="shelf-row">
        ${albums.map(a => albumCard(a, { shelf: true })).join('')}
      </div>
    </div>

    <div class="shelf">
      <div class="shelf-head">
        <h2 class="shelf-title">Artistes</h2>
        <button class="shelf-more" data-action="nav" data-nav="artists">Tout voir</button>
      </div>
      <div class="shelf-row">
        ${artists.map(a => `<div class="artist-card shelf-card" data-action="open-artist" data-name="${V.enc(a.name)}" role="button" tabindex="0">
          <div class="art-wrap">${V.art(a.coverUrl, a.name)}</div>
          <div class="card-title">${V.esc(a.name)}</div>
        </div>`).join('')}
      </div>
    </div>`;
}

function viewSongs(state) {
  const durations = state.tracks.reduce((s, t) => s + (t.duration || 0), 0);
  const sub = `${state.tracks.length} morceau${state.tracks.length > 1 ? 'x' : ''} · ${V.totalDur(durations)}`;
  return `${pageHead({ kicker: 'Bibliothèque', title: 'Chansons', sub, actions: playAllButtons('all') })}
    <div class="tracklist">
      ${listHead()}
      ${state.tracks.map((t, i) => trackRow(state, t, i, { ctx: 'all' })).join('')}
    </div>`;
}

function viewAlbums(state) {
  return `${pageHead({ kicker: 'Bibliothèque', title: 'Albums', sub: `${state.albums.length} album${state.albums.length > 1 ? 's' : ''}` })}
    <div class="grid">
      ${state.albums.map(a => albumCard(a)).join('')}
    </div>`;
}

function viewArtists(state) {
  return `${pageHead({ kicker: 'Bibliothèque', title: 'Artistes', sub: `${state.artists.length} artiste${state.artists.length > 1 ? 's' : ''}` })}
    <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));">
      ${state.artists.map(a => `
        <div class="artist-card" data-action="open-artist" data-name="${V.enc(a.name)}" role="button" tabindex="0">
          <div class="art-wrap" style="width:100%; aspect-ratio:1/1; margin-bottom:10px; box-shadow:0 10px 26px rgba(0,0,0,.4), 0 0 0 1px rgba(255,255,255,.06);">${V.art(a.coverUrl, a.name)}</div>
          <div class="card-title">${V.esc(a.name)}</div>
          <div class="card-sub">${a.tracks.length} morceau${a.tracks.length > 1 ? 'x' : ''}</div>
        </div>`).join('')}
    </div>`;
}

function viewFavorites(state) {
  const favs = state.tracks.filter(t => isFav(state, t.id));
  if (!favs.length) {
    return `${pageHead({ kicker: 'Bibliothèque', title: 'Favoris' })}
      <div class="empty-state" style="padding-top:40px;">
        <div class="empty-art" style="width:96px;height:96px;border-radius:26px;">${V.I.heart}</div>
        <div class="empty-title" style="font-size:20px;">Aucun favori</div>
        <div class="empty-text">Touchez le cœur d'un morceau pour le retrouver ici.</div>
      </div>`;
  }
  return `${pageHead({ kicker: 'Bibliothèque', title: 'Favoris', sub: `${favs.length} morceau${favs.length > 1 ? 'x' : ''}`, actions: playAllButtons('favorites') })}
    <div class="tracklist">
      ${listHead()}
      ${favs.map((t, i) => trackRow(state, t, i, { ctx: 'favorites' })).join('')}
    </div>`;
}

function viewPlaylists(state) {
  const cards = state.playlists.map(p => {
    const first = p.trackIds.map(id => state.trackById.get(id)).find(Boolean);
    return `<div class="playlist-card" data-action="open-playlist" data-id="${V.enc(p.id)}" role="button" tabindex="0">
      ${first && first.coverUrl
        ? `<div class="art-wrap">${V.art(first.coverUrl, p.name)}</div>`
        : `<div class="playlist-cover-icon">${V.I.playlist}</div>`}
      <div class="playlist-card-info">
        <div class="card-title">${V.esc(p.name)}</div>
        <div class="card-sub">${p.trackIds.length} morceau${p.trackIds.length > 1 ? 'x' : ''}</div>
      </div>
    </div>`;
  }).join('');

  return `${pageHead({
    kicker: 'Bibliothèque',
    title: 'Playlists',
    sub: `${state.playlists.length} playlist${state.playlists.length > 1 ? 's' : ''}`,
    actions: `<button class="btn btn-primary" data-action="new-playlist">${V.I.plus} Nouvelle playlist</button>`
  })}
    ${state.playlists.length
      ? `<div class="playlist-grid">${cards}</div>`
      : `<div class="empty-state" style="padding-top:40px;">
          <div class="empty-art" style="width:96px;height:96px;border-radius:26px;">${V.I.playlist}</div>
          <div class="empty-title" style="font-size:20px;">Aucune playlist</div>
          <div class="empty-text">Créez une playlist et ajoutez-y vos morceaux depuis le menu ⋯ de chaque titre.</div>
          <button class="btn btn-primary" data-action="new-playlist">${V.I.plus} Nouvelle playlist</button>
        </div>`}`;
}

function viewAlbumDetail(state, key) {
  const album = state.albumByKey.get(key);
  if (!album) return `<div class="search-empty">Album introuvable.</div>`;
  const ctx = 'album:' + key;
  const total = album.tracks.reduce((s, t) => s + (t.duration || 0), 0);
  const sub = `<span class="link" data-action="open-artist" data-name="${V.enc(album.artist)}">${V.esc(album.artist)}</span>
    · ${album.year ? album.year + ' · ' : ''}${album.tracks.length} morceau${album.tracks.length > 1 ? 'x' : ''} · ${V.totalDur(total)}`;
  return `<div class="detail-hero">
      <div class="detail-art">${V.art(album.coverUrl, album.key)}</div>
      <div class="detail-info">
        <div class="detail-type">Album</div>
        <div class="detail-title">${V.esc(album.title)}</div>
        <div class="detail-sub">${sub}</div>
        <div class="detail-actions">${playAllButtons(ctx)}</div>
      </div>
    </div>
    <div class="tracklist">
      ${listHead({ variant: 'condensed' })}
      ${album.tracks.map((t, i) => trackRow(state, t, i, { ctx, variant: 'condensed' })).join('')}
    </div>`;
}

function viewArtistDetail(state, name) {
  const artist = state.artistByName.get(name);
  if (!artist) return `<div class="search-empty">Artiste introuvable.</div>`;
  const ctx = 'artist:' + name;
  const top = [...artist.tracks].sort((a, b) => (b.playCount || 0) - (a.playCount || 0)).slice(0, 6);
  const albums = state.albums.filter(a => a.artist === name);
  return `<div class="detail-hero">
      <div class="detail-art round">${V.art(artist.coverUrl, artist.name)}</div>
      <div class="detail-info">
        <div class="detail-type">Artiste</div>
        <div class="detail-title">${V.esc(artist.name)}</div>
        <div class="detail-sub">${artist.tracks.length} morceau${artist.tracks.length > 1 ? 'x' : ''} · ${albums.length} album${albums.length > 1 ? 's' : ''}</div>
        <div class="detail-actions">${playAllButtons(ctx)}</div>
      </div>
    </div>
    ${albums.length ? `<div class="shelf">
      <div class="shelf-head"><h2 class="shelf-title">Albums</h2></div>
      <div class="shelf-row">${albums.map(a => albumCard(a, { shelf: true })).join('')}</div>
    </div>` : ''}
    <div class="shelf">
      <div class="shelf-head"><h2 class="shelf-title">Chansons</h2></div>
      <div class="tracklist">
        ${listHead({ variant: 'condensed' })}
        ${top.map((t, i) => trackRow(state, t, i, { ctx, variant: 'condensed' })).join('')}
      </div>
    </div>`;
}

function viewPlaylistDetail(state, id) {
  const playlist = state.playlists.find(p => p.id === id);
  if (!playlist) return `<div class="search-empty">Playlist introuvable.</div>`;
  const tracks = playlist.trackIds.map(tid => state.trackById.get(tid)).filter(Boolean);
  const ctx = 'playlist:' + id;
  const first = tracks.find(t => t.coverUrl);
  const total = tracks.reduce((s, t) => s + (t.duration || 0), 0);
  return `<div class="detail-hero">
      <div class="detail-art">${first ? V.art(first.coverUrl, playlist.name) : V.art(null, playlist.name)}</div>
      <div class="detail-info">
        <div class="detail-type">Playlist</div>
        <div class="detail-title">${V.esc(playlist.name)}</div>
        <div class="detail-sub">${tracks.length} morceau${tracks.length > 1 ? 'x' : ''}${tracks.length ? ' · ' + V.totalDur(total) : ''}</div>
        <div class="detail-actions">
          ${tracks.length ? playAllButtons(ctx) : ''}
          <button class="btn btn-ghost" data-action="rename-playlist" data-id="${V.enc(id)}">Renommer</button>
          <button class="btn btn-ghost" data-action="delete-playlist" data-id="${V.enc(id)}">${V.I.trash} Supprimer</button>
        </div>
      </div>
    </div>
    ${tracks.length
      ? `<div class="tracklist">
          ${listHead({ variant: 'with-art' })}
          ${tracks.map((t, i) => trackRow(state, t, i, { ctx, variant: 'with-art', showArt: true })).join('')}
        </div>`
      : `<div class="empty-state" style="padding-top:24px;">
          <div class="empty-title" style="font-size:18px;">Playlist vide</div>
          <div class="empty-text">Ajoutez des morceaux depuis le menu ⋯ d'un titre dans Chansons, un album ou la recherche.</div>
        </div>`}`;
}

function viewSettings(state) {
  const folderName = state.currentFolder ? state.currentFolder.split('/').filter(Boolean).pop() : 'Aucun';
  return `${pageHead({ kicker: 'novi', title: 'Réglages' })}
    <div class="settings">
      <div class="settings-card">
        <div class="settings-row">
          <div>
            <div class="settings-label">Dossier musique</div>
            <div class="settings-hint">${V.esc(state.currentFolder || 'Aucun dossier sélectionné')}</div>
          </div>
          <div class="page-actions">
            <button class="btn btn-ghost" data-action="rescan">Réanalyser</button>
            <button class="btn btn-ghost" data-action="choose-folder">Changer</button>
          </div>
        </div>
        <div class="settings-row">
          <div>
            <div class="settings-label">Bibliothèque</div>
            <div class="settings-hint">${state.tracks.length} morceaux · ${state.albums.length} albums · ${state.artists.length} artistes</div>
          </div>
        </div>
        <div class="settings-row">
          <div style="flex:1;min-width:180px;">
            <div class="settings-label">AutoMix</div>
            <div class="settings-hint">Fondu enchaîné entre les morceaux, comme Apple Music et Spotify.</div>
          </div>
          <button class="switch${state.automix ? ' on' : ''}" data-action="toggle-automix" role="switch" aria-checked="${state.automix ? 'true' : 'false'}" aria-label="Activer AutoMix"><span></span></button>
        </div>
        ${state.automix ? `<div class="settings-row">
          <div>
            <div class="settings-label">Durée du fondu</div>
            <div class="settings-hint">Le morceau suivant démarre en douceur avant la fin du précédent.</div>
          </div>
          <div class="seg" role="group" aria-label="Durée du fondu">
            ${[2, 4, 6, 8].map(s => `<button class="seg-btn${state.automixDur === s ? ' active' : ''}" data-action="automix-dur" data-dur="${s}">${s} s</button>`).join('')}
          </div>
        </div>` : ''}
        <div class="settings-row">
          <div>
            <div class="settings-label">Raccourcis clavier</div>
            <div class="settings-hint"><span class="settings-kbd">Espace</span> lire / pause · <span class="settings-kbd">←</span> <span class="settings-kbd">→</span> reculer / avancer · <span class="settings-kbd">↑</span> <span class="settings-kbd">↓</span> volume · <span class="settings-kbd">M</span> couper le son</div>
          </div>
        </div>
        <div class="settings-row">
          <div>
            <div class="settings-label">À propos</div>
            <div class="settings-hint">novi 2.2 · lecteur de musique local pour Linux</div>
          </div>
        </div>
      </div>
    </div>`;
}

function viewSearch(state) {
  const q = state.query.trim().toLowerCase();
  if (!q) return `<div class="search-empty">Recherchez un titre, un album ou un artiste.</div>`;
  const tracks = state.searchTracks;
  const albums = state.searchAlbums;
  const artists = state.searchArtists;
  if (!tracks.length && !albums.length && !artists.length) {
    return `<div class="search-empty">Aucun résultat pour « ${V.esc(state.query)} ».</div>`;
  }
  let html = '';
  if (tracks.length) {
    html += `<div class="search-section">
      <div class="shelf-head"><h2 class="shelf-title">Chansons</h2><span class="page-sub">${tracks.length} résultat${tracks.length > 1 ? 's' : ''}</span></div>
      <div class="tracklist">
        ${listHead()}
        ${tracks.slice(0, 50).map((t, i) => trackRow(state, t, i, { ctx: 'search' })).join('')}
      </div>
    </div>`;
  }
  if (albums.length) {
    html += `<div class="search-section">
      <div class="shelf-head"><h2 class="shelf-title">Albums</h2></div>
      <div class="grid">${albums.map(a => albumCard(a)).join('')}</div>
    </div>`;
  }
  if (artists.length) {
    html += `<div class="search-section">
      <div class="shelf-head"><h2 class="shelf-title">Artistes</h2></div>
      <div class="grid" style="grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));">
        ${artists.map(a => `<div class="artist-card" data-action="open-artist" data-name="${V.enc(a.name)}" role="button" tabindex="0">
          <div class="art-wrap" style="width:100%; aspect-ratio:1/1; margin-bottom:10px;">${V.art(a.coverUrl, a.name)}</div>
          <div class="card-title">${V.esc(a.name)}</div>
        </div>`).join('')}
      </div>
    </div>`;
  }
  return html;
}

window.NoviViews = {
  viewListen,
  viewSongs,
  viewAlbums,
  viewArtists,
  viewFavorites,
  viewPlaylists,
  viewAlbumDetail,
  viewArtistDetail,
  viewPlaylistDetail,
  viewSettings,
  viewSearch,
  scanView,
  emptyLibrary
};

})();
