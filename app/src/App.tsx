import React, { useEffect, useMemo, useState } from 'react'
import type { Config, Dataset } from './lib/types'
import { ANALYSIS_REFERENCE_DATE, QUADRANT_META, QUADRANT_ORDER, buildEstimators, computeAll, fmtNum } from './lib/metrics'
import Matrix from './components/Matrix'
import Sidebar from './components/Sidebar'
import Drawer from './components/Drawer'
import { Icon } from './components/ui'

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
        </div>

        <div className="seg xaxis-seg" title="Choisir ce qui est représenté en abscisse">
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
          <Sidebar cfg={cfg} set={set} creators={creators} counts={computed.counts}
            reset={() => { setCfg(defaultConfig()); setSelected(new Set()); setHidden(new Set()) }} />
        )}

        <div className="main">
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
        </div>
      </div>

      {openModel && (
        <Drawer m={openModel} cfg={cfg} ds={ds} perfLabel={perfLabel} onClose={() => setOpenId(null)} />
      )}
    </div>
  )
}
