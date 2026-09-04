import React, { useState } from 'react'
import type { Config, EffortPref, PerfMetric, PriceMetric } from '../lib/types'
import {
  ADOPTION_LABELS, ANALYSIS_REFERENCE_DATE, CREATOR_COLORS, PERIOD_PRESETS, PRICE_LABELS, presetRange,
} from '../lib/metrics'
import { Chips, Field, Icon, Picker, Section, Seg, Slider, Switch } from './ui'
import type { PickerOption } from './ui'

interface Props {
  cfg: Config
  set: <K extends keyof Config>(k: K, v: Config[K]) => void
  reset: () => void
  creators: string[]
  counts: {
    inWindow: number; plotted: number; visible: number; noPerf: number; noAdopt: number
    noAgentic: number; notOnOpenRouter: number
  }
}

const SCALES: { v: Config['perfScale']; l: string; hint: string }[] = [
  { v: 'percentile', l: 'Percentile', hint: 'Chaque modèle est placé selon son rang dans la sélection. Répartition parfaitement étalée, magnitudes écrasées.' },
  { v: 'minmax', l: 'Min max', hint: 'Le plus petit vaut 0, le plus grand vaut 100, tout le reste est proportionnel. Les écarts réels restent visibles.' },
  { v: 'log', l: 'Log', hint: 'Échelle logarithmique, indispensable quand les volumes de tokens varient sur plusieurs ordres de grandeur.' },
  { v: 'raw', l: 'Brut', hint: 'La valeur est utilisée telle quelle, bornée entre 0 et 100. Utile pour lire directement un index Artificial Analysis.' },
]

const PERF_OPTIONS: PickerOption<PerfMetric>[] = [
  {
    v: 'aib_enterprise', l: 'Indice d’entreprise AIB',
    hint: 'Indice propriétaire combinant plusieurs benchmarks de référence, avec une pondération recentrée sur les usages et besoins des entreprises. Il vise à fournir une mesure plus représentative de la performance opérationnelle des modèles en contexte professionnel que les indices généralistes.',
  },
  {
    v: 'intelligence', l: 'Indice d’intelligence',
    hint: 'Indice de référence Artificial Analysis. Il agrège déjà le raisonnement, l’agentique, le code et les connaissances générales : c’est la mesure de performance la plus complète, et le choix par défaut.',
  },
  {
    v: 'agentic', l: 'Indice agentique',
    hint: 'Capacité à exécuter des tâches en autonomie, avec appels d’outils et enchaînements longs. Le plus pertinent pour un usage agentique, mais publié pour environ la moitié des modèles récents seulement.',
  },
  {
    v: 'coding', l: 'Indice de code',
    hint: 'Génération et correction de code. À privilégier pour un usage centré développement logiciel.',
  },
]

const EFFORT_OPTIONS: PickerOption<EffortPref>[] = [
  { v: 'best', l: 'Meilleure variante disponible', hint: 'Retient la variante la mieux notée du modèle. Reflète le potentiel maximal, pas forcément le réglage que vous utiliserez en production.' },
  { v: 'max', l: 'Effort maximal', hint: 'Budget de raisonnement le plus élevé publié : meilleure qualité, latence et coût les plus hauts.' },
  { v: 'xhigh', l: 'Effort très élevé', hint: 'Un cran sous le maximum. Bon compromis sur les tâches difficiles.' },
  { v: 'high', l: 'Effort élevé', hint: 'Réglage courant en production pour des tâches complexes.' },
  { v: 'medium', l: 'Effort moyen', hint: 'Équilibre entre qualité, latence et coût.' },
  { v: 'low', l: 'Effort faible', hint: 'Raisonnement réduit : rapide et économique, qualité en baisse sur les tâches difficiles.' },
  { v: 'none', l: 'Sans raisonnement', hint: 'Réponse directe, sans chaîne de raisonnement. Le plus rapide et le moins cher.' },
]

const PRICE_OPTIONS: PickerOption<PriceMetric>[] = [
  { v: 'blended', l: 'Prix composite (3:1)', hint: PRICE_LABELS.blended.hint },
  { v: 'task', l: 'Coût par tâche', hint: PRICE_LABELS.task.hint },
]

