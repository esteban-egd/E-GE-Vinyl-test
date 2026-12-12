// Couleur d'ambiance d'une pochette : la teinte vive la plus présente (et non une moyenne,
// qui tire vers le gris), ravivée pour que le halo de fond soit bien visible.
const memo = new Map();

const rgb2hsv = (r, g, b) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max ? d / max : 0, max / 255];
};

const hsv2rgb = (h, s, v) => {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5), f(3), f(1)].map((x) => Math.round(x * 255));
};

export function dominantColor(src) {
  if (!src) return Promise.resolve(null);
  if (memo.has(src)) return memo.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const N = 40;
        const c = document.createElement('canvas');
        c.width = c.height = N;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, N, N);
        const d = ctx.getImageData(0, 0, N, N).data;

        // 24 tranches de teinte, pondérées par saturation × luminosité
        const BINS = 24;
        const score = new Array(BINS).fill(0);
        const sumS = new Array(BINS).fill(0);
        const sumV = new Array(BINS).fill(0);
        const sumH = new Array(BINS).fill(0);
        let colorful = 0;
        for (let i = 0; i < d.length; i += 4) {
          const [h, s, v] = rgb2hsv(d[i], d[i + 1], d[i + 2]);
          if (s < 0.18 || v < 0.15) continue; // gris, noirs : ignorés
          colorful++;
          const b = Math.floor(h / (360 / BINS)) % BINS;
          const w = s * s * (0.4 + v);
          score[b] += w;
          sumS[b] += s * w;
          sumV[b] += v * w;
          sumH[b] += h * w;
        }

        // pochette quasi monochrome : pas de couleur d'ambiance propre
        if (colorful < N * N * 0.04) return resolve(null);

        // meilleure tranche (lissée avec ses voisines)
        let best = 0;
        let bestScore = -1;
        for (let b = 0; b < BINS; b++) {
          const sc = score[b] + 0.5 * (score[(b + 1) % BINS] + score[(b + BINS - 1) % BINS]);
          if (sc > bestScore) (bestScore = sc), (best = b);
        }
        const w = score[best] || 1;
        const h = sumH[best] / w;
        // couleur ravivée : saturée et assez lumineuse pour se voir sur fond sombre
        const s = Math.min(0.9, Math.max(0.55, sumS[best] / w));
        const v = Math.min(0.95, Math.max(0.78, sumV[best] / w));
        resolve(hsv2rgb(h, s, v));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
  memo.set(src, p);
  return p;
}
