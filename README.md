# E-GE Vinyl

Lecteur de musique web (PWA, Android, Windows) construit autour d'une platine vinyle interactive, avec une interface en verre dépoli.

## Fonctionnalités

- **Platine** : le disque tourne avec de l'inertie au démarrage et à l'arrêt, à 33 ⅓ ou 45 tours. Le bras suit le sillon de façon réaliste : son angle est calculé par la loi des cosinus pour que le diamant reste sur le bon rayon. Le bras se lève quand on met en pause, et on peut le saisir pour se déplacer dans le morceau. Quatre styles de vinyle au choix, et un halo aux couleurs de la pochette.
- **Recherche instantanée** : titres, artistes et albums (catalogue Deezer), avec meilleur résultat, filtres, historique et parcours par genre.
- **Lecture** : chaque titre est associé côté serveur à la bonne version sur YouTube Music (titre, artiste et durée sont comparés), puis lu dans un lecteur YouTube invisible. On peut ensuite choisir lire ensuite / à la fin de la file, aléatoire, répétition et minuterie de sommeil. La lecture automatique enchaîne sur une radio de l'artiste, et les contrôles de l'écran verrouillé fonctionnent (Media Session).
- **Paroles synchronisées** (LRCLIB) : un clic sur une ligne y amène la lecture.
- **Bibliothèque** : favoris, playlists (création, réorganisation, ajout rapide), artistes suivis, historique, export JSON.
- **Mixes instantanés** : Tendances, Mix nuit, Découvertes (à partir de tes artistes les plus écoutés).
- **Profils** : avatar, bannière, bio, statistiques, top artistes.
- **Amis** (avec compte) : demandes d'ami, statut « écoute en ce moment », envoi de sons avec un message, notifications en temps réel.
- **Thèmes** : mode nuit / clair et six couleurs d'accent.
- **Raccourcis** : `Espace` lecture/pause, `Maj+→/←` titre suivant/précédent, `/` recherche, `N` platine.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:3000 (API + Vite)
npm run build      # build web + serveur
```

### Comptes (facultatif)

Sans configuration, l'app marche en **mode local** : la bibliothèque est enregistrée dans le navigateur (IndexedDB).
Pour les comptes, la synchro et les amis :

1. Crée un projet Supabase et exécute `supabase_schema.sql` dans l'éditeur SQL.
2. Copie `.env.example` en `.env` et remplis `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.

À la connexion, les favoris enregistrés en local sont importés dans le compte.

### Apps natives (Electron / Android)

Les builds natifs n'embarquent pas le serveur. Renseigne `VITE_API_BASE` avec l'URL du site déployé (par exemple `https://ton-site.vercel.app`) pour qu'ils utilisent son `/api`.

## Architecture

```
api/_lib/music.js   logique API partagée (Deezer + correspondance YouTube Music)
api/router.js       fonction Vercel unique (toutes les routes /api/* y sont réécrites)
server.ts           serveur Express local (API + Vite)
src/state/          réglages, compte, bibliothèque, lecteur, amis, menus
src/components/     shell (barre latérale glass, dock, mini-lecteur), platine, UI
src/pages/          Accueil, Recherche, Explorer, Genre, Artiste, Album, Playlist,
                    Bibliothèque, Profil, Amis, Réglages, Bienvenue
```

Routes API : `search`, `suggest`, `charts`, `releases`, `genres`, `genre`, `artist`, `album`, `radio`, `resolve`.

## Limites connues

- **Pas d'écoute hors-ligne** : YouTube refuse désormais de servir les fichiers audio complets sans « PO token ». La fonction a donc été retirée plutôt que laissée en panne.
- La lecture passe par le lecteur YouTube intégré : certains titres dont l'intégration est bloquée par l'ayant droit sont automatiquement passés.
