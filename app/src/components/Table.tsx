import React, { useMemo, useState } from 'react'
import type { Config, ScoredModel } from '../lib/types'
import { QUADRANT_META, colorFor, fmtNum, fmtTokens, formatAxisValue, frDate, xAxisMeta } from '../lib/metrics'

interface Col {
  k: string
  l: string
  left?: boolean
  get: (m: ScoredModel) => number | string | null
  render?: (m: ScoredModel, cfg: Config) => React.ReactNode
}

export function buildColumns(cfg: Config, perfLabel: string): Col[] {
  const am = xAxisMeta(cfg)
  const adoptFmt = (v: number | null) => formatAxisValue(v, am)
  return [
    {
      k: 'name', l: 'Modèle', left: true, get: (m) => m.raw.name,
      render: (m, c) => (
        <div className="mname">
          <span className="dot" style={{ background: colorFor(m, c) }} />
          <div style={{ minWidth: 0 }}>
            <b className="trunc">{m.raw.name}</b>
            <div style={{ fontSize: 10.5, color: 'var(--ink-3)' }}>{m.raw.creator}</div>
          </div>
        </div>
      ),
    },
    { k: 'release', l: 'Sortie', left: true, get: (m) => m.raw.release_date ?? '', render: (m) => frDate(m.raw.release_date) },
    {
      k: 'quadrant', l: 'Quadrant', left: true, get: (m) => m.quadrant ?? 'zz',
      render: (m) => m.quadrant ? (
        <span className="qtag" style={{
          background: QUADRANT_META[m.quadrant].color + '1f',
          color: QUADRANT_META[m.quadrant].color,
        }}>{m.quadrant}</span>
      ) : <span className="tag warn">hors matrice</span>,
    },
    {
      k: 'perf', l: perfLabel, get: (m) => m.perfRaw,
      render: (m) => (
        <span>
          {fmtNum(m.perfRaw)}
          {m.perfEstimated && <span className="tag est" style={{ marginLeft: 5 }}>est.</span>}
        </span>
      ),
    },
    { k: 'perfN', l: 'Perf. (0-100)', get: (m) => m.perf, render: (m) => fmtNum(m.perf, 1) },
    { k: 'adopt', l: am.label, get: (m) => m.adoptRaw, render: (m) => adoptFmt(m.adoptRaw) },
    { k: 'adoptN', l: 'Adopt. (0-100)', get: (m) => m.adopt, render: (m) => fmtNum(m.adopt, 1) },
    { k: 'intel', l: 'Intelligence', get: (m) => m.variant.intelligence, render: (m) => fmtNum(m.variant.intelligence) },
    {
      k: 'agentic', l: 'Agentique', get: (m) => m.variant.agentic,
      render: (m) => m.variant.agentic == null
        ? <span className="tag warn">n/d</span> : fmtNum(m.variant.agentic),
    },
    { k: 'coding', l: 'Code', get: (m) => m.variant.coding, render: (m) => fmtNum(m.variant.coding) },
    // {
    //   k: 'trend', l: 'Momentum', get: (m) => m.trend,
    //   render: (m) => m.trend == null ? 'n.d.' : (
    //     <span style={{ color: m.trend > 0.05 ? '#05714f' : m.trend < -0.05 ? '#c0392f' : 'var(--ink-3)' }}>
    //       {m.trend > 0 ? '+' : ''}{fmtNum(m.trend, 2)} pts
    //     </span>
    //   ),
    // },
    // { k: 'tokens', l: 'Tokens (mois)', get: (m) => m.raw.month_tokens, render: (m) => fmtTokens(m.raw.month_tokens || null) },
    {
      k: 'priceN', l: 'Prix par tâche', get: (m) => m.variant.cost_per_task,
      render: (m) => m.variant.cost_per_task == null ? 'n.d.' : '$' + fmtNum(m.variant.cost_per_task, 2),
    },
    {
      k: 'price', l: '$/Mtok (3:1)', get: (m) => m.variant.price_blended,
      render: (m) => m.variant.price_blended == null ? 'n.d.' : '$' + fmtNum(m.variant.price_blended, 2),
    },    
    // { k: 'tps', l: 'Tok/s', get: (m) => m.variant.tps, render: (m) => fmtNum(m.variant.tps, 0) },
    { k: 'ctx', l: 'Contexte', get: (m) => m.raw.or.context, render: (m) => m.raw.or.context ? fmtTokens(m.raw.or.context) : 'n.d.' },
    // {
    //   k: 'or', l: 'OpenRouter', left: true, get: (m) => m.raw.or.slug ?? '',
    //   render: (m) => m.raw.or.slug
    //     ? <span className="mono" style={{ fontSize: 10.5, color: 'var(--ink-2)' }}>{m.raw.or.slug}</span>
    //     : <span className="tag warn">absent</span>,
    // },
  ]
}

