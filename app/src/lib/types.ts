export type Nullable<T> = T | null

export interface Variant {
  aa_name: string
  aa_slug: string
  effort: string
  mode: 'reasoning' | 'non-reasoning' | 'default'
  label: string
  intelligence: Nullable<number>
  agentic: Nullable<number>
  coding: Nullable<number>
  /* indice propriétaire, fourni par un CSV externe (pas produit par le pipeline AIDM) — voir
   * aidm/scripts/inject_aib_enterprise_index.py. Même valeur sur toutes les variantes d'un
   * modèle (pas de détail par effort de raisonnement dans la source). */
  aib_enterprise: Nullable<number>
  math: Nullable<number>
  gpqa: Nullable<number>
  hle: Nullable<number>
  aime25: Nullable<number>
  mmlu_pro: Nullable<number>
  livecodebench: Nullable<number>
  scicode: Nullable<number>
  tau2: Nullable<number>
  ifbench: Nullable<number>
  terminalbench: Nullable<number>
  price_blended: Nullable<number>
  price_in: Nullable<number>
  price_out: Nullable<number>
  price_cache_read: Nullable<number>
  price_cache_write: Nullable<number>
  cost_per_task: Nullable<number>
  tps: Nullable<number>
  ttft: Nullable<number>
}

export interface OrInfo {
  matched: boolean
  match_method: Nullable<string>
  slug: Nullable<string>
  permaslug: Nullable<string>
  family: string[]
  name: Nullable<string>
  author: Nullable<string>
  created_at: Nullable<string>
  context: Nullable<number>
  weighted_input_price?: Nullable<number>
  cost_per_request?: Nullable<number>
  design_arena?: Nullable<number>
  or_request_count?: Nullable<number>
  or_p50_latency?: Nullable<number>
  or_p50_throughput?: Nullable<number>
  or_provider_count?: Nullable<number>
}

export interface RawModel {
  id: string
  name: string
  aa_slug: string
  creator: Nullable<string>
  creator_slug: Nullable<string>
  country_code: Nullable<string>
  country: Nullable<string>
  geo: string
  release_date: Nullable<string>
  reasoning: boolean
  variants: Variant[]
  or: OrInfo
  weekly: { w: string; t: number }[]
  month_tokens: number
  month_requests: number
  month_variants: string[]
}

export interface AdoptionSignal {
  metric: string
  value: number
  unit?: string
  as_of: string | null
  confidence: string
  source_url: string | null
}

export interface Dataset {
  meta: {
    generated_at: string
    aa_models_rows: number
    base_models: number
    matched_openrouter: number
    with_weekly_series: number
    with_month_tokens: number
    or_data_last_week: string
    or_month_window: [string, string]
    sources: Record<string, string>
    caveats: string[]
  }
  weeks: string[]
  weekly_total: Record<string, number>
  month_dates: string[]
  month_grand_total: number
  provider_weekly: { x: string; ys: Record<string, number> }[]
  task_spend: any
  models: RawModel[]
  adoption_signals?: {
    model_signals: Record<string, AdoptionSignal[]>
    creator_signals: Record<string, AdoptionSignal[]>
  }
}

/* ------------------------------------------------------------------ config */

export type EffortPref = 'max' | 'xhigh' | 'high' | 'medium' | 'low' | 'none' | 'best'

export type PerfMetric = 'intelligence' | 'agentic' | 'coding' | 'aib_enterprise'

export type MissingStrategy = 'renormalize' | 'estimate' | 'zero' | 'exclude'

/** Poids de l'adoption composite : deux composantes seulement (volume OpenRouter total,
 * détail mensuel ; téléchargements HF/ModelScope/Ollama), qui se partagent 100 % à elles
 * deux. `orVolume` est la part du volume OpenRouter ; celle des téléchargements vaut
 * toujours `100 - orVolume`, pour ne jamais avoir à re-sommer manuellement. */
export interface AdoptionWeights {
  orVolume: number
}

export type ScaleMode = 'percentile' | 'minmax' | 'log' | 'raw'

export type XAxisMode = 'adoption' | 'price'

export type PriceMetric = 'blended' | 'task'

export interface CustomPriceMix {
  /* pourcentages relatifs, renormalisés entre les composantes disponibles pour chaque modèle */
  pctIn: number
  pctOut: number
  pctCache: number
  /* part des requêtes qui tapent le cache, le reste facturé au tarif d'écriture cache */
  cacheHitRate: number
}

export interface Config {
  /* fenêtre de release */
  releaseFrom: string
  releaseTo: string
  /* performance */
  effort: EffortPref
  perfMetric: PerfMetric
  missing: MissingStrategy
  perfScale: ScaleMode
  /* axe horizontal : adoption ou coût */
  xAxis: XAxisMode
  /* adoption : composite uniquement (volume OpenRouter total + téléchargements), sur
   * toute la période disponible — plus de fenêtre ni de métrique alternative à choisir. */
  adoptionWeights: AdoptionWeights
  adoptionScale: ScaleMode
  /* coût */
  priceMetric: PriceMetric
  priceScale: ScaleMode
  customPrice: CustomPriceMix
  /* filtres */
  creators: string[]
  geoFilter: 'all' | 'china' | 'world'
  search: string
  /* affichage */
  bubbleSize: 'none' | 'tokens' | 'price'
  colorBy: 'creator' | 'uniform' | 'quadrant' | 'country'
  showLabels: boolean
  labelDensity: number
}

/* ------------------------------------------------------------------ derived */

export type Quadrant = 'BEST IN CLASS' | 'SAFE BET' | 'RISING STAR' | 'NEXT GEN'

export interface ScoredModel {
  raw: RawModel
  variant: Variant
  variantExact: boolean
  /* performance */
  perfRaw: number | null
  perfParts: { key: PerfMetric; value: number | null; estimated: boolean }[]
  perfEstimated: boolean
  perf: number | null // 0..100 après échelle
  /* adoption */
  adoptRaw: number | null
  adoptSource: 'composite' | 'price' | 'none'
  adopt: number | null // 0..100 après échelle
  /* série */
  series: { w: string; t: number; share: number }[]
  tokensInPeriod: number
  weeksPresent: number
  firstWeek: string | null
  lastWeek: string | null
  trend: number | null
  quadrant: Quadrant | null
  eligible: boolean
  exclusions: string[]
}
