import type {
  AdoptionWeights, Config, Dataset, EffortPref, PriceMetric, Quadrant, RawModel, ScaleMode, ScoredModel, Variant,
} from './types'

/* ------------------------------------------------------------ petits outils */

/** Date de référence pour « aujourd'hui », utilisée par les périodes rapides (3 mois, 1 an...)
 * de la sélection par date de sortie. Volontairement distincte de `or_data_last_week` : ce
 * champ filtre la date de SORTIE des modèles, une notion sans rapport avec la date d'arrêt de
 * la capture de données OpenRouter — les confondre exclut à tort des modèles récents. À
 * avancer manuellement de temps en temps tant que le dataset n'expose pas sa propre date de
 * génération exploitable ici. */
export const ANALYSIS_REFERENCE_DATE = '2026-08-31'

/** Préréglages de période d'analyse (3 mois, 1 an, tout l'historique), partagés entre la
 * config par défaut et les boutons de la sidebar — une seule source de vérité, pour que
 * « MAX » corresponde toujours exactement à ce que la config par défaut affiche déjà, sans
 * quoi le bouton « Période » (personnalisée) paraîtrait actif à tort au premier chargement. */
export const PERIOD_PRESETS: { l: string; n: number }[] = [{ l: '3M', n: 3 }, { l: '1A', n: 12 }, { l: 'MAX', n: 0 }]

export function presetRange(n: number): { from: string; to: string } {
  const to = ANALYSIS_REFERENCE_DATE
  if (n === 0) return { from: '2025-01-01', to }
  const d = new Date(to + 'T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth() - n)
  return { from: d.toISOString().slice(0, 10), to }
}

export const EFFORT_ORDER: EffortPref[] = ['max', 'xhigh', 'high', 'medium', 'low', 'none']
const EFFORT_RANK: Record<string, number> = {
  max: 6, xhigh: 5, high: 4, reasoning: 4, medium: 3, low: 2, minimal: 1, none: 0, default: 3,
}

export const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v))

