import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { music } from '../lib/api';
import { useLibrary } from './library';
import { useSettings } from './settings';

// Moteur de lecture :
//  - titres téléchargés → <audio> (blob local, hors-ligne)
//  - sinon → lecteur YouTube invisible (titre résolu côté serveur via /api/resolve)
// Le temps de lecture vit dans un contexte séparé pour ne pas re-rendre toute l'app 4×/s.

const PlayerCtx = createContext(null);
const TimeCtx = createContext({ time: 0, duration: 0 });

const VOL_KEY = 'egev.volume';

// iPhone / iPad (iPadOS se présente comme un Mac tactile)
const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// Vidéos refusées par YouTube sur cet appareil (intégration bloquée par l'ayant droit) :
// on ne les retente pas, on passe directement aux vidéos de secours.
const BAD_KEY = 'egev.ytBlocked';
const badIds = (() => {
  try {
    return new Set(JSON.parse(localStorage.getItem(BAD_KEY) || '[]'));
  } catch {
    return new Set();
  }
})();
function markBad(id) {
  if (!id || badIds.has(id)) return;
  badIds.add(id);
  try {
    localStorage.setItem(BAD_KEY, JSON.stringify([...badIds].slice(-400)));
  } catch {}
}
let ytApiPromise = null;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytApiPromise)
    ytApiPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT);
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    });
  return ytApiPromise;
}

