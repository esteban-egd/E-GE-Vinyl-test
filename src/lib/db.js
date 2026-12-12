import Dexie from 'dexie';

// Base locale : bibliothèque hors-ligne + cache. Nouvelle base (l'ancienne EGEVinylDB est ignorée).
export const db = new Dexie('egev');

db.version(1).stores({
  likes: 'id, likedAt',
  playlists: 'id, updatedAt',
  artists: 'id, followedAt',
  history: '++key, id, playedAt',
  searches: 'q, at',
  kv: 'k',
});

export const kv = {
  get: async (k, d = null) => (await db.kv.get(k))?.v ?? d,
  set: (k, v) => db.kv.put({ k, v }),
};
