import React, { useEffect, useMemo, useState } from 'react'
import type { Config, Dataset, ScoredModel } from './lib/types'
import {
  ANALYSIS_REFERENCE_DATE, QUADRANT_META, QUADRANT_ORDER, buildEstimators, computeAll, fmtNum, formatAxisValue,
  xAxisMeta,
} from './lib/metrics'
import Matrix from './components/Matrix'
import Sidebar from './components/Sidebar'
import TableView from './components/Table'
import Drawer from './components/Drawer'
import { Icon } from './components/ui'

type View = 'matrix' | 'table'

const PERF_LABELS: Record<Config['perfMetric'], string> = {
  intelligence: 'Indice d’intelligence',
  agentic: 'Indice agentique',
  coding: 'Indice de code',
}

/* mot court pour le sous-titre au-dessus de la matrice, ex. « Indice d'intelligence vs Coût » */
const X_SHORT_LABEL: Record<Config['xAxis'], string> = {
  adoption: 'Adoption',
  price: 'Coût',
}

function defaultConfig(): Config {
  return {
    // le dataset livré est désormais curaté (aidm/apply_curation.py) : la fenêtre par défaut
    // doit couvrir tout ce qui a été retenu, pas juste les sorties les plus récentes.
    releaseFrom: '2025-01-01',
    releaseTo: ANALYSIS_REFERENCE_DATE,
    effort: 'best',
    perfMetric: 'intelligence',
    missing: 'renormalize',
    perfScale: 'minmax',
    xAxis: 'adoption',
    adoptionWeights: { orVolume: 50 },
    adoptionScale: 'log',
    priceMetric: 'blended',
    priceScale: 'log',
    customPrice: { pctIn: 40, pctOut: 40, pctCache: 20, cacheHitRate: 0.5 },
    creators: [],
    geoFilter: 'all',
    minAdoption: 0,
    search: '',
    bubbleSize: 'none',
    colorBy: 'creator',
    showLabels: true,
    labelDensity: 100,
  }
}