const BUBBLE_OPTIONS: PickerOption<Config['bubbleSize']>[] = [
  { v: 'none', l: 'Taille uniforme', hint: 'Tous les points ont le même diamètre. La lecture des positions est la plus nette.' },
  { v: 'tokens', l: 'Volume de tokens', hint: 'Le diamètre suit le volume total de tokens traités par ce modèle depuis le début des données OpenRouter, en échelle logarithmique.' },
  { v: 'price', l: 'Prix', hint: 'Le diamètre suit le prix composite 3 pour 1. Les grosses bulles sont les modèles chers.' },
]

export default function Sidebar({ cfg, set, reset, creators, counts }: Props) {
  const [periodModal, setPeriodModal] = useState(false)
  // le préréglage actif se déduit des dates courantes plutôt que d'un état séparé à
  // synchroniser : « Période » est toujours exactement celui qui ne correspond à aucun des
  // trois autres, jamais désynchronisé après un « Réinitialiser » ou un rechargement.
  const activePreset = PERIOD_PRESETS.find((p) => {
    const r = presetRange(p.n)
    return r.from === cfg.releaseFrom && r.to === cfg.releaseTo
  })
  return (
    <div className="side">
      {/* ------------------------------------------------------ période d'analyse */}
      <Section title="Période d’analyse" icon="filter">
        <div className="chips">
          {PERIOD_PRESETS.map((p) => (
            <button key={p.l} className="chip" data-on={activePreset?.l === p.l} title={p.n === 0
              ? 'Tout l’historique disponible dans l’export Artificial Analysis.'
              : `Modèles sortis dans les ${p.n} derniers mois, comptés depuis le ${ANALYSIS_REFERENCE_DATE}.`}
              onClick={() => {
                const r = presetRange(p.n)
                set('releaseFrom', r.from)
                set('releaseTo', r.to)
              }}>{p.l}</button>
          ))}
          <button className="chip" data-on={!activePreset} title="Choisir une période précise, date à date."
            onClick={() => setPeriodModal(true)}>Période</button>
        </div>
        <div className="hint" style={{ marginTop: 9 }}>
          <b style={{ color: 'var(--ink)' }}>{counts.visible}</b> modèle{counts.visible > 1 ? 's' : ''} dans la matrice
          sur cette période.
        </div>
      </Section>

      {periodModal && (
        <>
          <div className="drawer-backdrop" onClick={() => setPeriodModal(false)} />
          <div className="period-modal" role="dialog" aria-label="Période personnalisée">
            <div className="period-modal-head">
              <h3>Période personnalisée</h3>
              <button className="icon-btn" onClick={() => setPeriodModal(false)} aria-label="Fermer">
                <Icon name="close" size={13} />
              </button>
            </div>
            <div className="row">
              <Field label="Depuis">
                <input className="input" type="date" value={cfg.releaseFrom}
                  onChange={(e) => set('releaseFrom', e.target.value)} />
              </Field>
              <Field label="Jusqu’au">
                <input className="input" type="date" value={cfg.releaseTo}
                  onChange={(e) => set('releaseTo', e.target.value)} />
              </Field>
            </div>
            <div className="hint" style={{ marginTop: 2 }}>
              <b style={{ color: 'var(--ink)' }}>{counts.visible}</b> modèle{counts.visible > 1 ? 's' : ''} dans la
              matrice sur cette période.
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => setPeriodModal(false)}>Appliquer</button>
          </div>
        </>
      )}

      {/* ------------------------------------------------------ adoption / prix */}
      {cfg.xAxis === 'adoption' ? (
        <Section title="Abscisse : niveau d’adoption" icon="layers">
          <Field label="Pondération des sources" hint={ADOPTION_LABELS.composite.hint}
            // help="Mélange le volume OpenRouter (usage entreprise) et les téléchargements Hugging Face / ModelScope / Ollama (usage développement), sur toute la période disponible. Les deux parts se complètent toujours à 100 %."
            >
            <Slider label="Ratio OpenRouter / HuggingFace" value={cfg.adoptionWeights.orVolume} min={0} max={100}
              onChange={(v) => set('adoptionWeights', { orVolume: v })}
              format={(v) => `${v}% OpenRouter / ${100 - v}% HuggingFace`} />
          </Field>

          <Field label="Mise à l’échelle de l’axe"
            // help="Le mélange OpenRouter + téléchargements est recalculé sur la sélection courante, puis remis à l’échelle ici avant d’être positionné sur le graphe."
            >
            <Seg value={cfg.adoptionScale} options={SCALES} onChange={(v) => set('adoptionScale', v)} />
          </Field>
        </Section>
      ) : (
        <Section title="Abscisse : niveau de prix" icon="layers">
          <Field label="Métrique de prix" hint={PRICE_LABELS[cfg.priceMetric].hint}>
            <Picker value={cfg.priceMetric} options={PRICE_OPTIONS} onChange={(v) => set('priceMetric', v)} />
          </Field>

          {cfg.priceMetric !== 'task' && (
            <Field label="Mise à l’échelle de l’axe"
              help="L’échelle logarithmique est recommandée : les prix vont de quelques centimes à plusieurs dizaines de dollars par million de tokens.">
              <Seg value={cfg.priceScale} options={SCALES} onChange={(v) => set('priceScale', v)} />
            </Field>
          )}
        </Section>
      )}

      {/* ------------------------------------------------------ performance */}
      <Section title="Ordonnée : Performance" icon="trend">
        <Field label="Index de performance"
          help="Les indices Artificial Analysis sont des agrégats de plusieurs benchmarks.">
          <Picker value={cfg.perfMetric} options={PERF_OPTIONS} onChange={(v) => set('perfMetric', v)} />
        </Field>

        <Field label="Niveau d’effort de raisonnement"
          help="Artificial Analysis mesure plusieurs variantes (configuration de raisonnement) par modèle. Ce sélecteur permet de choisir la variante à considérer ; si le niveau exact n’existe pas, la variante la plus proche est utilisée.">
          <Picker value={cfg.effort} options={EFFORT_OPTIONS} onChange={(v) => set('effort', v)} />
        </Field>

        <Field label="Mise à l’échelle de l’axe">
          <Seg value={cfg.perfScale} options={SCALES} onChange={(v) => set('perfScale', v)} />
        </Field>
      </Section>

      {/* ------------------------------------------------------ filtres */}
      <Section title="Filtres" icon="filter"
        badge={cfg.creators.length ? String(cfg.creators.length) : undefined}>
        <Field label="Recherche" help="Filtre sur le nom du modèle, le nom de l’éditeur.">
          <input className="input" placeholder="Nom, éditeur" value={cfg.search}
            onChange={(e) => set('search', e.target.value)} />
        </Field>

        <Field label="Zone géographique">
          <Seg<Config['geoFilter']> value={cfg.geoFilter}
            options={[
              { v: 'china', l: 'Chine' },
              { v: 'world', l: 'Reste du monde' },
              { v: 'all', l: 'Tous' },
            ]}
            onChange={(v) => set('geoFilter', v)} />
        </Field>

        <Field label="Éditeurs">
          <Chips options={creators} selected={cfg.creators} colors={CREATOR_COLORS}
            onToggle={(v) => set('creators', cfg.creators.includes(v)
              ? cfg.creators.filter((c) => c !== v) : [...cfg.creators, v])} />
        </Field>

      </Section>

      {/* ------------------------------------------------------ affichage */}
      <Section title="Affichage" icon="info">
        <Field label="Taille des bulles" help="Ajoute une troisième dimension au nuage">
          <Picker value={cfg.bubbleSize} options={BUBBLE_OPTIONS} onChange={(v) => set('bubbleSize', v)} />
        </Field>
        <Field label="Couleur des points"
          help="Par éditeur, chaque point prend la couleur dominante de la charte de son éditeur. Par pays colore selon le pays d’origine, utile pour comparer la Chine au reste du monde. Uniforme donne la même couleur à tous les modèles. Par quadrant, elle reprend la couleur du quadrant.">
          <Seg<Config['colorBy']> value={cfg.colorBy}
            options={[
              { v: 'creator', l: 'Éditeur' },
              { v: 'country', l: 'Pays' },
              { v: 'uniform', l: 'Uniforme' },
              { v: 'quadrant', l: 'Quadrant' },
            ]}
            onChange={(v) => set('colorBy', v)} />
        </Field>
        <Switch label="Étiquettes des modèles" on={cfg.showLabels} onChange={(v) => set('showLabels', v)}
          help="Les étiquettes sont placées automatiquement en évitant les chevauchements. Les modèles épinglés sont toujours étiquetés." />
        {cfg.showLabels && (
          <Slider label="Densité des étiquettes" value={cfg.labelDensity} min={0} max={100} step={5}
            onChange={(v) => set('labelDensity', v)} format={(v) => v + '%'}
            help="Part des modèles à étiqueter. Baissez la densité sur les sélections denses pour garder une matrice lisible." />
        )}
      </Section>

      <button className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 4 }} onClick={reset}>
        <Icon name="reset" size={13} /> Réinitialiser tous les réglages
      </button>
    </div>
  )
}
