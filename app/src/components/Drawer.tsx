import React from 'react'
import type { Config, Dataset, ScoredModel } from '../lib/types'
import { QUADRANT_META, colorFor, fmtNum, fmtPct, fmtTokens, formatAxisValue, frDate, xAxisMeta } from '../lib/metrics'
import { Help, Icon } from './ui'

function Meter({ label, value, max = 100, color, note }: { label: string; value: number | null; max?: number; color: string; note?: string }) {
  return (
    <div className="meter">
      <div className="top">
        <span style={{ color: 'var(--ink-2)' }}>{label}</span>
        <b>{value == null ? 'n/d' : fmtNum(value, 1)}{note ? ` ${note}` : ''}</b>
      </div>
      <div className="track">
        <i style={{ width: `${Math.min(100, ((value ?? 0) / max) * 100)}%`, background: color }} />
      </div>
    </div>
  )
}

function Spark({ series, color }: { series: { w: string; t: number; share: number }[]; color: string }) {
  const present = series.filter((s) => s.t > 0)
  if (present.length < 1) return <div className="hint">Ce modèle n’apparaît pas dans le détail hebdomadaire d’OpenRouter sur la fenêtre : sa part y est restée sous le seuil du top 9.</div>
  const W = 400, H = 90, P = 6
  const max = Math.max(...present.map((s) => s.share), 0.0001)
  const pos = series.map((s, i) => ({
    x: P + (series.length <= 1 ? (W - 2 * P) / 2 : (i / (series.length - 1)) * (W - 2 * P)),
    y: H - P - (s.share / max) * (H - 2 * P),
    on: s.t > 0,
  }))
  // segments continus : une absence de la semaine coupe le tracé au lieu de la ramener à zéro
  const segs: { x: number; y: number }[][] = []
  let cur: { x: number; y: number }[] = []
  for (const p of pos) {
    if (p.on) cur.push({ x: p.x, y: p.y })
    else if (cur.length) { segs.push(cur); cur = [] }
  }
  if (cur.length) segs.push(cur)
  const dOf = (seg: { x: number; y: number }[]) =>
    seg.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 90, display: 'block' }}>
        {segs.map((seg, si) => (
          <g key={si}>
            {seg.length > 1 && (
              <path d={`${dOf(seg)} L${seg[seg.length - 1].x.toFixed(1)} ${H - P} L${seg[0].x.toFixed(1)} ${H - P} Z`}
                fill={color} fillOpacity="0.13" />
            )}
            <path d={dOf(seg)} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round"
              strokeLinecap="round" />
            {seg.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="1.7" fill={color} />)}
          </g>
        ))}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between' }} className="hint">
        <span>{series[0]?.w}</span>
        <span>pic {fmtPct(max, 2)}</span>
        <span>{series[series.length - 1]?.w}</span>
      </div>
    </div>
  )
}

// le nom d'éditeur du dataset est parfois la marque produit plutôt que la société : la
// bulle Kimi affiche "Kimi", mais l'éditeur réel est Moonshot AI. Corrigé uniquement à
// l'affichage, pour ne pas toucher au filtrage/à la légende qui utilisent le nom du dataset.
const CREATOR_DISPLAY_NAME: Record<string, string> = { Kimi: 'Moonshot AI (Kimi)' }

// la description d'un quadrant change de sens selon l'axe horizontal actif : en vue coût,
// être « à droite » signifie bon marché, pas fortement adopté.
const QUADRANT_DESC_PRICE: Record<string, string> = {
  'BEST IN CLASS': 'Modèles leaders : performance de pointe à un coût maîtrisé. Le choix par défaut pour un déploiement de production.',
  'NEXT GEN': 'Nouvelle génération : performance de premier plan, mais encore vendue à un coût élevé. Fort potentiel si le coût baisse.',
  'SAFE BET': 'Coût maîtrisé mais performance en retrait : option économique pour les usages standards.',
  'RISING STAR': 'Ni très performant ni bon marché pour l’instant : trajectoire à suivre avant tout engagement.',
}

