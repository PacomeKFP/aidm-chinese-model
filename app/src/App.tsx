import React, { useEffect, useMemo, useState } from 'react'
import type { Config, Dataset, Quadrant } from './lib/types'
import {
  QUADRANT_META, QUADRANT_ORDER, buildEstimators, computeAll, legendEntries, presetRange,
} from './lib/metrics'
import Matrix from './components/Matrix'
import Sidebar from './components/Sidebar'
import Drawer from './components/Drawer'
import QuadrantDrawer from './components/QuadrantDrawer'
import { Icon } from './components/ui'

const PERF_LABELS: Record<Config['perfMetric'], string> = {
  aib_enterprise: 'Indice d’entreprise AI Builders Research',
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
  // identique au préréglage MAX (presetRange(0)) : sinon la config par défaut ne correspond à
  // aucun préréglage, et le bouton « Période » (personnalisée) paraît actif à tort au chargement.
  const max = presetRange(0)
  return {
    releaseFrom: max.from,
    releaseTo: max.to,
    effort: 'best',
    perfMetric: 'aib_enterprise',
    missing: 'renormalize',
    perfScale: 'percentile',
    xAxis: 'adoption',
    adoptionWeights: { orVolume: 50 },
    adoptionScale: 'percentile',
    priceMetric: 'blended',
    priceScale: 'percentile',
    customPrice: { pctIn: 40, pctOut: 40, pctCache: 20, cacheHitRate: 0.5 },
    creators: [],
    // l'app reste d'abord une matrice des modèles chinois : "Reste du monde"/"Tous" restent
    // disponibles, mais ne s'affichent pas par défaut au chargement.
    geoFilter: 'china',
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
  const [openId, setOpenId] = useState<string | null>(null)
  const [openQuadrant, setOpenQuadrant] = useState<Quadrant | null>(null)
  const [showSide, setShowSide] = useState(true)
  // aligné sur le centre réel de la matrice (rapporté par Matrix via onCenterChange), pas sur
  // le centre géométrique de toute la barre de navigation : .brand (largeur fixe) et
  // .topbar-right (largeur variable, pastille "épinglés") ne pèsent jamais pareil des deux
  // côtés, donc `left: 50%` seul ne tombe pas sur le même axe que le liseré entre quadrants.
  const [matrixCenterX, setMatrixCenterX] = useState<number | null>(null)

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
    () => (ds && cfg && estimators ? computeAll(ds, cfg, estimators) : null),
    [ds, cfg, estimators],
  )

  // uniquement les éditeurs de la zone géographique choisie : sinon un éditeur occidental reste
  // proposé (et cochable) alors que la zone "Chine" ne peut de toute façon rien en montrer.
  const creators = useMemo(() => {
    if (!ds || !cfg) return []
    const c = new Map<string, number>()
    for (const m of ds.models) {
      if (!m.release_date) continue
      if (m.release_date < cfg.releaseFrom || m.release_date > cfg.releaseTo) continue
      if (cfg.geoFilter === 'china' && m.country_code !== 'CN') continue
      if (cfg.geoFilter === 'world' && m.country_code === 'CN') continue
      c.set(m.creator ?? 'Inconnu', (c.get(m.creator ?? 'Inconnu') ?? 0) + 1)
    }
    return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((e) => e[0])
  }, [ds, cfg?.releaseFrom, cfg?.releaseTo, cfg?.geoFilter])

  // si un éditeur sélectionné sort de la liste ci-dessus (zone changée), on le retire de la
  // sélection : sinon il continue de filtrer en silence (0 modèle affiché) sans qu'aucun chip
  // coché ne le montre plus, puisqu'il n'apparaît même plus dans la liste.
  useEffect(() => {
    setCfg((c) => {
      if (!c) return c
      const kept = c.creators.filter((cr) => creators.includes(cr))
      return kept.length === c.creators.length ? c : { ...c, creators: kept }
    })
  }, [creators])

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
    for (const m of computed.visible) if (m.quadrant) c[m.quadrant] = (c[m.quadrant] ?? 0) + 1
    return c
  })()

  const legend = legendEntries(computed.visible, cfg)

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL || '/'}logo.png`} alt="Wavestone, AI Builders" className="brand-logo" />
        </div>

        <div className="topbar-title" style={{ left: matrixCenterX ?? '50%' }}>
          <div className="topbar-title-main">AI Decision Matrix des modèles d'IA chinois</div>
          <div className="topbar-title-sub">{perfLabel} vs {X_SHORT_LABEL[cfg.xAxis]}</div>
        </div>

        <div className="topbar-right">
          {selected.size > 0 && (
            <button className="pill" onClick={() => setSelected(new Set())} style={{ cursor: 'pointer' }}>
              <b>{selected.size}</b> épinglé{selected.size > 1 ? 's' : ''}, cliquez pour effacer
            </button>
          )}
          <button className="icon-btn" onClick={() => setShowSide((s) => !s)}
            title={showSide ? 'Masquer les réglages' : 'Afficher les réglages'}>
            <Icon name="filter" size={14} />
          </button>
        </div>
      </header>

      <div className={`body${showSide ? '' : ' no-side'}`}>
        {showSide && (
          <Sidebar cfg={cfg} set={set} creators={creators} counts={computed.counts}
            reset={() => { setCfg(defaultConfig()); setSelected(new Set()) }} />
        )}

        <div className="main">
          <div className="scroll" style={{ display: 'flex', gap: 14, paddingRight: 2 }}>
            <Matrix models={computed.visible} allModels={computed.plotted} tPerf={computed.tPerf} tAdopt={computed.tAdopt} cfg={cfg}
              legend={legend} selected={selected} onSelect={toggleSelect} onOpen={setOpenId} perfLabel={perfLabel}
              onXAxisChange={(v) => set('xAxis', v)} onCenterChange={setMatrixCenterX} />

            <div className="tiles quad-tiles">
              {QUADRANT_ORDER.map((q) => {
                const n = quadCounts[q] ?? 0
                return (
                  <button key={q} className="tile tile-btn" onClick={() => setOpenQuadrant(q)}
                    title={`Voir l’analyse du cadran ${q}`}>
                    <div className="k" style={{ color: QUADRANT_META[q].color }}>{q}</div>
                    <div className="v">{n}</div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {openModel && (
        <Drawer m={openModel} cfg={cfg} ds={ds} perfLabel={perfLabel} onClose={() => setOpenId(null)} />
      )}

      {openQuadrant && (
        <QuadrantDrawer quadrant={openQuadrant} xAxis={cfg.xAxis} models={computed.visible.filter((m) => m.quadrant === openQuadrant)}
          onClose={() => setOpenQuadrant(null)} />
      )}
    </div>
  )
}