export function PlayerProvider({ children }) {
  const { logPlay } = useLibrary();
  const { autoplay } = useSettings();

  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  // « cueing » : lecture demandée, on attend que le diamant de la platine se pose
  const [cueing, setCueing] = useState(false);
  const [error, setError] = useState(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(() => {
    const v = parseFloat(localStorage.getItem(VOL_KEY));
    return Number.isFinite(v) ? v : 0.8;
  });
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // off | all | one
  const [sleepAt, setSleepAt] = useState(null); // timestamp
  const [ytReady, setYtReady] = useState(false);

  const ytRef = useRef(null);
  const ytHostRef = useRef(null);
  const audioRef = useRef(null);
  const engineRef = useRef(null); // 'yt' | 'audio'
  const reqRef = useRef(0);
  const stateRef = useRef({});

  // ---------- porte « diamant posé » ----------
  // Quand la platine est affichée, elle s'enregistre ici : le son ne démarre qu'une fois le
  // bras arrivé et posé sur le disque. Sans platine à l'écran, le son part tout de suite.
  const needleRef = useRef(null); // (go) => void, fourni par la platine
  // iOS n'autorise le son qu'en réponse directe à un toucher : tant que le lecteur n'a pas
  // joué une première fois, on démarre sans attendre le bras de la platine.
  const unlockedRef = useRef(!IOS);
  const altRef = useRef(null); // { req, ids: [videoId…], i, play } vidéos à essayer pour le titre courant
  const watchRef = useRef(0);
  const cueRef = useRef(null); // départ en attente
  const cueTimer = useRef(0);
  const cancelCue = useCallback(() => {
    cueRef.current = null;
    clearTimeout(cueTimer.current);
    setCueing(false);
  }, []);
  const gated = useCallback((start) => {
    clearTimeout(cueTimer.current);
    const gate = needleRef.current;
    if (!gate || document.hidden || !unlockedRef.current) {
      cueRef.current = null;
      return start();
    }
    setCueing(true); // repassé à false quand le son sort vraiment
    const go = () => {
      if (cueRef.current !== go) return;
      cueRef.current = null;
      clearTimeout(cueTimer.current);
      start();
    };
    cueRef.current = go;
    cueTimer.current = setTimeout(go, 4500); // filet de sécurité
    gate(go);
  }, []);
  const registerNeedle = useCallback((fn) => {
    needleRef.current = fn;
    return () => {
      if (needleRef.current !== fn) return;
      needleRef.current = null;
      cueRef.current?.(); // platine démontée : on libère le départ en attente
    };
  }, []);
  const current = queue[index] || null;
  stateRef.current = { queue, index, repeat, shuffle, autoplay, current, volume, muted };

  // ---------- moteurs ----------
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;width:1px;height:1px;left:-10px;bottom:0;opacity:0;pointer-events:none;';
    const target = document.createElement('div');
    host.appendChild(target);
    document.body.appendChild(host);
    ytHostRef.current = host;

    loadYouTubeApi().then((YT) => {
      ytRef.current = new YT.Player(target, {
        width: 1,
        height: 1,
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, origin: location.origin },
        events: {
          onReady: () => setYtReady(true),
          onStateChange: (e) => onYtState(e.data),
          onError: (e) => onYtError(e.data),
        },
      });
    });

    return () => {
      audio.pause();
      host.remove();
    };
  }, []); // eslint-disable-line

  // Écouteurs <audio>
  useEffect(() => {
    const a = audioRef.current;
    const on = (ev, fn) => (a.addEventListener(ev, fn), () => a.removeEventListener(ev, fn));
    const offs = [
      on('timeupdate', () => engineRef.current === 'audio' && setTime(a.currentTime)),
      on('loadedmetadata', () => engineRef.current === 'audio' && setDuration(a.duration)),
      on('playing', () => engineRef.current === 'audio' && (setIsPlaying(true), setIsLoading(false), setCueing(false))),
      on('pause', () => engineRef.current === 'audio' && setIsPlaying(false)),
      on('ended', () => engineRef.current === 'audio' && handleEnded()),
    ];
    return () => offs.forEach((f) => f());
  }, []); // eslint-disable-line

  // Sondage du temps YouTube
  useEffect(() => {
    if (!isPlaying || engineRef.current !== 'yt') return;
    const id = setInterval(() => {
      const p = ytRef.current;
      if (!p?.getCurrentTime) return;
      setTime(p.getCurrentTime() || 0);
      const d = p.getDuration?.() || 0;
      if (d) setDuration(d);
    }, 250);
    return () => clearInterval(id);
  }, [isPlaying]);

  function onYtState(s) {
    if (engineRef.current !== 'yt') return;
    const YTS = window.YT.PlayerState;
    if (s === YTS.PLAYING) {
      unlockedRef.current = true;
      clearTimeout(watchRef.current);
      toast.dismiss('ios-tap');
      setIsPlaying(true);
      setIsLoading(false);
      setCueing(false);
      setError(null);
    } else if (s === YTS.PAUSED) setIsPlaying(false);
    else if (s === YTS.BUFFERING) setIsLoading(true);
    else if (s === YTS.ENDED) handleEnded();
  }

  function onYtError(code) {
    if (engineRef.current !== 'yt') return;
    const alt = altRef.current;
    const blocked = code === 101 || code === 150;
    if (alt && alt.req === reqRef.current) {
      if (blocked) markBad(alt.ids[alt.i]);
      // une autre version du même titre (audio officiel, clip, paroles…) avant d'abandonner
      if ([2, 5, 100, 101, 150].includes(code) && alt.i < alt.ids.length - 1) {
        alt.i += 1;
        const p = ytRef.current;
        if (alt.play) {
          p.loadVideoById(alt.ids[alt.i]);
          watchPlayback(alt.req);
        } else p.cueVideoById(alt.ids[alt.i]);
        return;
      }
    }
    // 101/150 : intégration interdite par l'ayant droit → on passe au suivant
    clearTimeout(watchRef.current);
    setError(code === 101 || code === 150 ? 'Lecture bloquée par l’ayant droit' : 'Lecture impossible');
    setIsLoading(false);
    cancelCue();
    toast.error('Titre indisponible, on passe au suivant');
    setTimeout(() => next(true), 800);
  }

  // Volume appliqué aux deux moteurs
  useEffect(() => {
    localStorage.setItem(VOL_KEY, String(volume));
    const v = muted ? 0 : volume;
    if (audioRef.current) audioRef.current.volume = v;
    try {
      ytRef.current?.setVolume?.(Math.round(v * 100));
    } catch {}
  }, [volume, muted, ytReady]);

  // iOS : si le navigateur a refusé de lancer le son (pas de toucher récent), on ne reste pas
  // bloqué sur « chargement » : on repasse en pause et on invite à toucher ▶ (une seule fois,
  // ensuite le lecteur est débloqué et les titres s'enchaînent tout seuls).
  function watchPlayback(req, tries = 0) {
    if (unlockedRef.current) return;
    clearTimeout(watchRef.current);
    watchRef.current = setTimeout(() => {
      if (req !== reqRef.current || engineRef.current !== 'yt' || unlockedRef.current) return;
      const st = ytRef.current?.getPlayerState?.();
      if (st === 1) return;
      if (st === 3 && tries < 3) return watchPlayback(req, tries + 1); // réseau lent : on patiente
      setIsLoading(false);
      setIsPlaying(false);
      setCueing(false);
      cueRef.current = null;
      toast('Touche ▶ pour lancer la lecture', { id: 'ios-tap', icon: '▶', duration: 5000 });
    }, 2600);
  }

  // ---------- chargement d'un titre ----------
  const loadTrack = useCallback(
    async (track, autoplayNow = true) => {
      const req = ++reqRef.current;
      cueRef.current = null;
      clearTimeout(cueTimer.current);
      setError(null);
      setIsLoading(true);
      setTime(0);
      setDuration(track.duration || 0);
      engineRef.current = null;
      audioRef.current.pause();
      try {
        ytRef.current?.pauseVideo?.();
      } catch {}

      if (!navigator.onLine) {
        setIsLoading(false);
        setCueing(false);
        setError('Pas de connexion internet');
        return;
      }

      // résolution YouTube (+ vidéos de secours)
      let videoId = track.videoId;
      let alts = track.alts || [];
      try {
        if (!videoId) {
          const r = await music.resolve(track);
          videoId = r.videoId;
          alts = r.alts || [];
          if (req !== reqRef.current) return;
          setQueue((q) => q.map((t) => (t.id === track.id ? { ...t, videoId, alts } : t)));
        }
      } catch {
        if (req !== reqRef.current) return;
        setIsLoading(false);
        setCueing(false);
        setError('Introuvable');
        toast.error(`« ${track.title} » introuvable`);
        return;
      }

      // pas d'attente inutile : sur iOS, chaque délai éloigne la lecture du toucher qui l'autorise
      if (!ytRef.current?.loadVideoById) {
        await loadYouTubeApi();
        for (let i = 0; i < 40 && !ytRef.current?.loadVideoById; i++) await new Promise((r) => setTimeout(r, 100));
      }
      if (req !== reqRef.current) return;
      engineRef.current = 'yt';
      const p = ytRef.current;
      const { volume: v, muted: m } = stateRef.current;
      p.setVolume?.(Math.round((m ? 0 : v) * 100));
      // la vidéo principale d'abord (sauf si elle est déjà connue comme bloquée ici), puis les secours
      const ids = [videoId, ...alts].filter((id, k, a) => id && a.indexOf(id) === k);
      const usable = ids.filter((id) => !badIds.has(id));
      const list = usable.length ? usable : ids;
      altRef.current = { req, ids: list, i: 0, play: autoplayNow };
      videoId = list[0];
      if (autoplayNow && (!needleRef.current || !unlockedRef.current)) {
        p.loadVideoById(videoId);
        watchPlayback(req);
      } else if (autoplayNow) {
        // la vidéo se prépare pendant que le bras rejoint le disque
        p.cueVideoById(videoId);
        gated(() => {
          if (req === reqRef.current) p.playVideo();
        });
      } else {
        p.cueVideoById(videoId);
        setIsLoading(false);
        setCueing(false);
      }
      logPlay({ ...track, videoId });
    },
    [logPlay, gated]
  );

  // Lance le titre courant quand l'index change
  const pendingAutoplay = useRef(true);
  const lastLoadedRef = useRef(null);
  useEffect(() => {
    if (!current) return;
    const key = `${index}:${current.id}`;
    if (lastLoadedRef.current === key) return;
    lastLoadedRef.current = key;
    loadTrack(current, pendingAutoplay.current);
    pendingAutoplay.current = true;
  }, [current, index, loadTrack]);

  // Pré-résout le titre suivant pour un enchaînement rapide
  useEffect(() => {
    const n = queue[index + 1];
    if (n && !n.videoId && navigator.onLine)
      music
        .resolve(n)
        .then((r) => setQueue((q) => q.map((t) => (t.id === n.id ? { ...t, videoId: r.videoId, alts: r.alts || [] } : t))))
        .catch(() => {});
  }, [index, queue.length]); // eslint-disable-line

  // ---------- contrôles ----------
  const playList = useCallback((list, start = 0) => {
    if (!list?.length) return;
    let q = list.slice();
    let i = start;
    if (stateRef.current.shuffle) {
      const first = q[start];
      q = [first, ...shuffleArr(q.filter((_, k) => k !== start))];
      i = 0;
    }
    lastLoadedRef.current = null;
    setQueue(q);
    setIndex(i);
  }, []);

  const playTrack = useCallback(
    (track, context) => {
      if (context?.length) {
        const i = context.findIndex((t) => t.id === track.id);
        return playList(context, Math.max(0, i));
      }
      lastLoadedRef.current = null;
      setQueue([track]);
      setIndex(0);
    },
    [playList]
  );

  const pause = useCallback(() => {
    cancelCue();
    if (engineRef.current === 'audio') audioRef.current.pause();
    else ytRef.current?.pauseVideo?.();
    setIsPlaying(false);
  }, []);

  const resume = useCallback(() => {
    if (!stateRef.current.current) return;
    if (engineRef.current === 'audio') gated(() => audioRef.current.play().catch(() => {}));
    else if (engineRef.current === 'yt') {
      gated(() => ytRef.current?.playVideo?.());
      watchPlayback(reqRef.current);
    }
    else loadTrack(stateRef.current.current, true);
  }, [loadTrack, gated]);

  const toggle = useCallback(() => (isPlaying || cueing ? pause() : resume()), [isPlaying, cueing, pause, resume]);

  const seek = useCallback((t) => {
    t = Math.max(0, t);
    setTime(t);
    if (engineRef.current === 'audio') audioRef.current.currentTime = t;
    else ytRef.current?.seekTo?.(t, true);
  }, []);

  async function extendWithRadio() {
    const { current: c, queue: q } = stateRef.current;
    if (!c?.artistId) return false;
    try {
      const tracks = await music.radio(c.artistId);
      const have = new Set(q.map((t) => t.id));
      const fresh = tracks.filter((t) => !have.has(t.id)).slice(0, 15);
      if (!fresh.length) return false;
      setQueue((qq) => [...qq, ...fresh]);
      return true;
    } catch {
      return false;
    }
  }

  const next = useCallback(async (auto = false) => {
    const { queue: q, index: i, repeat: r, autoplay: ap } = stateRef.current;
    if (i < q.length - 1) return setIndex(i + 1);
    if (r === 'all' && q.length) {
      if (q.length === 1) return seek(0), resume();
      lastLoadedRef.current = null;
      return setIndex(0);
    }
    if (ap && (await extendWithRadio())) return setIndex(i + 1);
    if (auto) {
      setIsPlaying(false);
      seek(0);
      pause();
    }
  }, []); // eslint-disable-line

  const prev = useCallback(() => {
    const { index: i } = stateRef.current;
    const t = engineRef.current === 'audio' ? audioRef.current.currentTime : ytRef.current?.getCurrentTime?.() || 0;
    if (t > 3 || i <= 0) return seek(0);
    setIndex(i - 1);
  }, [seek]);

  function handleEnded() {
    const { repeat: r, current: c } = stateRef.current;
    if (sleepRef.current === 'end') {
      sleepRef.current = null;
      setSleepAt(null);
      setIsPlaying(false);
      return;
    }
    if (r === 'one' && c) return seek(0), resume();
    next(true);
  }

  const jumpTo = useCallback((i) => {
    lastLoadedRef.current = null;
    setIndex(i);
  }, []);

  const addNext = useCallback((track) => {
    setQueue((q) => {
      const { index: i } = stateRef.current;
      if (i < 0) {
        setIndex(0);
        return [track];
      }
      const rest = q.filter((t, k) => k <= i || t.id !== track.id);
      rest.splice(i + 1, 0, track);
      return rest;
    });
    toast('Lu juste après', { icon: '↪' });
  }, []);

  const addToQueue = useCallback((track) => {
    setQueue((q) => {
      if (stateRef.current.index < 0) setIndex(0);
      return [...q, track];
    });
    toast('Ajouté à la file', { icon: '＋' });
  }, []);

  const removeAt = useCallback((k) => {
    const { index: i } = stateRef.current;
    if (k === i) return;
    setQueue((q) => q.filter((_, j) => j !== k));
    if (k < i) setIndex(i - 1);
  }, []);

  const moveItem = useCallback((from, to) => {
    setQueue((q) => {
      const a = q.slice();
      const [it] = a.splice(from, 1);
      a.splice(to, 0, it);
      const { index: i } = stateRef.current;
      if (from === i) setIndex(to);
      else if (from < i && to >= i) setIndex(i - 1);
      else if (from > i && to <= i) setIndex(i + 1);
      return a;
    });
  }, []);

  const clearQueue = useCallback(() => {
    const c = stateRef.current.current;
    setQueue(c ? [c] : []);
    setIndex(c ? 0 : -1);
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((s) => {
      const on = !s;
      if (on) {
        setQueue((q) => {
          const { index: i } = stateRef.current;
          if (i < 0) return q;
          return [...q.slice(0, i + 1), ...shuffleArr(q.slice(i + 1))];
        });
      }
      return on;
    });
  }, []);

  const cycleRepeat = useCallback(() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')), []);
  const setVolume = useCallback((v) => {
    setVolumeState(Math.min(1, Math.max(0, v)));
    setMuted(false);
  }, []);

  // ---------- minuterie de sommeil ----------
  const sleepRef = useRef(null);
  const setSleep = useCallback((minutes) => {
    if (minutes === null) {
      sleepRef.current = null;
      setSleepAt(null);
    } else if (minutes === 'end') {
      sleepRef.current = 'end';
      setSleepAt('end');
    } else {
      sleepRef.current = Date.now() + minutes * 60e3;
      setSleepAt(sleepRef.current);
    }
  }, []);
  useEffect(() => {
    if (typeof sleepAt !== 'number') return;
    const id = setInterval(() => {
      if (Date.now() >= sleepAt) {
        pause();
        setSleepAt(null);
        sleepRef.current = null;
        toast('Minuterie terminée — bonne nuit', { icon: '☾' });
      }
    }, 1000);
    return () => clearInterval(id);
  }, [sleepAt, pause]);

  // ---------- Media Session (écran verrouillé, casque…) ----------
  useEffect(() => {
    if (!('mediaSession' in navigator) || !current) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.artist,
      album: current.album || '',
      artwork: current.cover ? [{ src: current.cover, sizes: '1000x1000', type: 'image/jpeg' }] : [],
    });
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', resume);
    ms.setActionHandler('pause', pause);
    ms.setActionHandler('nexttrack', () => next());
    ms.setActionHandler('previoustrack', prev);
    ms.setActionHandler('seekto', (d) => seek(d.seekTime));
  }, [current, resume, pause, next, prev, seek]);
  useEffect(() => {
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  useEffect(() => {
    document.title = current ? `${isPlaying ? '▶ ' : ''}${current.title} · ${current.artist}` : 'E-GE Vinyl';
  }, [current, isPlaying]);

  const value = useMemo(
    () => ({
      queue,
      index,
      current,
      isPlaying,
      isLoading,
      cueing,
      registerNeedle,
      error,
      volume,
      muted,
      shuffle,
      repeat,
      sleepAt,
      playTrack,
      playList,
      pause,
      resume,
      toggle,
      seek,
      next,
      prev,
      jumpTo,
      addNext,
      addToQueue,
      removeAt,
      moveItem,
      clearQueue,
      toggleShuffle,
      cycleRepeat,
      setVolume,
      setMuted,
      setSleep,
    }),
    [queue, index, current, isPlaying, isLoading, cueing, registerNeedle, error, volume, muted, shuffle, repeat, sleepAt, playTrack, playList, pause, resume, toggle, seek, next, prev, jumpTo, addNext, addToQueue, removeAt, moveItem, clearQueue, toggleShuffle, cycleRepeat, setVolume, setSleep]
  );
  const timeValue = useMemo(() => ({ time, duration }), [time, duration]);

  return (
    <PlayerCtx.Provider value={value}>
      <TimeCtx.Provider value={timeValue}>{children}</TimeCtx.Provider>
    </PlayerCtx.Provider>
  );
}

function shuffleArr(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const usePlayer = () => useContext(PlayerCtx);
export const usePlayerTime = () => useContext(TimeCtx);