export function median(xs: number[]): number {
  if (!xs.length) return 0
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

export function fmtTokens(n: number | null | undefined): string {
  if (n === null || n === undefined || !isFinite(n)) return 'n.d.'
  const abs = Math.abs(n)
  if (abs >= 1e12) return (n / 1e12).toFixed(abs >= 1e13 ? 0 : 1) + ' T'
  if (abs >= 1e9) return (n / 1e9).toFixed(abs >= 1e10 ? 0 : 1) + ' B'
  if (abs >= 1e6) return (n / 1e6).toFixed(1) + ' M'
  if (abs >= 1e3) return (n / 1e3).toFixed(1) + ' k'
  return n.toFixed(0)
}

export function fmtPct(n: number | null | undefined, d = 2): string {
  if (n === null || n === undefined || !isFinite(n)) return 'n.d.'
  return n.toFixed(d) + ' %'
}

export function fmtNum(n: number | null | undefined, d = 1): string {
  if (n === null || n === undefined || !isFinite(n)) return 'n.d.'
  return n.toFixed(d)
}

/* --------------------------------------------------- sélection de la variante */

export function pickVariant(m: RawModel, pref: EffortPref): { variant: Variant; exact: boolean } {
  const vs = m.variants
  if (!vs.length) throw new Error('modèle sans variante')
  if (pref === 'best') {
    return { variant: vs[0], exact: true }
  }
  const exact = vs.find((v) => v.effort === pref)
  if (exact) return { variant: exact, exact: true }
  // variante la plus proche en niveau d'effort
  const target = EFFORT_RANK[pref] ?? 3
  const sorted = [...vs].sort(
    (a, b) =>
      Math.abs((EFFORT_RANK[a.effort] ?? 3) - target) - Math.abs((EFFORT_RANK[b.effort] ?? 3) - target) ||
      (b.intelligence ?? -1) - (a.intelligence ?? -1),
  )
  return { variant: sorted[0], exact: false }
}

/* ------------------------------------- régression pour estimer l'index manquant */

export interface Estimators {
  agenticFromIntelligence: { a: number; b: number; r2: number; n: number } | null
  codingFromIntelligence: { a: number; b: number; r2: number; n: number } | null
  intelligenceFromCoding: { a: number; b: number; r2: number; n: number } | null
}

function linreg(pairs: [number, number][]) {
  const n = pairs.length
  if (n < 8) return null
  const mx = mean(pairs.map((p) => p[0]))
  const my = mean(pairs.map((p) => p[1]))
  let sxy = 0, sxx = 0, syy = 0
  for (const [x, y] of pairs) {
    sxy += (x - mx) * (y - my)
    sxx += (x - mx) ** 2
    syy += (y - my) ** 2
  }
  if (sxx === 0) return null
  const a = sxy / sxx
  const b = my - a * mx
  const r2 = syy === 0 ? 0 : (sxy * sxy) / (sxx * syy)
  return { a, b, r2, n }
}

export function buildEstimators(models: RawModel[]): Estimators {
  const ag: [number, number][] = []
  const co: [number, number][] = []
  const ic: [number, number][] = []
  for (const m of models) {
    for (const v of m.variants) {
      if (v.intelligence != null && v.agentic != null) ag.push([v.intelligence, v.agentic])
      if (v.intelligence != null && v.coding != null) co.push([v.intelligence, v.coding])
      if (v.coding != null && v.intelligence != null) ic.push([v.coding, v.intelligence])
    }
  }
  return {
    agenticFromIntelligence: linreg(ag),
    codingFromIntelligence: linreg(co),
    intelligenceFromCoding: linreg(ic),
  }
}

/* ------------------------------------------------------------ score performance */

export interface PerfResult {
  value: number | null
  parts: { key: 'intelligence' | 'agentic' | 'coding'; value: number | null; estimated: boolean }[]
  estimated: boolean
  excluded: boolean
}

export function performance(v: Variant, cfg: Config, est: Estimators): PerfResult {
  const key = cfg.perfMetric
  let value = v[key] as number | null
  let estimated = false

  if (value == null && cfg.missing === 'estimate') {
    if (key === 'agentic' && v.intelligence != null && est.agenticFromIntelligence) {
      const { a, b } = est.agenticFromIntelligence
      value = clamp(a * v.intelligence + b, 0, 100)
      estimated = true
    } else if (key === 'coding' && v.intelligence != null && est.codingFromIntelligence) {
      const { a, b } = est.codingFromIntelligence
      value = clamp(a * v.intelligence + b, 0, 100)
      estimated = true
    } else if (key === 'intelligence' && v.coding != null && est.intelligenceFromCoding) {
      const { a, b } = est.intelligenceFromCoding
      value = clamp(a * v.coding + b, 0, 100)
      estimated = true
    }
  }
  const parts = [{ key, value, estimated }]
  if (value == null) {
    if (cfg.missing === 'zero') return { value: 0, parts: [{ key, value: 0, estimated: false }], estimated: false, excluded: false }
    return { value: null, parts, estimated: false, excluded: true }
  }
  return { value, parts, estimated, excluded: false }
}

/* -------------------------------------------------------------- score adoption */

/** Adoption composite, seule métrique d'adoption : mélange le volume OpenRouter total
 * (détail mensuel, la source la plus complète) et les téléchargements HF/ModelScope/Ollama,
 * sur toute la période disponible. */
export const ADOPTION_LABELS = {
  composite: {
    label: 'Adoption',
    unit: 'pts',
    source: 'OpenRouter + HuggingFace',
    hint: "OpenRouter: usage entreprise \n HuggingFace: usage développement. \n\nLe ratio Openrouter HuggingFace permet de choisir la source qui correspond à son cas d'utilisation : déploiement entreprise ou développement.",
  },
} as const

/* ------------------------------------------------------------------ score prix */

export const PRICE_LABELS: Record<PriceMetric, { label: string; unit: string; hint: string; source: string }> = {
  blended: {
    label: 'Prix composite (3:1)',
    unit: '$/M tok',
    source: 'Artificial Analysis',
    hint: 'Prix par million de tokens, mélange dans lequel, 3/4 sont des tokens d\'entrée et 1/4 des tokens de sortie',
  },
  task: {
    label: 'Coût par tâche',
    unit: '$/tâche',
    source: 'Artificial Analysis',
    hint: "Coût mesuré sur l'ensemble des tâches utilisées pour l'évaluation des modèles sur Artificial Analysis: entrée, sortie et appels d’outils inclus.",
  },
  // custom: {
  //   label: 'Prix personnalisé',
  //   unit: '$/M tok',
  //   source: 'calculé, pondérations ci-dessous',
  //   hint: 'Recompose un prix par million de tokens à partir de vos propres pondérations entre entrée, sortie et cache, réglées ci-dessous. Si une composante n’est pas publiée pour un modèle, elle sort du calcul et les autres se répartissent son poids.',
  // },
}

/** Prix brut d'une variante selon la métrique choisie, ou null si la donnée nécessaire manque. */
export function priceValue(v: Variant, cfg: Config): number | null {
  if (cfg.priceMetric === 'blended') return v.price_blended
  if (cfg.priceMetric === 'task') return v.cost_per_task
  // custom : mélange input / output / cache, renormalisé sur les composantes disponibles
  const cache = v.price_cache_read != null && v.price_cache_write != null
    ? cfg.customPrice.cacheHitRate * v.price_cache_read + (1 - cfg.customPrice.cacheHitRate) * v.price_cache_write
    : null
  const parts: [number, number | null][] = [
    [cfg.customPrice.pctIn, v.price_in],
    [cfg.customPrice.pctOut, v.price_out],
    [cfg.customPrice.pctCache, cache],
  ]
  const available = parts.filter(([, val]) => val != null) as [number, number][]
  const totalWeight = available.reduce((s, [w]) => s + w, 0)
  if (!available.length || totalWeight <= 0) return null
  return available.reduce((s, [w, val]) => s + (w / totalWeight) * val, 0)
}

/** Méta-données de l'axe horizontal actif (adoption ou prix), point d'entrée unique pour
 * l'UI : évite de disperser le `if (cfg.xAxis === 'price')` dans chaque composant. */
export function xAxisMeta(cfg: Config): { label: string; unit: string; hint: string; source: string } {
  return cfg.xAxis === 'price' ? PRICE_LABELS[cfg.priceMetric] : ADOPTION_LABELS.composite
}

/** Formate une valeur brute d'axe horizontal (adoption ou prix) selon l'unité de la
 * métrique active, un seul point d'entrée pour éviter de dupliquer ce switch un peu
 * partout (tooltip, tableau, fiche détaillée, tuiles de synthèse). */
export function formatAxisValue(v: number | null, meta: { unit: string }): string {
  if (meta.unit === '%') return fmtPct(v, 3)
  if (meta.unit === 'pts') return v == null ? 'n.d.' : fmtNum(v, 2) + ' pts'
  if (meta.unit.startsWith('$')) return v == null ? 'n.d.' : '$' + fmtNum(v, 2) + ' ' + meta.unit.replace('$', '')
  return fmtTokens(v)
}

interface SeriesResult {
  series: { w: string; t: number; share: number }[]
  tokensInPeriod: number
  weeksPresent: number
  firstWeek: string | null
  lastWeek: string | null
  trend: number | null
}

export function computeSeries(m: RawModel, ds: Dataset, from: number, to: number): SeriesResult {
  const weeks = ds.weeks.slice(from, to + 1)
  const byWeek = new Map(m.weekly.map((d) => [d.w, d.t]))
  const series = weeks.map((w) => {
    const t = byWeek.get(w) ?? 0
    const tot = ds.weekly_total[w] || 1
    return { w, t, share: (t / tot) * 100 }
  })
  const present = series.filter((s) => s.t > 0)
  const tokensInPeriod = present.reduce((s, x) => s + x.t, 0)
  let trend: number | null = null
  if (series.length >= 4) {
    const k = Math.min(4, Math.floor(series.length / 2))
    const head = mean(series.slice(0, k).map((s) => s.share))
    const tail = mean(series.slice(-k).map((s) => s.share))
    trend = tail - head
  }
  return {
    series,
    tokensInPeriod,
    weeksPresent: present.length,
    firstWeek: present.length ? present[0].w : null,
    lastWeek: present.length ? present[present.length - 1].w : null,
    trend,
  }
}

/* ---------------------------------------------------- index d'adoption composite */

/** Composantes brutes de l'index composite, avant mise à l'échelle : le volume OpenRouter
 * total (détail mensuel, sur toute la période disponible) et les téléchargements
 * HF/ModelScope/Ollama, individuels au modèle. */
export interface CompositeParts {
  orVolume: number | null
  downloads: number | null
}

export function compositeParts(m: RawModel, ds: Dataset): CompositeParts {
  const modelSignals = ds.adoption_signals?.model_signals[m.id] ?? []
  const sumBy = (metrics: string[]) => {
    const vals = modelSignals.filter((e) => metrics.includes(e.metric)).map((e) => e.value)
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null
  }
  return {
    orVolume: m.month_tokens || null,
    downloads: sumBy(['hf_downloads_all_time', 'modelscope_downloads', 'ollama_pulls']),
  }
}

/**
 * Met chaque composante à l'échelle indépendamment (log : les volumes couvrent plusieurs
 * ordres de grandeur), puis fait la moyenne pondérée des deux. `weights.orVolume` est la
 * part du volume OpenRouter (0 à 100) ; celle des téléchargements vaut toujours le
 * complément à 100, jamais réglée séparément. Un modèle sans donnée sur une composante est
 * simplement noté sur l'autre, sans pénalité.
 */
export function combineComposite(parts: CompositeParts[], weights: AdoptionWeights): (number | null)[] {
  const orScaled = scaleValues(parts.map((p) => p.orVolume), 'log')
  const dlScaled = scaleValues(parts.map((p) => p.downloads), 'log')
  const orWeight = clamp(weights.orVolume, 0, 100)
  const dlWeight = 100 - orWeight
  return parts.map((_, i) => {
    let weightSum = 0
    let valueSum = 0
    if (orWeight > 0 && orScaled[i] != null) { weightSum += orWeight; valueSum += orWeight * (orScaled[i] as number) }
    if (dlWeight > 0 && dlScaled[i] != null) { weightSum += dlWeight; valueSum += dlWeight * (dlScaled[i] as number) }
    return weightSum > 0 ? valueSum / weightSum : null
  })
}

/* --------------------------------------------------------------- mise à l'échelle */

export function scaleValues(values: (number | null)[], mode: ScaleMode): (number | null)[] {
  const nums = values.filter((v): v is number => v != null && isFinite(v))
  if (!nums.length) return values.map(() => null)
  if (mode === 'raw') return values.map((v) => (v == null ? null : clamp(v, 0, 100)))

  if (mode === 'percentile') {
    const sorted = [...nums].sort((a, b) => a - b)
    return values.map((v) => {
      if (v == null) return null
      // rang moyen (gère les ex-aequo)
      let lo = 0
      while (lo < sorted.length && sorted[lo] < v) lo++
      let hi = lo
      while (hi < sorted.length && sorted[hi] === v) hi++
      const rank = (lo + hi - 1) / 2
      return sorted.length === 1 ? 50 : (rank / (sorted.length - 1)) * 100
    })
  }

  if (mode === 'log') {
    // décalage uniquement si des valeurs négatives ou nulles existent (ex : momentum)
    const minV = Math.min(...nums)
    const shift = minV <= 0 ? 1 - minV : 0
    const lg = (v: number) => Math.log10(v + shift + (shift ? 0 : 1e-6))
    const logs = nums.map(lg)
    const lo = Math.min(...logs)
    const hi = Math.max(...logs)
    return values.map((v) => (v == null ? null : hi === lo ? 50 : ((lg(v) - lo) / (hi - lo)) * 100))
  }
  // minmax
  const lo = Math.min(...nums)
  const hi = Math.max(...nums)
  return values.map((v) => (v == null ? null : hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100))
}

/* ------------------------------------------------------------------- quadrants */

/**
 * Disposition retenue, de gauche à droite puis de haut en bas :
 *   NEXT GEN     |  BEST IN CLASS
 *   RISING STAR  |  SAFE BET
 */
export function quadrantOf(perf: number, adopt: number, tPerf: number, tAdopt: number): Quadrant {
  if (adopt >= tAdopt) return perf >= tPerf ? 'BEST IN CLASS' : 'SAFE BET'
  return perf >= tPerf ? 'NEXT GEN' : 'RISING STAR'
}

export const QUADRANT_META: Record<Quadrant, { desc: string; color: string; corner: string }> = {
  'BEST IN CLASS': {
    desc: 'Modèles leaders : performance de pointe et adoption forte. Le choix par défaut pour un déploiement de production.',
    color: '#004E98',
    corner: 'en haut à droite',
  },
  'NEXT GEN': {
    desc: 'Nouvelle génération : performance de premier plan mais adoption encore à construire. Fort potentiel, à qualifier par cas d’usage et à surveiller de près.',
    color: '#049DD9',
    corner: 'en haut à gauche',
  },
  'SAFE BET': {
    desc: 'Adoption installée mais performance en retrait : valeur sûre pour les usages standards, à réévaluer face aux nouvelles générations.',
    color: '#0075B7',
    corner: 'en bas à droite',
  },
  'RISING STAR': {
    desc: 'Modèles émergents ou de niche : performance et adoption encore modestes, trajectoire à suivre avant tout engagement.',
    color: '#FE5F55',
    corner: 'en bas à gauche',
  },
}

/** Ordre de lecture de la matrice, de gauche à droite puis de haut en bas. */
export const QUADRANT_ORDER: Quadrant[] = ['BEST IN CLASS', 'NEXT GEN', 'SAFE BET',  'RISING STAR']

export interface QuadrantAnalysis { meaning: string; takeaway: string }

/** Analyse vue Adoption (abscisse = adoption). Rédaction inspirée de la méthodologie du Magic
 * Quadrant de Gartner (Ability to Execute x Completeness of Vision) : Leaders -> BEST IN CLASS,
 * Visionaries -> NEXT GEN, Challengers -> SAFE BET, Niche Players -> RISING STAR. Écriture
 * volontairement directe, sans jamais nommer le positionnement ni comparer à un autre. */
const QUADRANT_ANALYSIS_ADOPTION: Record<Quadrant, QuadrantAnalysis> = {
  'BEST IN CLASS': {
    meaning: 'Performance de pointe confirmée par un usage massif en production. La théorie (benchmarks) et la pratique (adoption du marché) s’accordent.',
    takeaway: 'Ce sont les références actuelles. Ils offrent à la fois des résultats de haut niveau et une vraie maturité (documentation, retours d’expérience, intégrations) sur le terrain, ce qui en fait le premier choix pour la production.',
  },
  'NEXT GEN': {
    
    meaning: 'Ce sont les modèles parmi les plus intelligents et performants, mais encore peu présents dans les usages.',
    takeaway: 'Ce sont des solutions très prometteuses à tester et à des besoins ciblés pour vérifier leur valeur avant de les déployer à plus grande échelle.',
  },
  'SAFE BET': {
    meaning: 'Ce sont modèles très populaires et fortement adoptés par les utilisateurs et les entreprises, même si leurs capacités restent en retrait face aux meilleurs du marché.',
    takeaway: 'Option stable pour faire tourner des systèmes déjà en place sans chercher à obtenir la toute dernière avancée technique.',
  },
'RISING STAR': {
    meaning: 'Modèles avec des capacités plus modestes et un niveau d’utilisation encore faible sur le marché.',
    takeaway: 'Malgré des performances et une adoption en retrait, ces modèles peuvent être utiles sous des contraintes très précises (taille réduite, besoin métier spécifique).',
  },
}

/** Analyse vue Prix (abscisse = prix, inversée : le moins cher va à droite). Même méthodologie
 * et mêmes contraintes d'écriture que la vue Adoption ci-dessus. */
const QUADRANT_ANALYSIS_PRICE: Record<Quadrant, QuadrantAnalysis> = {
  'BEST IN CLASS': {
    meaning: 'Les performances de ces modeles sont tres élevées tout en affichant un cout abordable',
    takeaway: 'Le meilleur ratio entre coût et performance. C’est le choix à privilégier pour des taches complexes sans faire exploser les dépenses d’inférence.',
  },
  'NEXT GEN': {
    meaning: 'La performance des ces modèle fait partie  des plus élevées à travers le panel étudié, cependant les coûts de ces derniers restent encore peu abordables.',
    takeaway: 'À réserver aux processus critiques où la précision et l’absence d’erreur sont plus importantes que le coût de chaque requête.',
  },
  'SAFE BET': {
    meaning: 'Modèles économiques à l’usage, conçus pour des tâches courantes qui ne demandent pas un haut niveau de raisonnement.',
    takeaway: 'Parfait pour traiter de grands volumes de données (tri de documents, extraction de texte simple) avec un budget très serré.',
  },
  'RISING STAR': {
    meaning: 'Modèles dont le coût d’usage reste élevé au vu des capacités mesurées face aux alternatives.',
    takeaway: 'Peu avantageux sur les critères de prix et de performance. Utile uniquement si le modèle apporte un avantage externe majeur (hébergement dédié, licence spécifique).',
  },
}

/** Une analyse par cadran ET par abscisse active (adoption/prix) : le sens d'un cadran change
 * selon ce qui est représenté en abscisse (ex. "à droite" veut dire adopté en vue Adoption,
 * mais bon marché en vue Prix), donc le texte doit changer avec, pas rester générique. */
export const QUADRANT_ANALYSIS: Record<Config['xAxis'], Record<Quadrant, QuadrantAnalysis>> = {
  adoption: QUADRANT_ANALYSIS_ADOPTION,
  price: QUADRANT_ANALYSIS_PRICE,
}


/* ---------------------------------------------------------- frontière d'optimalité */

/**
 * Front de Pareto de la sélection : les modèles qu'aucun autre ne domine simultanément
 * en performance et en adoption. Le tracé les relie de l'extrémité haute (performance
 * maximale) à l'extrémité droite (adoption maximale).
 */
export function paretoFront(models: ScoredModel[]): ScoredModel[] {
  const pts = models.filter((m) => m.perf != null && m.adopt != null)
  if (pts.length < 2) return pts
  const front: ScoredModel[] = []
  // tri par adoption décroissante, puis performance décroissante
  const sorted = [...pts].sort(
    (a, b) => (b.adopt as number) - (a.adopt as number) || (b.perf as number) - (a.perf as number),
  )
  let bestPerf = -Infinity
  for (const m of sorted) {
    if ((m.perf as number) > bestPerf) {
      front.push(m)
      bestPerf = m.perf as number
    }
  }
  // du haut vers la droite
  return front.reverse()
}

/* --------------------------------------------------------------- pipeline complet */

export interface Computed {
  models: ScoredModel[]
  /** Tous les modèles éligibles de la période — leurs positions (perf, adopt, quadrant) sont
   * figées ici et ne varient plus ensuite, quels que soient les filtres/l'affichage. */
  plotted: ScoredModel[]
  /** Sous-ensemble de `plotted` réellement affiché, une fois les filtres (éditeurs, zone,
   * recherche) appliqués — un simple montrer/cacher, jamais un recalcul de position. */
  visible: ScoredModel[]
  excluded: ScoredModel[]
  tPerf: number
  tAdopt: number
  estimators: Estimators
  counts: {
    inWindow: number
    plotted: number
    visible: number
    noPerf: number
    noAdopt: number
    noAgentic: number
    notOnOpenRouter: number
  }
}

export function computeAll(ds: Dataset, cfg: Config, estimators: Estimators): Computed {
  const isPriceAxis = cfg.xAxis === 'price'

  // seule la période d'analyse (date de sortie) borne le panel sur lequel scores et échelles
  // sont calculés : c'est elle, avec les réglages d'abscisse et d'ordonnée, qui détermine la
  // position d'un modèle. Les filtres d'affichage (éditeurs, zone, recherche) sont appliqués
  // séparément plus bas, sur des positions déjà figées — jamais un recalcul (memory/DECISIONS.md).
  const from = cfg.releaseFrom
  const to = cfg.releaseTo
  const inWindow = ds.models.filter((m) => {
    const rd = m.release_date ?? ''
    return !!rd && rd >= from && rd <= to
  })

  const staged = inWindow.map((m) => {
    const { variant, exact } = pickVariant(m, cfg.effort)
    const p = performance(variant, cfg, estimators)
    // trajectoire hebdomadaire sur toute la période disponible, uniquement pour l'affichage
    // (fiche détaillée) : le score d'adoption lui-même ne s'appuie plus que sur le détail
    // mensuel (orVolume) et les téléchargements, voir compositeParts.
    const s = computeSeries(m, ds, 0, ds.weeks.length - 1)
    const parts = isPriceAxis ? null : compositeParts(m, ds)
    const a = isPriceAxis
      ? { value: priceValue(variant, cfg), source: 'price' as const }
      : { value: null, source: 'composite' as const }
    const hasAdoptionSignal = isPriceAxis ? a.value != null : Object.values(parts!).some((v) => v != null)
    const exclusions: string[] = []
    if (p.excluded || p.value == null) {
      // on ne signale un souci de performance que si le modèle n'a vraiment aucun index, ou si
      // c'est précisément l'index choisi qui lui manque — jamais pour un index non utilisé ici
      const hasAnyIndex = variant.intelligence != null || variant.agentic != null || variant.coding != null
      exclusions.push(hasAnyIndex ? `index ${cfg.perfMetric} non publié pour ce modèle` : 'aucun index de performance publié')
    }
    if (!hasAdoptionSignal) exclusions.push(isPriceAxis ? 'prix indisponible' : 'adoption indisponible')
    if (!m.or.matched) exclusions.push('non trouvé sur OpenRouter')
    return { m, variant, exact, p, s, parts, a, exclusions }
  })

  const perfScaled = scaleValues(staged.map((x) => x.p.value), cfg.perfScale)
  // adoption : chaque composante est déjà mise à l'échelle (log) et pondérée dans
  // combineComposite ; le blend qui en sort passe ensuite par la même mise à l'échelle d'axe
  // que le prix (percentile/minmax/log/brut), au choix, pour la position finale sur le graphe.
  const adoptBlend = isPriceAxis ? null : combineComposite(staged.map((x) => x.parts!), cfg.adoptionWeights)
  const adoptScaled = isPriceAxis
    // le prix s'échelonne normalement (cher -> valeur haute), puis s'inverse : le moins cher
    // doit se retrouver à droite, pour que BEST IN CLASS désigne vraiment les modèles à la fois
    // performants et bon marché, pas les plus chers.
    ? scaleValues(staged.map((x) => x.a.value), cfg.priceScale).map((v) => (v == null ? null : 100 - v))
    : scaleValues(adoptBlend!, cfg.adoptionScale)

  const models: ScoredModel[] = staged.map((x, i) => ({
    raw: x.m,
    variant: x.variant,
    variantExact: x.exact,
    perfRaw: x.p.value,
    perfParts: x.p.parts,
    perfEstimated: x.p.estimated,
    perf: perfScaled[i],
    adoptRaw: isPriceAxis ? x.a.value : adoptBlend![i],
    adoptSource: isPriceAxis ? 'price' : 'composite',
    adopt: adoptScaled[i],
    series: x.s.series,
    tokensInPeriod: x.s.tokensInPeriod,
    weeksPresent: x.s.weeksPresent,
    firstWeek: x.s.firstWeek,
    lastWeek: x.s.lastWeek,
    trend: x.s.trend,
    quadrant: null,
    eligible: x.p.value != null && adoptScaled[i] != null,
    exclusions: x.exclusions,
  }))

  const plotted = models.filter((m) => m.eligible)
  const excluded = models.filter((m) => !m.eligible)

  // la croix reste fixée au milieu géométrique de l'axe 0-100, toujours au même endroit
  // visuellement, quel que soit le panel filtré — jamais recalculée sur la distribution.
  const tPerf = 50
  const tAdopt = 50

  for (const m of plotted) m.quadrant = quadrantOf(m.perf as number, m.adopt as number, tPerf, tAdopt)

  // filtres d'affichage : montrent/cachent parmi les positions déjà figées ci-dessus, sans
  // jamais les recalculer.
  const q = cfg.search.trim().toLowerCase()
  const visible = plotted.filter((m) => {
    if (cfg.creators.length && !cfg.creators.includes(m.raw.creator ?? 'Inconnu')) return false
    if (cfg.geoFilter === 'china' && m.raw.country_code !== 'CN') return false
    if (cfg.geoFilter === 'world' && m.raw.country_code === 'CN') return false
    if (q && !(m.raw.name.toLowerCase().includes(q) || (m.raw.creator ?? '').toLowerCase().includes(q))) return false
    return true
  })

  return {
    models,
    plotted,
    visible,
    excluded,
    tPerf,
    tAdopt,
    estimators,
    counts: {
      inWindow: models.length,
      plotted: plotted.length,
      visible: visible.length,
      noPerf: models.filter((m) => m.perfRaw == null).length,
      noAdopt: models.filter((m) => m.adoptRaw == null).length,
      noAgentic: models.filter((m) => m.variant.agentic == null).length,
      notOnOpenRouter: models.filter((m) => !m.raw.or.matched).length,
    },
  }
}

/* --------------------------------------------------------------------- couleurs */

/**
 * Couleur dominante de chaque éditeur chinois, choisie pour rester distincte de ses
 * voisines autant que pour rappeler sa charte quand elle est reconnaissable (Xiaomi,
 * Tencent, DeepSeek, Meituan/LongCat). Un éditeur hors de cette liste (occidental,
 * coréen...) retombe sur la couleur « Inconnu » : le mode couleur par pays, plus bas,
 * couvre ce cas de façon plus lisible qu'une couleur par éditeur.
 */
export const CREATOR_COLORS: Record<string, string> = {
  Alibaba: '#7C4DFF',        // violet Qwen / Tongyi
  DeepSeek: '#4D6BFE',       // bleu-indigo DeepSeek
  Kimi: '#14B8A6',           // sarcelle Moonshot AI
  'Z AI': '#2563EB',         // bleu roi Zhipu / GLM
  MiniMax: '#E11D48',        // rouge rosé MiniMax
  Xiaomi: '#FF6900',         // orange Xiaomi
  Tencent: '#0052D9',        // bleu Tencent (Hunyuan)
  StepFun: '#16A34A',        // vert StepFun
  AI9Stars: '#DB2777',       // magenta AI9Stars
  KwaiKAT: '#D97706',        // ambre Kuaishou
  LongCat: '#EAB308',        // jaune Meituan
  Nanbeige: '#64748B',       // ardoise Nanbeige
  'Nex AGI': '#06B6D4',      // cyan Nex AGI
  OpenBMB: '#B91C1C',        // rouge brique ModelBest / OpenBMB
  'China Mobile': '#BE185D', // cramoisi China Mobile
  InclusionAI: '#0EA5E9',    // bleu ciel Ant Group
  'Sapiens AI': '#A855F7',   // violet clair Sapiens AI
  Celeris: '#0D9488',        // sarcelle foncé Celeris
  Inconnu: '#94A3B8',
}

/** Couleur unique appliquée à tous les modèles en mode d'affichage "couleur unie". */
export const UNIFORM_COLOR = '#049DD9'

/** Couleur commune à tous les éditeurs non chinois en mode couleur "Éditeur" : la matrice reste
 * d'abord une lecture des éditeurs chinois entre eux, le reste du monde n'est qu'un repère. */
export const NON_CHINA_COLOR = '#94A3B8'

/** Palette « Chine contre reste du monde », une couleur par pays d'origine de l'éditeur. */
export const COUNTRY_COLORS: Record<string, string> = {
  Chine: '#E5383B',
  'États-Unis': '#2563EB',
  France: '#F97316',
  'Corée du Sud': '#7C3AED',
  Autre: '#94A3B8',
}

export function colorFor(m: ScoredModel, cfg: Config): string {
  if (cfg.colorBy === 'uniform') return UNIFORM_COLOR
  if (cfg.colorBy === 'quadrant') return m.quadrant ? QUADRANT_META[m.quadrant].color : '#94A3B8'
  if (cfg.colorBy === 'country') {
    const country = m.raw.country ?? 'Autre'
    return COUNTRY_COLORS[country] ?? COUNTRY_COLORS.Autre
  }
  // par éditeur : chaque éditeur chinois garde sa couleur propre, tout le reste du monde
  // retombe sur une seule couleur commune (gris) — la matrice reste d'abord une comparaison
  // des éditeurs chinois entre eux, voir legendEntries ci-dessous pour la légende associée.
  if (m.raw.country_code !== 'CN') return NON_CHINA_COLOR
  const c = m.raw.creator ?? 'Inconnu'
  return CREATOR_COLORS[c] ?? CREATOR_COLORS.Inconnu
}

export interface LegendEntry { name: string; color: string; group?: 'china' | 'other' }

/** Légende éditeur/pays de la sélection courante, jamais la liste complète du dataset — vide
 * en mode uniforme ou par quadrant, où une légende n'a pas de sens. Partagée entre l'affichage
 * (App.tsx) et l'export SVG (Matrix.tsx), pour ne calculer ça qu'à un seul endroit.
 *
 * En mode éditeur, la légende sépare toujours les éditeurs chinois (une couleur chacun, triés
 * alphabétiquement) du reste du monde (une seule entrée grisée, son nom étant la liste des
 * éditeurs non chinois réellement visibles séparés par des virgules — jamais un libellé
 * générique du type « Autres éditeurs (hors Chine) », et jamais de tri alphabétique mélangeant
 * les deux groupes, pour que la démarcation Chine / hors Chine reste immédiate. Construite à
 * partir de `models` (déjà filtré par éditeur/zone/recherche), cette liste se réduit donc
 * d'elle-même si le filtre Éditeurs exclut certains éditeurs occidentaux. */
export function legendEntries(models: ScoredModel[], cfg: Config): LegendEntry[] {
  if (cfg.colorBy === 'creator') {
    const china = [...new Set(models.filter((m) => m.raw.country_code === 'CN').map((m) => m.raw.creator ?? 'Inconnu'))]
      .sort()
      .map((name) => ({ name, color: CREATOR_COLORS[name] ?? CREATOR_COLORS.Inconnu, group: 'china' as const }))
    const otherNames = [...new Set(models.filter((m) => m.raw.country_code !== 'CN').map((m) => m.raw.creator ?? 'Inconnu'))].sort()
    return otherNames.length
      ? [...china, { name: otherNames.join(', '), color: NON_CHINA_COLOR, group: 'other' as const }]
      : china
  }
  if (cfg.colorBy === 'country') {
    return [...new Set(models.map((m) => m.raw.country ?? 'Autre'))].sort()
      .map((name) => ({ name, color: COUNTRY_COLORS[name] ?? COUNTRY_COLORS.Autre }))
  }
  return []
}

/* ------------------------------------------------------------------------ dates */

export function addMonths(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCMonth(d.getUTCMonth() + n)
  return d.toISOString().slice(0, 10)
}

export function frDate(iso: string | null | undefined): string {
  if (!iso) return 'n.d.'
  const [y, m, d] = iso.split('-')
  const mois = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
  return `${Number(d)} ${mois[Number(m) - 1]} ${y}`
}

/** Date ISO (YYYY-MM-DD) affichée en jour/mois/année tout en chiffres. */
export function numDate(iso: string | null | undefined): string {
  if (!iso) return 'n.d.'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}