export default function Drawer({
  m, cfg, ds, onClose, perfLabel,
}: { m: ScoredModel; cfg: Config; ds: Dataset; onClose: () => void; perfLabel: string }) {
  const c = colorFor(m, cfg)
  const am = xAxisMeta(cfg)
  const v = m.variant
  const creatorDisplay = CREATOR_DISPLAY_NAME[m.raw.creator ?? ''] ?? m.raw.creator
  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={`Fiche ${m.raw.name}`}>
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <span style={{ width: 12, height: 12, borderRadius: 99, background: c, marginTop: 6, flex: '0 0 auto' }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 19, fontWeight: 680, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{m.raw.name}</div>
              <div className="hint" style={{ marginTop: 3 }}>
                {creatorDisplay}, {m.raw.country ?? m.raw.geo}, sortie le {frDate(m.raw.release_date)}
              </div>
            </div>
            <button className="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" size={13} /></button>
          </div>
          {m.quadrant && (
            <div style={{ marginTop: 12 }}>
              <span className="qtag" style={{
                background: QUADRANT_META[m.quadrant].color + '1f', color: QUADRANT_META[m.quadrant].color,
                fontSize: 10.5, padding: '4px 11px',
              }}>{m.quadrant}</span>
              <div className="hint" style={{ marginTop: 7 }}>
                {cfg.xAxis === 'price' ? QUADRANT_DESC_PRICE[m.quadrant] : QUADRANT_META[m.quadrant].desc}
              </div>
            </div>
          )}
        </div>

        <div className="drawer-body">
          <section>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Position dans la matrice</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <Meter label={`Performance : ${perfLabel}`} value={m.perf} color="#004E98" />
              <Meter label={`${cfg.xAxis === 'price' ? 'Coût' : 'Adoption'} : ${am.label}`} value={m.adopt} color="#049DD9" />
            </div>
            <div className="hint" style={{ marginTop: 9 }}>
              Valeurs normalisées de 0 à 100 sur la sélection courante ({cfg.perfScale}
              {cfg.xAxis === 'price' && `, ${cfg.priceScale}`}).
              Valeurs brutes : {fmtNum(m.perfRaw, 1)} en performance et {formatAxisValue(m.adoptRaw, am)} sur l’axe horizontal.
            </div>
          </section>

          <section>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Index Artificial Analysis</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <Meter label="Indice d’intelligence" value={v.intelligence} max={70} color="#004E98" />
              <Meter label="Indice agentique" value={v.agentic} max={70} color="#0075B7" />
              <Meter label="Indice de code" value={v.coding} max={90} color="#049DD9" />
              {v.math != null && <Meter label="Indice de mathématiques" value={v.math} max={100} color="#8B5CF6" />}
            </div>
            {v.agentic == null && (
              <div className="note warn" style={{ marginTop: 11 }}>
                <b>Index agentique non publié</b> pour cette variante. Stratégie active :{' '}
                {cfg.missing === 'estimate' ? 'estimation par régression'
                  : cfg.missing === 'renormalize' ? 'renormalisation sur les index disponibles'
                    : cfg.missing === 'zero' ? 'comptabilisé 0' : 'modèle exclu de la matrice'}.
              </div>
            )}
          </section>
{/* 
          <section>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Trajectoire d’adoption OpenRouter</div>

            <Spark series={m.series} color={c} />
            <dl className="kv" style={{ marginTop: 12 }}>
              <dt>Semaines de présence au top</dt><dd>{m.weeksPresent} / {m.series.length}</dd>
              <dt>Tokens sur la période disponible</dt><dd>{fmtTokens(m.tokensInPeriod || null)}</dd>
              <dt>Momentum (variation de part)</dt>
              <dd style={{ color: (m.trend ?? 0) > 0 ? '#05714f' : (m.trend ?? 0) < 0 ? '#c0392f' : undefined }}>
                {m.trend == null ? 'n.d.' : (m.trend > 0 ? '+' : '') + fmtNum(m.trend, 2) + ' pts'}
              </dd>
              <dt>Variantes servies</dt><dd>{m.raw.month_variants.join(', ') || 'n.d.'}</dd>
            </dl>
          </section> */}

          <section>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Coût </div>
            <dl className="kv">
              <dt>Entrée / sortie</dt>
              <dd>{v.price_in == null ? 'n.d.' : '$' + fmtNum(v.price_in, 2)} / {v.price_out == null ? 'n.d.' : '$' + fmtNum(v.price_out, 2)}</dd>
              <dt>Coût composite (3:1) <Help text="Coût par million de tokens, mélange dans lequel, 3/4 sont des tokens d'entrée et 1/4 des tokens de sortie" /> </dt><dd>{v.price_blended == null ? 'n.d.' : '$' + fmtNum(v.price_blended, 2) + ' /Mtok'}</dd>
              <dt>Coût par tâche <Help text="Coût mesuré sur l'ensemble des tâches utilisées pour l'évaluation des modèles sur Artificial Analysis: entrée, sortie et appels d’outils inclus." /> </dt><dd>{v.cost_per_task == null ? 'n.d.' : '$' + fmtNum(v.cost_per_task, 2)}</dd>
              <dt>Coût moyen par requête <Help text="Moyenne des coûts des requettes API telles que rapportées par OpenRouter" /></dt>
              <dd>{m.raw.or.cost_per_request == null ? 'n.d.' : '$' + fmtNum(m.raw.or.cost_per_request, 3)}</dd>
              {/* <dt>Débit médian</dt><dd>{fmtNum(v.tps, 0)} tok/s</dd> */}
              {/* <dt>Latence 1er token</dt><dd>{v.ttft == null ? 'n.d.' : fmtNum(v.ttft, 2) + ' s'}</dd> */}
              {/* <dt>Throughput OpenRouter p50</dt><dd>{fmtNum(m.raw.or.or_p50_throughput, 0)} tok/s</dd> */}
              {/* <dt>Fournisseurs OpenRouter</dt><dd>{m.raw.or.or_provider_count ?? 'n.d.'}</dd> */}
              <dt>Fenêtre de contexte</dt><dd>{m.raw.or.context ? fmtTokens(m.raw.or.context) : 'n.d.'}</dd>
            </dl>
          </section>

          {/* {m.raw.variants.length > 1 && (
            <section>
              <div className="eyebrow" style={{ marginBottom: 10 }}>
                Variantes mesurées ({m.raw.variants.length})
              </div>
              <div className="list">
                {m.raw.variants.map((vv) => (
                  <div className="list-item" key={vv.aa_slug} style={{
                    borderColor: vv.aa_slug === v.aa_slug ? 'rgba(0,78,152,.3)' : undefined,
                    background: vv.aa_slug === v.aa_slug ? 'rgba(0,78,152,.06)' : undefined,
                  }}>
                    <div className="grow">
                      <div className="trunc" style={{ fontWeight: 600 }}>{vv.label}</div>
                      <div className="sub">{vv.aa_slug}</div>
                    </div>
                    <div className="mono" style={{ fontSize: 11, textAlign: 'right' }}>
                      Intelligence {fmtNum(vv.intelligence)}<br />
                      Agentique {vv.agentic == null ? 'n/d' : fmtNum(vv.agentic)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )} */}

          {/* <section>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Traçabilité</div>
            <dl className="kv">
              <dt>Slug Artificial Analysis</dt><dd className="mono" style={{ fontSize: 11 }}>{m.raw.aa_slug}</dd>
              <dt>Slug OpenRouter</dt><dd className="mono" style={{ fontSize: 11 }}>{m.raw.or.slug ?? 'n.d.'}</dd>
              <dt>Permaslug</dt><dd className="mono" style={{ fontSize: 10.5 }}>{m.raw.or.permaslug ?? 'n.d.'}</dd>
              <dt>Méthode d’appariement</dt><dd style={{ fontSize: 11 }}>{m.raw.or.match_method ?? 'non apparié'}</dd>
              <dt>Révisions agrégées</dt><dd style={{ fontSize: 10.5 }}>{m.raw.or.family.length || 'n.d.'}</dd>
            </dl>
            {m.raw.or.family.length > 1 && (
              <div className="hint" style={{ marginTop: 8 }}>
                Tokens cumulés sur : {m.raw.or.family.join(', ')}
              </div>
            )}
            <div className="hint" style={{ marginTop: 8 }}>
              Données OpenRouter arrêtées au {frDate(ds.meta.or_data_last_week)}.
            </div>
          </section> */}
        </div>
      </aside>
    </>
  )
}