export default function Table({
  models, cfg, perfLabel, selected, onSelect, onOpen,
}: {
  models: ScoredModel[]; cfg: Config; perfLabel: string
  selected: Set<string>; onSelect: (id: string, a: boolean) => void; onOpen: (id: string) => void
}) {
  const cols = useMemo(() => buildColumns(cfg, perfLabel), [cfg, perfLabel])
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 }>({ k: 'adopt', dir: -1 })

  const rows = useMemo(() => {
    const col = cols.find((c) => c.k === sort.k) ?? cols[0]
    return [...models].sort((a, b) => {
      const va = col.get(a), vb = col.get(b)
      if (va == null && vb == null) return 0
      if (va == null) return 1
      if (vb == null) return -1
      if (typeof va === 'string' || typeof vb === 'string') {
        return String(va).localeCompare(String(vb)) * sort.dir
      }
      return (va - vb) * sort.dir
    })
  }, [models, sort, cols])

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.k} className={c.left ? 'l' : ''} data-sorted={sort.k === c.k}
                onClick={() => setSort((s) => (s.k === c.k ? { k: c.k, dir: (s.dir * -1) as 1 | -1 } : { k: c.k, dir: -1 }))}>
                {c.l}{sort.k === c.k ? (sort.dir === -1 ? ' (desc)' : ' (asc)') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.raw.id} data-sel={selected.has(m.raw.id)}
              onClick={(e) => onSelect(m.raw.id, e.shiftKey || e.metaKey || e.ctrlKey)}
              onDoubleClick={() => onOpen(m.raw.id)} style={{ cursor: 'pointer' }}>
              {cols.map((c) => (
                <td key={c.k} className={c.left ? 'l' : ''}>
                  {c.render ? c.render(m, cfg) : (c.get(m) ?? 'n.d.')}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr><td colSpan={cols.length} style={{ textAlign: 'center', padding: 40, color: 'var(--ink-3)' }}>
              Aucun modèle ne correspond aux filtres.
            </td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export function toCsv(models: ScoredModel[], cfg: Config): string {
  const am = xAxisMeta(cfg)
  const xKey = cfg.xAxis === 'price' ? `prix_${cfg.priceMetric}` : 'adoption_composite'
  const head = [
    'modele', 'editeur', 'zone', 'date_sortie', 'quadrant',
    `performance_${cfg.perfMetric}`, 'performance_normalisee_0_100',
    xKey, 'unite_adoption', 'adoption_normalisee_0_100', 'source_adoption',
    'intelligence_index', 'agentic_index', 'coding_index', 'variante_effort',
    'momentum_pts', 'tokens_periode', 'tokens_mois', 'requetes_mois',
    'prix_composite_usd_par_Mtok', 'tokens_par_seconde', 'contexte',
    'openrouter_slug', 'openrouter_permaslug', 'methode_appariement', 'index_estime',
  ]
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v)
    return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
  }
  const lines = [head.join(';')]
  for (const m of models) {
    lines.push([
      m.raw.name, m.raw.creator, m.raw.geo, m.raw.release_date, m.quadrant ?? '',
      m.perfRaw?.toFixed(2) ?? '', m.perf?.toFixed(2) ?? '',
      m.adoptRaw ?? '', am.unit, m.adopt?.toFixed(2) ?? '', m.adoptSource,
      m.variant.intelligence ?? '', m.variant.agentic ?? '', m.variant.coding ?? '', m.variant.label,
      m.trend?.toFixed(3) ?? '', m.tokensInPeriod || '', m.raw.month_tokens || '', m.raw.month_requests || '',
      m.variant.price_blended ?? '', m.variant.tps ?? '', m.raw.or.context ?? '',
      m.raw.or.slug ?? '', m.raw.or.permaslug ?? '', m.raw.or.match_method ?? '', m.perfEstimated ? 'oui' : 'non',
    ].map(esc).join(';'))
  }
  return '﻿' + lines.join('\n')
}
