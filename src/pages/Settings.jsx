import toast from 'react-hot-toast';
import { Check, Disc3, Download, Keyboard, Palette, Play, Settings2, Trash2 } from 'lucide-react';
import { ACCENTS, PLINTH_STYLES, VINYL_STYLES, useSettings } from '../state/settings';
import { useLibrary } from '../state/library';
import { Button, PageHeader, Section, Segmented, Toggle, cx } from '../components/ui/primitives';

function Card({ icon: Icon, title, children }) {
  return (
    <Section>
      <div className="glass overflow-hidden rounded-3xl">
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-5 py-4">
          <Icon className="h-5 w-5 text-accent" />
          <h2 className="font-bold">{title}</h2>
        </div>
        <div className="divide-y divide-[var(--line)]">{children}</div>
      </div>
    </Section>
  );
}

function Row({ title, text, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <div className="text-sm font-semibold">{title}</div>
        {text && <div className="text-xs text-ink-3">{text}</div>}
      </div>
      {children}
    </div>
  );
}

const vinylPreview = (id) =>
  ({
    black: '#0c0c0d',
    smoke: 'rgba(30,30,34,.55)',
    color: 'color-mix(in srgb, var(--accent) 55%, #000)',
    marble: 'conic-gradient(from 40deg, var(--accent), #111 18%, color-mix(in srgb, var(--accent) 40%, #000) 34%, #0c0c0d 52%, var(--accent) 70%, #151515 86%, var(--accent))',
  })[id];

export default function Settings() {
  const s = useSettings();
  const lib = useLibrary();

  const exportLibrary = () => {
    const data = { exportedAt: new Date().toISOString(), likes: lib.likes, playlists: lib.playlists, artists: lib.artists };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = 'e-ge-vinyl-bibliotheque.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader icon={Settings2} title="Réglages" subtitle="Apparence, platine, lecture et données" />

      <Card icon={Palette} title="Apparence">
        <Row title="Thème" text="Le mode nuit garde l’écran sombre et doux">
          <Segmented
            value={s.theme}
            onChange={(v) => s.set({ theme: v })}
            options={[
              { value: 'dark', label: 'Nuit' },
              { value: 'light', label: 'Clair' },
            ]}
          />
        </Row>
        <Row title="Couleur d’accent">
          <div className="flex gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a.value}
                title={a.name}
                aria-label={a.name}
                onClick={() => s.set({ accent: a.value })}
                className="grid h-9 w-9 place-items-center rounded-full transition hover:scale-110"
                style={{ background: a.value }}
              >
                {s.accent === a.value && <Check className="h-4 w-4 text-black/70" strokeWidth={3} />}
              </button>
            ))}
          </div>
        </Row>
        <Row title="Halo de la pochette" text="Le fond prend la couleur du disque en cours">
          <Toggle checked={s.ambient} onChange={(v) => s.set({ ambient: v })} label="Halo de la pochette" />
          <Toggle checked={s.fx} onChange={(v) => s.set({ fx: v })} label="Effets interactifs (curseur, relief, halo souris)" />
        </Row>
        <Row title="Menu latéral déplié" text="Sur ordinateur">
          <Toggle checked={s.sidebarOpen} onChange={(v) => s.set({ sidebarOpen: v })} label="Menu latéral déplié" />
        </Row>
      </Card>

      <Card icon={Disc3} title="Platine">
        <div className="px-5 py-4">
          <div className="mb-3 text-sm font-semibold">Style du vinyle</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {VINYL_STYLES.map((v) => (
              <button
                key={v.id}
                onClick={() => s.set({ vinylStyle: v.id })}
                className={cx('rounded-2xl p-3 text-center transition', s.vinylStyle === v.id ? 'bg-accent/15 ring-2 ring-accent' : 'glass-soft hover:bg-[var(--chip-hover)]')}
              >
                <div className="relative mx-auto aspect-square w-20 rounded-full shadow-lg" style={{ background: vinylPreview(v.id) }}>
                  <div className="absolute inset-0 rounded-full" style={{ background: 'repeating-radial-gradient(circle, rgb(255 255 255 / .05) 0 1px, transparent 1px 3px)' }} />
                  <div className="absolute inset-[34%] rounded-full bg-accent" />
                </div>
                <div className="mt-2 text-xs font-medium">{v.name}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="mb-3 text-sm font-semibold">Socle</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PLINTH_STYLES.map((v) => (
              <button
                key={v.id}
                onClick={() => s.set({ plinth: v.id })}
                className={cx('rounded-2xl p-3 text-center transition', (s.plinth || 'glass') === v.id ? 'bg-accent/15 ring-2 ring-accent' : 'glass-soft hover:bg-[var(--chip-hover)]')}
              >
                <div className="mx-auto h-14 w-20 rounded-xl border border-white/10 shadow-lg" style={{ background: v.preview }} />
                <div className="mt-2 text-xs font-medium">{v.name}</div>
              </button>
            ))}
          </div>
        </div>
        <Row title="Vitesse du plateau" text="Purement visuel : le son n’est pas accéléré">
          <Segmented
            value={s.rpm}
            onChange={(v) => s.set({ rpm: v })}
            options={[
              { value: 33, label: '33 ⅓' },
              { value: 45, label: '45' },
            ]}
          />
        </Row>
        <Row title="Bruit de pose du diamant" text="Petit crépitement quand le bras se pose">
          <Toggle checked={s.needleSound} onChange={(v) => s.set({ needleSound: v })} label="Bruit de pose du diamant" />
        </Row>
      </Card>

      <Card icon={Play} title="Lecture">
        <Row title="Lecture automatique" text="À la fin de la file, enchaîne sur des titres proches">
          <Toggle checked={s.autoplay} onChange={(v) => s.set({ autoplay: v })} label="Lecture automatique" />
        </Row>
      </Card>

      <Card icon={Download} title="Données">
        <Row title="Exporter ma bibliothèque" text="Favoris, playlists et artistes au format JSON">
          <Button variant="chip" onClick={exportLibrary}>
            Exporter
          </Button>
        </Row>
        <Row title="Historique d’écoute" text={`${lib.history.length} écoutes`}>
          <Button variant="danger" icon={Trash2} disabled={!lib.history.length} onClick={() => confirm('Effacer l’historique ?') && lib.clearHistory()}>
            Effacer
          </Button>
        </Row>
        <Row title="Réinitialiser les réglages">
          <Button variant="chip" onClick={() => (s.reset(), toast('Réglages réinitialisés'))}>
            Réinitialiser
          </Button>
        </Row>
      </Card>

      <Card icon={Keyboard} title="Raccourcis clavier">
        {[
          ['Espace', 'Lecture / pause'],
          ['Maj + → / ←', 'Titre suivant / précédent'],
          ['/', 'Rechercher'],
          ['N', 'Ouvrir la platine'],
        ].map(([k, v]) => (
          <Row key={k} title={v}>
            <kbd className="glass-soft rounded-lg px-2.5 py-1 font-mono text-xs">{k}</kbd>
          </Row>
        ))}
      </Card>

      <p className="pb-6 text-center text-xs text-ink-3">E-GE Vinyl · métadonnées Deezer · paroles LRCLIB</p>
    </div>
  );
}
