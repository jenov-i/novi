<p align="center">
  <img src="assets/icon.svg" width="112" height="112" alt="Logo novi" />
</p>

<h1 align="center">novi</h1>

<p align="center">Lecteur de musique local pour Debian / Linux, inspiré d'<strong>Apple Music</strong> : verre dépoli (liquid glass), thème dynamique tiré des pochettes, AutoMix et paroles synchronisées.</p>

## Charte graphique

- **Logo** : un **N angulaire** en deux facettes, tracé à 45° (référence monochrome blanche sur encre). Il est posé en blanc sur une tuile dégradée corail → rouge signature (`#fa2d48`) → magenta avec reflet en biseau (`assets/icon.svg`, décliné en `assets/icon.png` 1024×1024). Le même monogramme sert de marque dans la barre latérale ; la tuile prend la couleur du thème du morceau en cours.
- **Icônes « facettes »** : jeu d'icônes dessiné sur une grille de 24 px, contours géométriques (1,8 px, angles doux) associés à un aplat translucide (`currentColor` à 10–28 %) qui rappelle les deux facettes du N. Les icônes sont centralisées dans `icons.js` et injectées dans le HTML via `data-icon="…"`.
- **Palette** : base encre `#060608`, texte clair `#f6f5f8`, accent signature `#fa2d48` — le thème dynamique remplace ces teintes selon la pochette en cours.
- **Typographie** : Sora (titres, chiffres) et Manrope (texte), sous-ensemble latin local.

Lit vos fichiers locaux : MP3, M4A, AAC, FLAC, WAV, OGG, OPUS, WMA, AIFF.

## Fonctionnalités

- **Bibliothèque** : scan récursif d'un dossier, lecture des métadonnées (titre, artiste, album, année, piste, durée, pochette) via `music-metadata`, cache des pochettes et des métadonnées.
- **Vues** : Écouter (accueil), Chansons, Albums, Artistes, Favoris, Playlists, Recherche instantanée, Réglages.
- **Pages détail** : album (pistes dans l'ordre), artiste (albums + chansons), playlist.
- **Playlists** : création, renommage, suppression, ajout / retrait de morceaux depuis le menu `⋯`.
- **Favoris** : cœur sur chaque morceau et dans le lecteur (icône pleine quand le morceau est aimé).
- **Lecteur** : lecture / pause, précédent / suivant, aléatoire, répétition (tout / un titre), volume, barre de progression, mute.
- **AutoMix** : fondu enchaîné entre les morceaux (2, 4, 6 ou 8 s), comme Apple Music et Spotify. Le morceau suivant est préchargé sur une seconde platine et démarre en douceur avant la fin du précédent (fondu d'égal puissance, sans coupure). Activable depuis le lecteur ou les Réglages.
- **Paroles** : récupérées localement (tag `LYRICS`/`USLT` ou fichier `.lrc` à côté du morceau), sinon en ligne via [LRCLIB](https://lrclib.net) (cache local). Panneau défilant dans **Lecture en cours**, paroles synchronisées mises en surbrillance, clic sur une ligne pour s'y rendre.
- **Lecture en cours** : vue plein écran avec fond flouté de la pochette, thème complet, paroles, accès via la pochette du lecteur ou le bouton en bas à droite.
- **Thème dynamique** : les 6 couleurs (accent, accent secondaire, fonds, halos) sont calculées depuis la pochette du morceau en cours (k-means) et appliquées à toute l'interface : verre, fond, halos, lecture en cours, transitions douces. Repli sur l'accent signature `#fa2d48` pour les pochettes monochromes.
- **Pochettes sans saccade** : fondu enchaîné en deux calques, image préchargée (pochette et piste suivantes) avant affichage.
- **Typographie** : Sora (titres) et Manrope (texte), polices locales intégrées (woff2).
- **Fenêtre** : sans cadre, coins arrondis, fond transparent, boutons style GNOME à droite (réduire / agrandir / fermer), redimensionnable de 1180×780 jusqu'à 320×340 (taille d'une pochette). Mise en page adaptative : barre latérale en rail puis tiroir, lecteur sur deux rangées, Lecture en cours compacte, prise en charge des fenêtres basses.
- **Raccourcis clavier** : `Espace` lire/pause · `←` / `→` ±5 s · `↑` / `↓` volume · `M` couper le son · `Échap` fermer.
- **Persistance** : dossier musique, volume, favoris, playlists, AutoMix et bornes de la fenêtre sont conservés entre deux lancements.

## Installation rapide (Debian)

```bash
chmod +x install-debian.sh
./install-debian.sh
./start.sh
```

L'application apparaît ensuite dans votre menu d'applications sous le nom **novi**.

## Utilisation

1. Au premier lancement, cliquez sur **Choisir un dossier** (ou sur le `+` de la carte dossier en bas de la barre latérale).
2. Sélectionnez le dossier contenant vos fichiers audio.
3. novi analyse récursivement le dossier et construit la bibliothèque.
4. Cliquez sur un morceau pour le lire ; cliquez sur la pochette du lecteur pour ouvrir **Lecture en cours**.

## Stack

- **Electron 31** (fenêtre native transparente, sans cadre, `contextIsolation`)
- HTML / CSS / JS pur (aucun framework)
- `music-metadata` pour les tags et pochettes
- Design : `backdrop-filter: blur()`, verre dépoli, dégradés ambiants, animations douces
- Polices : Sora & Manrope (sous-ensemble latin, `assets/fonts/*.woff2`)
- Paroles en ligne : API publique LRCLIB (requêtes effectuées uniquement dans le processus principal)

## Fichiers principaux

| Fichier | Rôle |
| --- | --- |
| `main.js` | Processus principal : fenêtre, protocole `novi://` des pochettes, IPC, config, thème (k-means), paroles LRCLIB |
| `library.js` | Scan récursif, extraction des métadonnées, pochettes 768 px, paroles locales (tags + `.lrc`), cache |
| `preload.js` | Pont sécurisé `window.novi` (`fetchLyrics` inclus) |
| `index.html` / `style.css` | Structure et design liquid glass, thème dynamique, responsive |
| `icons.js` | Jeu d'icônes « facettes » (`ICONS`), hydratation `data-icon`, utilitaires de formatage |
| `views.js` / `renderer.js` | Rendu des vues, état, double platine AutoMix, paroles |

Les données (config, cache, pochettes, cache des paroles, bornes de fenêtre) sont stockées dans `~/.config/novi/` ; favoris, playlists, volume et AutoMix dans le `localStorage` de l'application.

## Dév

```bash
npm install       # installer electron
npm start         # lancer en mode développement
npm run dist      # construire AppImage + .deb (electron-builder)
npm run dist:deb  # construire uniquement le paquet Debian (dist/novi_<version>_amd64.deb)
```

## Paquet Debian (.deb)

Le paquet généré installe l'application dans `/opt/novi`, le lanceur `/usr/bin/novi`, l'entrée de menu et l'icône système dans toutes les tailles hicolor standard (`build/icons/16x16.png` → `512x512.png`, générées depuis `assets/icon.png`) :

```bash
npm run dist:deb
sudo apt install ./dist/novi_2.2.0_amd64.deb
novi   # ou depuis le menu Applications
```

Le dossier `dist/` (artefacts de build) n'est pas versionné.

## Licence

Projet distribué sous licence **MIT** — voir le fichier [LICENSE](LICENSE).

Copyright (c) 2026 jenov-i.