export default function App() {
  const [ds, setDs] = useState<Dataset | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [cfg, setCfg] = useState<Config | null>(null)
  const [view, setView] = useState<View>('matrix')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [openId, setOpenId] = useState<string | null>(null)
  const [showSide, setShowSide] = useState(true)

  useEffect(() => {
    const base = import.meta.env.BASE_URL || '/'
    fetch(`${base}data/aidm_dataset.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((d: Dataset) => {
        setDs(d)
        setCfg(defaultConfig())
      })
      .catch((e) => setErr(String(e)))
  }, [])

  const estimators = useMemo(() => (ds ? buildEstimators(ds.models) : null), [ds])

  const computed = useMemo(
    () => (ds && cfg && estimators ? computeAll(ds, cfg, estimators, hidden) : null),
    [ds, cfg, estimators, hidden],
  )

  const hideModel = (id: string) => setHidden((h) => new Set(h).add(id))

  const creators = useMemo(() => {
    if (!ds) return []
    const c = new Map<string, number>()
    for (const m of ds.models) {
      if (!m.release_date || !cfg) continue
      if (m.release_date < cfg.releaseFrom || m.release_date > cfg.releaseTo) continue
      c.set(m.creator ?? 'Inconnu', (c.get(m.creator ?? 'Inconnu') ?? 0) + 1)
    }
    return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((e) => e[0])
  }, [ds, cfg?.releaseFrom, cfg?.releaseTo])

  if (err) {
    return <div className="empty">Impossible de charger le jeu de données ({err}).</div>
  }
  if (!ds || !cfg || !computed) {
    return <div className="empty">Chargement du jeu de données...</div>
  }

  const set = <K extends keyof Config>(k: K, v: Config[K]) => setCfg((c) => (c ? { ...c, [k]: v } : c))
  const perfLabel = PERF_LABELS[cfg.perfMetric]

  const toggleSelect = (id: string, additive: boolean) =>
    setSelected((s) => {
      if (additive) {
        const n = new Set(s)
        if (n.has(id)) n.delete(id)
        else n.add(id)
        return n
      }
      // clic simple : isoler ce modèle, ou tout désélectionner s'il l'était déjà seul
      if (s.size === 1 && s.has(id)) return new Set()
      return new Set([id])
    })

  const openModel = computed.models.find((m) => m.raw.id === openId) ?? null

  const quadCounts = (() => {
    const c: Record<string, number> = {}
    for (const m of computed.plotted) if (m.quadrant) c[m.quadrant] = (c[m.quadrant] ?? 0) + 1
    return c
  })()

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL || '/'}logo.png`} alt="Wavestone, AI Builders" className="brand-logo" />
          <div className="brand-text">
            <div className="brand-title">AIDM — Modèles d’IA chinois</div>
            <div className="brand-tagline">Comparez performance, adoption et prix pour trouver le modèle le plus adapté à votre usage.</div>
          </div>
        </div>

        <div className="seg">
          {([
            { v: 'matrix', l: 'Matrice', i: 'matrix' },
            { v: 'table', l: 'Tableau', i: 'table' },
          ] as { v: View; l: string; i: string }[]).map((t) => (
            <button key={t.v} data-on={view === t.v} onClick={() => setView(t.v)}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Icon name={t.i} size={13} />{t.l}
              </span>
            </button>
          ))}
        </div>

        <div className="seg" title="Choisir ce qui est représenté en abscisse">
          {([
            { v: 'adoption', l: 'AIDM performance / adoption' },
            { v: 'price', l: 'AIDM performance / prix' },
          ] as { v: Config['xAxis']; l: string }[]).map((t) => (
            <button key={t.v} data-on={cfg.xAxis === t.v} onClick={() => set('xAxis', t.v)}>{t.l}</button>
          ))}
        </div>

        <span className="spacer" />

        {selected.size > 0 && (
          <button className="pill" onClick={() => setSelected(new Set())} style={{ cursor: 'pointer' }}>
            <b>{selected.size}</b> épinglé{selected.size > 1 ? 's' : ''}, cliquez pour effacer
          </button>
        )}
        {hidden.size > 0 && (
          <button className="pill" onClick={() => setHidden(new Set())} style={{ cursor: 'pointer' }}>
            <b>{hidden.size}</b> masqué{hidden.size > 1 ? 's' : ''}, cliquez pour réafficher
          </button>
        )}
        <button className="icon-btn" onClick={() => setShowSide((s) => !s)}
          title={showSide ? 'Masquer les réglages' : 'Afficher les réglages'}>
          <Icon name="filter" size={14} />
        </button>
      </header>

      <div className={`body${showSide ? '' : ' no-side'}`}>
        {showSide && (
          <Sidebar ds={ds} cfg={cfg} set={set} creators={creators} counts={computed.counts}
            reset={() => { setCfg(defaultConfig()); setSelected(new Set()); setHidden(new Set()) }} />
        )}

        <div className="main">
          {view === 'matrix' && (
            <div className="scroll" style={{ display: 'flex', gap: 14, paddingRight: 2 }}>
              <Matrix models={computed.plotted} tPerf={computed.tPerf} tAdopt={computed.tAdopt} cfg={cfg}
                selected={selected} onSelect={toggleSelect} onOpen={setOpenId} onHide={hideModel} perfLabel={perfLabel}
                title="AI Decision Matrix des modèles chinois" subtitle={`${perfLabel} vs ${X_SHORT_LABEL[cfg.xAxis]}`} />

              <div className="tiles quad-tiles">
                {QUADRANT_ORDER.map((q) => {
                  const n = quadCounts[q] ?? 0
                  const pct = computed.plotted.length ? (n / computed.plotted.length) * 100 : 0
                  return (
                    <div className="tile" key={q}>
                      <div className="k" style={{ color: QUADRANT_META[q].color }}>{q}</div>
                      <div className="v">{n}</div>
                      <div className="s">{fmtNum(pct, 0)} % de la sélection, {QUADRANT_META[q].corner}</div>
                      <div className="bar"><i style={{ width: `${pct}%`, background: QUADRANT_META[q].color }} /></div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {view === 'table' && (
            <>
              <SummaryTiles computed={computed} cfg={cfg} />
              <TableView models={computed.models} cfg={cfg} perfLabel={perfLabel} selected={selected}
                onSelect={toggleSelect} onOpen={setOpenId} />
            </>
          )}
        </div>
      </div>

      {openModel && (
        <Drawer m={openModel} cfg={cfg} ds={ds} perfLabel={perfLabel} onClose={() => setOpenId(null)} />
      )}
    </div>
  )
}

function SummaryTiles({ computed, cfg }: { computed: NonNullable<ReturnType<typeof computeAll>>; cfg: Config }) {
  const ms = computed.plotted
  const meta = xAxisMeta(cfg)
  // en vue prix, une valeur d'adoption basse est la meilleure (le moins cher) ; dans les
  // autres vues, c'est l'inverse : ne pas trier systématiquement par ordre décroissant.
  const isPriceAxis = cfg.xAxis === 'price'
  const best = [...ms].sort((a, b) => (b.perfRaw ?? 0) - (a.perfRaw ?? 0))[0]
  const notable = [...ms].filter((m) => m.adoptRaw != null)
    .sort((a, b) => isPriceAxis ? (a.adoptRaw! - b.adoptRaw!) : (b.adoptRaw! - a.adoptRaw!))[0]
  // meilleur rapport qualité/prix : le ratio indice de performance / coût par tâche le plus élevé
  const bestValue = [...ms]
    .filter((m) => m.perfRaw != null && m.variant.cost_per_task != null && m.variant.cost_per_task > 0)
    .sort((a, b) => (b.perfRaw! / b.variant.cost_per_task!) - (a.perfRaw! / a.variant.cost_per_task!))[0]
  const tiles = [
    { k: 'Performance maximale', v: best?.raw.name ?? 'n.d.', s: best ? `${fmtNum(best.perfRaw)} pts` : '' },
    {
      k: isPriceAxis ? 'Meilleur prix' : 'Adoption maximale',
      v: notable?.raw.name ?? 'n.d.',
      s: notable ? formatAxisValue(notable.adoptRaw, meta) : '',
    },
    {
      k: 'Meilleur rapport qualité/prix',
      v: bestValue?.raw.name ?? 'n.d.',
      s: bestValue ? `${fmtNum(bestValue.perfRaw! / bestValue.variant.cost_per_task!, 1)} pts par $ de coût/tâche` : '',
    },
  ]
  return (
    <div className="tiles" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))' }}>
      {tiles.map((t) => (
        <div className="tile" key={t.k}>
          <div className="k">{t.k}</div>
          <div className="v" style={{ fontSize: 15.5, fontWeight: 640, marginTop: 5 }}>{t.v}</div>
          <div className="s">{t.s}</div>
        </div>
      ))}
    </div>
  )
}
