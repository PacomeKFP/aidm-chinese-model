import React from 'react'
import type { Config, Quadrant, ScoredModel } from '../lib/types'
import { QUADRANT_ANALYSIS, QUADRANT_META } from '../lib/metrics'
import { Icon } from './ui'

/** Fenêtre d'analyse ouverte au clic sur un cadran, même gabarit visuel que la fiche modèle
 * (double-clic sur un point) : c'est un point d'entrée vers une lecture courte et actionnable
 * du cadran, pas un tableau de chiffres — les statistiques (compte, %) restent sur la tuile.
 * Une analyse différente par abscisse active (adoption/coût) : le sens d'un cadran change avec
 * ce qui est représenté en abscisse, voir QUADRANT_ANALYSIS dans metrics.ts. */
export default function QuadrantDrawer({
  quadrant, models, xAxis, onClose,
}: { quadrant: Quadrant; models: ScoredModel[]; xAxis: Config['xAxis']; onClose: () => void }) {
  const meta = QUADRANT_META[quadrant]
  const analysis = QUADRANT_ANALYSIS[xAxis][quadrant]
  const examples = [...models]
    .sort((a, b) => ((b.adopt ?? 0) + (b.perf ?? 0)) - ((a.adopt ?? 0) + (a.perf ?? 0)))
    .slice(0, 6)

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={`Analyse du cadran ${quadrant}`}>
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <span style={{ width: 12, height: 12, borderRadius: 99, background: meta.color, marginTop: 6, flex: '0 0 auto' }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 19, fontWeight: 680, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{quadrant}</div>
              <div className="hint" style={{ marginTop: 3 }}>
                {models.length} modèle{models.length > 1 ? 's' : ''} dans ce cadran, {meta.corner}
              </div>
            </div>
            <button className="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" size={13} /></button>
          </div>
        </div>

        <div className="drawer-body">
          <section>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Ce que signifie cette position</div>
            <div className="note">{analysis.meaning}</div>
          </section>

          <section>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Ce qu’on en tire</div>
            <div className="note">{analysis.takeaway}</div>
          </section>

          {/* <section>
            <div className="eyebrow" style={{ marginBottom: 10 }}>Implication pratique</div>
            <div className="note">{analysis.action}</div>
          </section> */}

          {examples.length > 0 && (
            <section>
              <div className="eyebrow" style={{ marginBottom: 10 }}>Exemples dans la sélection courante</div>
              <div className="list">
                {examples.map((m) => (
                  <div className="list-item" key={m.raw.id}>
                    <div className="grow trunc" style={{ fontWeight: 600 }}>{m.raw.name}</div>
                    <div className="sub" style={{ flex: '0 0 auto' }}>{m.raw.creator}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

        </div>
      </aside>
    </>
  )
}
