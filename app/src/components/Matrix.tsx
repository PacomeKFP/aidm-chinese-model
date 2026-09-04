import React, { useMemo, useRef, useState } from 'react'
import type { Config, Quadrant, ScoredModel } from '../lib/types'
import {
  QUADRANT_META, colorFor, fmtNum, formatAxisValue, frDate, xAxisMeta,
} from '../lib/metrics'
import type { LegendEntry } from '../lib/metrics'
import { Icon } from './ui'

const PAD = { t: 58, r: 54, b: 58, l: 54 }
const GAP = 7 // liseré blanc entre quadrants

// huit directions autour d'un point, dans l'ordre de préférence : droite et gauche d'abord
// (plus lisibles), puis dessus/dessous, puis les diagonales en dernier recours.
const LABEL_DIRS: { dx: number; dy: number }[] = [
  { dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: -1 }, { dx: 0, dy: 1 },
  { dx: 0.7, dy: -0.7 }, { dx: 0.7, dy: 0.7 }, { dx: -0.7, dy: -0.7 }, { dx: -0.7, dy: 0.7 },
]

// anneaux de distance croissante : dans un amas très dense, un point tout collé à sa bulle
// n'a souvent aucune place libre dans les 8 directions. Plutôt que de le forcer à chevaucher
// ses voisins, on l'autorise à s'éloigner par anneaux successifs, relié à sa bulle par un
// petit trait quand il a dû s'écarter au-delà du premier anneau.
const LABEL_RINGS = [6, 20, 36, 56, 80, 108]

interface Props {
  /** Sous-ensemble réellement dessiné, une fois les filtres d'affichage appliqués. */
  models: ScoredModel[]
  /** Panel complet de la période d'analyse (avant filtres) : sert de base au calcul des
   * positions (échelle + répulsion anti-chevauchement), pour qu'elles ne bougent jamais quand
   * on filtre ou change l'affichage — seul `models` change alors, jamais `allModels`. */
  allModels: ScoredModel[]
  legend: LegendEntry[]
  tPerf: number
  tAdopt: number
  cfg: Config
  selected: Set<string>
  onSelect: (id: string, additive: boolean) => void
  onOpen: (id: string) => void
  perfLabel: string
  /** Bascule AIDM performance/adoption vs performance/coûts : rendue juste au-dessus du
   * graphique (pas dans la barre de navigation), pour que la séparation entre les deux boutons
   * tombe naturellement à l'aplomb du liseré entre quadrants, sans mesure JS — les deux
   * partagent déjà le même conteneur centré (voir .matrix-toggle, styles.css). */
  onXAxisChange: (v: Config['xAxis']) => void
  /** Signale le centre horizontal réel (coordonnées écran) de la matrice à chaque mesure —
   * App.tsx aligne dessus le titre dans la barre de navigation, qui elle ne partage pas le
   * conteneur centré de la matrice (contrairement à la bascule ci-dessus) et a donc besoin
   * d'une mesure JS pour tomber exactement sur le même axe que le liseré entre quadrants. */
  onCenterChange?: (x: number) => void
}

interface Rect { x: number; y: number; w: number; h: number }
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

/** Échappe le texte inséré tel quel dans un fragment SVG via innerHTML (légende exportée). */
function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Emprise réelle d'un badge de quadrant, centré en (cx, cy) : sert à la fois à le dessiner
 * (QuadrantBadge) et à réserver sa place pour les étiquettes de modèle, sur la même formule. */
function badgeRect(cx: number, cy: number, label: string): Rect {
  const w = label.length * 6.4 + 22
  return { x: cx - w / 2, y: cy - 12, w, h: 22 }
}

/** Tronque un nom trop long sur un mot entier plutôt qu'en plein milieu d'un nombre
 * (ex. "NVIDIA Nemotron 3 Super..." plutôt que "NVIDIA Nemotron 3 Super 1..."). */
function truncateName(name: string, max = 26): string {
  if (name.length <= max) return name
  const cut = name.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut) + '...'
}

interface LabelCandidate {
  x: number; y: number; anchor: 'start' | 'middle' | 'end'; rect: Rect
  ring: number
  dotEdge: { x: number; y: number } // point sur le bord de la bulle, départ du trait de rappel
  labelEdge: { x: number; y: number } // point de l'étiquette le plus proche de la bulle, arrivée du trait
}

/** Position candidate d'étiquette dans une direction et à un anneau de distance donnés autour
 * d'un point (nx, ny) de rayon nr, pour un texte de largeur w/hauteur h. L'ancre suit la
 * composante horizontale de la direction (droite -> start, gauche -> end, vertical -> centré). */
function labelCandidate(
  nx: number, ny: number, nr: number, dir: { dx: number; dy: number }, ring: number, w: number, h: number,
): LabelCandidate {
  const dist = nr + LABEL_RINGS[ring]
  const px = nx + dir.dx * dist
  const py = ny + dir.dy * dist
  const anchor: 'start' | 'middle' | 'end' = dir.dx > 0.3 ? 'start' : dir.dx < -0.3 ? 'end' : 'middle'
  const rectX = anchor === 'start' ? px : anchor === 'end' ? px - w : px - w / 2
  let rectY: number, textY: number
  if (dir.dy < -0.3) { rectY = py - h; textY = py - 2 }
  else if (dir.dy > 0.3) { rectY = py; textY = py + h - 2 }
  else { rectY = py - h / 2; textY = py + 3.4 }
  return {
    x: px, y: textY, anchor, rect: { x: rectX, y: rectY, w, h }, ring,
    dotEdge: { x: nx + dir.dx * (nr + 2), y: ny + dir.dy * (nr + 2) },
    labelEdge: { x: px, y: py },
  }
}

export default function Matrix({
  models, allModels, legend, tPerf, tAdopt, cfg, selected, onSelect, onOpen, perfLabel, onXAxisChange,
  onCenterChange,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 900, h: 620 })
  const [hover, setHover] = useState<{ m: ScoredModel; x: number; y: number } | null>(null)
  const [expanded, setExpanded] = useState(false)

  React.useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpanded(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [expanded])

  React.useEffect(() => {
    if (!wrap.current) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      setSize({ w: Math.max(420, width), h: Math.max(360, height) })
      // le SVG est carré et centré (letterboxé) dans .matrix-wrap via preserveAspectRatio par
      // défaut : son centre horizontal réel — donc celui du liseré entre quadrants — est donc
      // toujours le centre de .matrix-wrap lui-même, quelle que soit sa largeur.
      if (onCenterChange && wrap.current) {
        const r = wrap.current.getBoundingClientRect()
        onCenterChange(r.left + r.width / 2)
      }
    })
    ro.observe(wrap.current)
    return () => ro.disconnect()
  }, [])

  // les quadrants doivent rester carrés même en plein écran (conteneur rectangulaire) :
  // on calibre la matrice sur la plus petite des deux dimensions disponibles.
  const S = Math.min(size.w, size.h)
  const W = S, H = S
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const sx = (v: number) => PAD.l + (v / 100) * iw
  const sy = (v: number) => PAD.t + ih - (v / 100) * ih

  const sizeAccessor = useMemo(() => {
    const get = (m: ScoredModel): number | null => {
      switch (cfg.bubbleSize) {
        // volume total de tokens traités par ce modèle depuis le début des données OpenRouter
        // disponibles (plus de fenêtre glissante à normaliser, computeSeries couvre tout).
        case 'tokens': return m.tokensInPeriod || m.raw.month_tokens || null
        case 'price': return m.variant.price_blended ?? null
        default: return null
      }
    }
    // basé sur le panel complet de la période (allModels), jamais sur ce qui est filtré/visible :
    // le rayon d'une bulle ne doit pas changer selon les filtres, comme sa position.
    const n = Math.max(1, allModels.length)
    const rMax = Math.max(9, Math.min(20, 20 * Math.sqrt(60 / n)))
    const rMin = Math.max(3.5, rMax * 0.3)
    const vals = allModels.map(get).filter((v): v is number => v != null && v > 0)
    if (!vals.length || cfg.bubbleSize === 'none') {
      const flat = Math.max(4.5, Math.min(8, rMax * 0.45))
      return () => flat
    }
    const lo = Math.log10(Math.min(...vals) + 1)
    const hi = Math.log10(Math.max(...vals) + 1)
    return (m: ScoredModel) => {
      const v = get(m)
      if (v == null || v <= 0) return rMin * 0.85
      const t = hi === lo ? 0.5 : (Math.log10(v + 1) - lo) / (hi - lo)
      return rMin + t * (rMax - rMin)
    }
  }, [allModels, cfg.bubbleSize])

  // aplats francs façon AI Decision Matrix de référence : diagonale foncée (NEXT GEN /
  // SAFE BET) contre diagonale claire (BEST IN CLASS / RISING STAR)
  const QUAD_TINT: Record<Quadrant, string> = {
    'NEXT GEN': '#0B3B61',
    'SAFE BET': '#0B3B61',
    'BEST IN CLASS': '#0B6AAE',
    'RISING STAR': '#0B6AAE',
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const m of models) if (m.quadrant) c[m.quadrant] = (c[m.quadrant] ?? 0) + 1
    return c
  }, [models])

  // rectangles de quadrant (séparés par un fin liseré blanc en forme de croix) et position/texte
  // exacts des badges, pour que la zone réservée aux étiquettes colle à ce qui est vraiment
  // dessiné, quels que soient le mode de seuil et la longueur du texte du badge. Mémoïsé sur des
  // primitives stables : sinon un objet neuf à chaque rendu (y compris au survol d'un point)
  // invaliderait inutilement la mémoïsation de `labels` juste en dessous.
  const { quadRects, badgeSpecs } = useMemo(() => {
    const qx = sx(tAdopt), qy = sy(tPerf)
    const rects: Record<Quadrant, { x: number; y: number; w: number; h: number }> = {
      'NEXT GEN': { x: PAD.l, y: PAD.t, w: qx - PAD.l - GAP / 2, h: qy - PAD.t - GAP / 2 },
      'BEST IN CLASS': { x: qx + GAP / 2, y: PAD.t, w: PAD.l + iw - qx - GAP / 2, h: qy - PAD.t - GAP / 2 },
      'RISING STAR': { x: PAD.l, y: qy + GAP / 2, w: qx - PAD.l - GAP / 2, h: PAD.t + ih - qy - GAP / 2 },
      'SAFE BET': { x: qx + GAP / 2, y: qy + GAP / 2, w: PAD.l + iw - qx - GAP / 2, h: PAD.t + ih - qy - GAP / 2 },
    }
    const specs = (['NEXT GEN', 'BEST IN CLASS', 'RISING STAR', 'SAFE BET'] as Quadrant[]).map((q) => ({
      q,
      cx: rects[q].x + rects[q].w / 2,
      cy: q === 'NEXT GEN' || q === 'BEST IN CLASS' ? PAD.t + 20 : PAD.t + ih - 14,
      label: `${q} (${counts[q] ?? 0})`,
    }))
    return { quadRects: rects, badgeSpecs: specs }
  }, [tAdopt, tPerf, W, H, counts])

  // axes purement indicatifs : décollés de la matrice, longs d'un demi-quadrant (coin bas-gauche)
  const AXIS_GAP = 20
  const axisHLen = quadRects['RISING STAR'].w / 2
  const axisVLen = quadRects['RISING STAR'].h / 2

  // calculée sur le panel complet de la période (allModels), jamais sur `models` (le sous-
  // ensemble filtré/visible) : la répulsion anti-chevauchement dépend des voisins présents,
  // donc filtrer AVANT de la calculer ferait bouger des points qui n'ont pourtant pas changé
  // de score — exactement ce qu'on veut éviter. `models` ne sert plus qu'à choisir, une fois
  // ce calcul terminé, lesquels de ces points figés sont effectivement dessinés (juste après).
  const allNodes = useMemo(() => {
    const arr = allModels.map((m) => ({
      m,
      x: sx(m.adopt as number),
      y: sy(m.perf as number),
      r: sizeAccessor(m),
      c: colorFor(m, cfg),
    }))
    // repousse minimale pour éviter les superpositions parfaites
    for (let pass = 0; pass < 42; pass++) {
      let moved = false
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const a = arr[i], b = arr[j]
          const dx = b.x - a.x, dy = b.y - a.y
          const d = Math.hypot(dx, dy)
          const min = a.r + b.r + 1.5
          if (d < min && d > 0.0001) {
            const push = (min - d) / 2
            const ux = dx / d, uy = dy / d
            a.x -= ux * push; a.y -= uy * push
            b.x += ux * push; b.y += uy * push
            moved = true
          } else if (d <= 0.0001) {
            a.x -= 0.7; b.x += 0.7
            moved = true
          }
        }
      }
      if (!moved) break
    }
    for (const n of arr) {
      n.x = Math.max(PAD.l + n.r, Math.min(PAD.l + iw - n.r, n.x))
      n.y = Math.max(PAD.t + n.r, Math.min(PAD.t + ih - n.r, n.y))
      // la répulsion anti-chevauchement ne doit jamais faire déborder un point de son propre
      // quadrant : sinon deux modèles à valeurs quasi identiques, une fois écartés l'un de
      // l'autre, peuvent sembler visuellement rangés dans le mauvais quadrant coloré.
      if (n.m.quadrant) {
        const r = quadRects[n.m.quadrant]
        n.x = Math.max(r.x + n.r, Math.min(r.x + r.w - n.r, n.x))
        n.y = Math.max(r.y + n.r, Math.min(r.y + r.h - n.r, n.y))
        // marge intérieure réservée au badge du quadrant (son nom + son décompte) : aucune
        // bulle n'y entre, pour qu'il n'ait jamais à en recouvrir une (ex. Anthropic sous
        // "BEST IN CLASS"). Re-bornée dans le quadrant juste après, au cas où un quadrant très
        // bas rendrait le badge + sa marge plus grands que le quadrant lui-même.
        const b = badgeSpecs.find((bs) => bs.q === n.m.quadrant)
        if (b) {
          const br = badgeRect(b.cx, b.cy, b.label)
          const margin = 10
          const isTopQuad = n.m.quadrant === 'NEXT GEN' || n.m.quadrant === 'BEST IN CLASS'
          n.y = isTopQuad
            ? Math.min(r.y + r.h - n.r, Math.max(n.y, br.y + br.h + margin + n.r))
            : Math.max(r.y + n.r, Math.min(n.y, br.y - margin - n.r))
        }
      }
    }
    return arr
  }, [allModels, W, H, cfg.bubbleSize, cfg.colorBy, sizeAccessor, quadRects, badgeSpecs])

  // ce que le filtrage/l'affichage a le droit de changer : seulement quels points, parmi ceux
  // déjà positionnés ci-dessus, sont effectivement dessinés — jamais leur position.
  const visibleIds = useMemo(() => new Set(models.map((m) => m.raw.id)), [models])
  const nodes = useMemo(() => allNodes.filter((n) => visibleIds.has(n.m.raw.id)), [allNodes, visibleIds])

  const labels = useMemo(() => {
    if (!cfg.showLabels) return []
    const budget = Math.round((cfg.labelDensity / 100) * nodes.length)
    const ranked = [...nodes].sort((a, b) => {
      const asel = selected.has(a.m.raw.id) ? 1 : 0
      const bsel = selected.has(b.m.raw.id) ? 1 : 0
      if (asel !== bsel) return bsel - asel
      return ((b.m.adopt ?? 0) + (b.m.perf ?? 0)) - ((a.m.adopt ?? 0) + (a.m.perf ?? 0))
    })
    // deux catégories de zones réservées : les zones interdites (badges de quadrant, liseré
    // entre quadrants) qu'une étiquette ne doit jamais traverser, même en dernier recours —
    // sinon elle se retrouve visuellement "coincée" dans l'interstice ou par-dessus un badge —
    // et les zones seulement gênantes (bulles, autres étiquettes déjà posées), tolérables si
    // vraiment aucune position propre n'existe.
    const qx = sx(tAdopt), qy = sy(tPerf)
    const boundaryPad = GAP + 8
    const forbidden: Rect[] = [
      ...badgeSpecs.map((b) => badgeRect(b.cx, b.cy, b.label)),
      { x: qx - boundaryPad / 2, y: PAD.t, w: boundaryPad, h: ih },
      { x: PAD.l, y: qy - boundaryPad / 2, w: iw, h: boundaryPad },
    ]
    const soft: Rect[] = nodes.map((n) => ({ x: n.x - n.r, y: n.y - n.r, w: n.r * 2, h: n.r * 2 }))
    const inBounds = (r: Rect) => r.x > PAD.l - 24 && r.x + r.w < W - 6 && r.y > 8 && r.y + r.h < H - 24
    const hitsAny = (rects: Rect[], r: Rect) => rects.some((p) => hit(p, r))
    const countHits = (rects: Rect[], r: Rect) => rects.filter((p) => hit(p, r)).length
    const out: {
      x: number; y: number; anchor: 'start' | 'middle' | 'end'; text: string; c: string; id: string
      leader: { x1: number; y1: number; x2: number; y2: number } | null
    }[] = []
    for (const n of ranked) {
      const isSel = selected.has(n.m.raw.id)
      if (out.length >= budget && !isSel) continue
      const text = truncateName(n.m.raw.name)
      const w = text.length * 5.35 + 6
      const h = 13
      // l'étiquette pointe vers le centre du quadrant du point, pas dans une direction fixe :
      // un point proche du centre (zone "sûre") garde le choix des 8 directions, au plus proche
      // possible de sa bulle ; un point proche d'un bord (au-delà de SAFE_ZONE) se voit
      // restreint aux seules directions qui pointent vraiment vers l'intérieur — pas juste
      // repriorisées, exclues — sinon son étiquette pousserait encore plus vers ce bord, hors
      // du quadrant ou de la matrice.
      const centerDir = (() => {
        if (!n.m.quadrant) return { dx: 1, dy: 0 }
        const r = quadRects[n.m.quadrant]
        const dx = r.x + r.w / 2 - n.x, dy = r.y + r.h / 2 - n.y
        const len = Math.hypot(dx, dy) || 1
        return { dx: dx / len, dy: dy / len }
      })()
      const SAFE_ZONE = 0.5 // fraction de la demi-largeur/demi-hauteur du quadrant
      const distFrac = (() => {
        if (!n.m.quadrant) return 0
        const r = quadRects[n.m.quadrant]
        return Math.max(
          Math.abs(n.x - (r.x + r.w / 2)) / (r.w / 2 || 1),
          Math.abs(n.y - (r.y + r.h / 2)) / (r.h / 2 || 1),
        )
      })()
      const dirsSorted = [...LABEL_DIRS].sort(
        (a, b) => (b.dx * centerDir.dx + b.dy * centerDir.dy) - (a.dx * centerDir.dx + a.dy * centerDir.dy),
      )
      const inward = dirsSorted.filter((d) => d.dx * centerDir.dx + d.dy * centerDir.dy > 0.15)
      const dirsForNode = distFrac > SAFE_ZONE && inward.length ? inward : dirsSorted
      // recherche par anneaux de distance croissante : dans un amas dense, aucune des 8
      // directions au plus près de la bulle n'a de place propre, on autorise alors
      // l'étiquette à s'éloigner (avec un trait de rappel) plutôt que de la chevaucher.
      const byRing = LABEL_RINGS.map((_, ring) =>
        dirsForNode.map((dir) => labelCandidate(n.x, n.y, n.r, dir, ring, w, h))
          .filter((c) => inBounds(c.rect) && !hitsAny(forbidden, c.rect)))
      const forbiddenFree = byRing.flat()
      let chosen = forbiddenFree.find((c) => !hitsAny(soft, c.rect))
      if (!chosen && forbiddenFree.length) {
        // aucune position n'est totalement libre : on minimise chevauchements ET distance à la
        // bulle ensemble, pas les chevauchements seuls — sinon un anneau lointain mais vide
        // gagnait systématiquement face à un anneau proche avec ne serait-ce qu'un léger
        // chevauchement, poussant des étiquettes bien plus loin que nécessaire de leur bulle.
        chosen = forbiddenFree[0]
        let bestScore = countHits(soft, chosen.rect) * 3 + chosen.ring
        for (const c of forbiddenFree) {
          const score = countHits(soft, c.rect) * 3 + c.ring
          if (score < bestScore) { bestScore = score; chosen = c }
        }
      }
      // aucune direction, à aucun anneau, ne respecte les zones interdites (cas extrême,
      // très rare) : on élargit aux 8 directions (dirsForNode peut être restreint aux
      // directions "vers l'intérieur" seulement) et on retombe sur la moins mauvaise plutôt
      // que de sauter l'étiquette.
      if (!chosen) {
        const all = LABEL_RINGS.flatMap((_, ring) => dirsSorted.map((dir) => labelCandidate(n.x, n.y, n.r, dir, ring, w, h)))
        const inB = all.filter((c) => inBounds(c.rect))
        const pool = inB.length ? inB : all
        chosen = pool[0]
        let bestScore = countHits(forbidden, chosen.rect) * 100 + countHits(soft, chosen.rect) * 3 + chosen.ring
        for (const c of pool) {
          const score = countHits(forbidden, c.rect) * 100 + countHits(soft, c.rect) * 3 + c.ring
          if (score < bestScore) { bestScore = score; chosen = c }
        }
      }
      soft.push(chosen.rect)
      const c = isSel ? '#ffffff' : 'rgba(255,255,255,0.8)'
      out.push({
        x: chosen.x, y: chosen.y, anchor: chosen.anchor, text, c, id: n.m.raw.id,
        leader: chosen.ring > 0 ? { x1: chosen.dotEdge.x, y1: chosen.dotEdge.y, x2: chosen.labelEdge.x, y2: chosen.labelEdge.y } : null,
      })
    }
    return out
  }, [nodes, cfg.showLabels, cfg.labelDensity, selected, W, H, badgeSpecs, tAdopt, tPerf])

  // libellés d'axes réduits à l'essentiel : le prix reste le seul cas où la direction doit être
  // précisée, puisqu'elle est contre-intuitive (le moins cher va à droite, pas le plus cher).
  const xAxisTitle = cfg.xAxis === 'price' ? 'Prix, décroissant vers la droite' : 'Adoption'

  // export vectoriel : résolution illisiblement limitée en PNG, alors que le SVG reste net à
  // n'importe quel zoom ou format d'impression, et se réutilise tel quel dans une diapositive
  function exportSvg() {
    const svg = svgRef.current
    if (!svg) return
    const NS = 'http://www.w3.org/2000/svg'
    const clone = svg.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', NS)

    // légende éditeur en tête d'image, uniquement les éditeurs affichés, repliée sur plusieurs
    // lignes si besoin pour tenir dans la largeur
    let legendHeight = 0
    let legendMarkup = ''
    if (legend.length) {
      const padX = 16, rowH = 20, gapX = 16, dotR = 4
      let x = padX, y = 14, rows = 1
      const items: string[] = []
      for (const { name: creator, color } of legend) {
        const label = creator.length > 22 ? creator.slice(0, 21) + '…' : creator
        const itemW = label.length * 5.6 + dotR * 2 + 8
        if (x + itemW > W - padX && x > padX) { x = padX; y += rowH; rows++ }
        items.push(
          `<circle cx="${x + dotR}" cy="${y}" r="${dotR}" fill="${color}"/>` +
          `<text x="${x + dotR * 2 + 6}" y="${y + 3.5}" font-size="10.5" fill="#45677d">${escapeXml(label)}</text>`,
        )
        x += itemW + gapX
      }
      legendHeight = rows * rowH + 10
      legendMarkup = items.join('')
    }

    const totalH = H + legendHeight
    clone.setAttribute('width', String(W))
    clone.setAttribute('height', String(totalH))
    clone.setAttribute('viewBox', `0 0 ${W} ${totalH}`)

    const style = document.createElementNS(NS, 'style')
    style.textContent = `text{font-family:-apple-system,'Inter','Segoe UI',sans-serif}
      .q-label{font-size:11px;font-weight:700;letter-spacing:.11em}
      .axis-title{font-size:11.5px;font-weight:660;letter-spacing:.06em;text-transform:uppercase}
      .node-label{font-size:9.8px;font-weight:600}
      .node.dim{opacity:.16}
      .node.hl circle{stroke-width:2.5}`
    clone.insertBefore(style, clone.firstChild)
    const bg = document.createElementNS(NS, 'rect')
    bg.setAttribute('width', String(W)); bg.setAttribute('height', String(totalH)); bg.setAttribute('fill', '#fbfcfe')
    clone.insertBefore(bg, style.nextSibling)

    if (legendHeight > 0) {
      // décale tout le contenu déjà présent (hors style et fond, déjà en place) sous la légende
      const shifted = document.createElementNS(NS, 'g')
      shifted.setAttribute('transform', `translate(0, ${legendHeight})`)
      while (clone.childNodes.length > 2) shifted.appendChild(clone.childNodes[2])
      clone.appendChild(shifted)
      const legendGroup = document.createElementNS(NS, 'g')
      legendGroup.innerHTML = legendMarkup
      clone.appendChild(legendGroup)
    }

    const xml = new XMLSerializer().serializeToString(clone)
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'ai-decision-matrix.svg'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="matrix-block">
    {/* hauteur réservée fixe (2 lignes), remplie ou non : sinon le nombre de lignes de légende
        (0 en couleur uniforme, jusqu'à plusieurs en éditeur) ferait varier la place restante
        pour la matrice, et donc sa taille. Volontairement bornée à la largeur de la matrice
        (pas de .main entier) : au-dessus des tuiles, une légende pleine largeur détonnait. */}
    <div className="legend dots">
      {legend.map((l, i) => (
        <React.Fragment key={l.name}>
          {/* démarcation visuelle avant l'entrée "hors Chine" : seulement si un groupe chinois
              la précède réellement (i > 0) — sinon (zone "Reste du monde" seule, aucun éditeur
              chinois visible) elle se retrouverait seule avec un trait devant elle sans raison. */}
          {i > 0 && l.group === 'other' && (
            <span className="legend-sep" aria-hidden="true" />
          )}
          <span><i style={{ background: l.color }} />{l.name}</span>
        </React.Fragment>
      ))}
    </div>
    <div className="matrix-toggle" title="Choisir ce qui est représenté en abscisse">
      {([
        { v: 'adoption', l: 'AIDM performance / adoption' },
        { v: 'price', l: 'AIDM performance / coûts' },
      ] as { v: Config['xAxis']; l: string }[]).map((t) => (
        <button key={t.v} className="xaxis-btn" data-on={cfg.xAxis === t.v} onClick={() => onXAxisChange(t.v)}>
          {t.l}
        </button>
      ))}
    </div>
    {expanded && <div className="drawer-backdrop" style={{ zIndex: 290 }} onClick={() => setExpanded(false)} />}
    <div className={`matrix-wrap${expanded ? ' expanded' : ''}`} ref={wrap}>
      <button className="icon-btn" title={expanded ? 'Réduire (Échap)' : 'Agrandir la matrice'}
        onClick={() => setExpanded((v) => !v)} style={{ position: 'absolute', bottom: 14, right: 52, zIndex: 10 }}>
        <Icon name={expanded ? 'collapse' : 'expand'} size={14} />
      </button>
      <button className="icon-btn" title="Exporter en SVG" onClick={exportSvg}
        style={{ position: 'absolute', bottom: 14, right: 14, zIndex: 10 }}>
        <Icon name="download" size={13} />
      </button>

      <svg ref={svgRef} className="matrix-svg" viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label="AI Decision Matrix des modèles d'IA chinois">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5"
            orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill="#0b2233" />
          </marker>
        </defs>

        {/* fonds de quadrants, séparés par un fin liseré blanc */}
        <g>
          {(Object.keys(quadRects) as Quadrant[]).map((q) => {
            const r = quadRects[q]
            return <rect key={q} x={r.x} y={r.y} width={r.w} height={r.h} rx="14" fill={QUAD_TINT[q]} />
          })}
        </g>

        {/* axes, purement indicatifs : décollés de la matrice, longs d'un demi-quadrant */}
        <g stroke="#0b2233" strokeWidth="1.4" strokeLinecap="round">
          <line x1={PAD.l} y1={PAD.t + ih + AXIS_GAP} x2={PAD.l + axisHLen} y2={PAD.t + ih + AXIS_GAP}
            markerEnd="url(#arrow)" />
          <line x1={PAD.l - AXIS_GAP} y1={PAD.t + ih} x2={PAD.l - AXIS_GAP} y2={PAD.t + ih - axisVLen}
            markerEnd="url(#arrow)" />
        </g>

        {/* titres d'axes */}
        <text className="axis-title" x={PAD.l + iw / 2} y={H - 16} textAnchor="middle" fill="#024059">
          {xAxisTitle}
        </text>
        <text className="axis-title" x={32} y={PAD.t + ih / 2} textAnchor="middle" fill="#024059"
          transform={`rotate(-90 32 ${PAD.t + ih / 2})`}>
          Performance
        </text>

        {/* points */}
        <g>
          {nodes.map((n) => {
            const isSel = selected.has(n.m.raw.id)
            const dim = selected.size > 0 && !isSel
            return (
              <g key={n.m.raw.id} className={`node${dim ? ' dim' : ''}${isSel ? ' hl' : ''}`}
                style={{ cursor: 'pointer' }}
                onMouseEnter={(e) => setHover({ m: n.m, x: e.clientX, y: e.clientY })}
                onMouseMove={(e) => setHover({ m: n.m, x: e.clientX, y: e.clientY })}
                onMouseLeave={() => setHover(null)}
                onClick={(e) => onSelect(n.m.raw.id, e.shiftKey || e.metaKey || e.ctrlKey)}
                onDoubleClick={() => onOpen(n.m.raw.id)}>
                <circle cx={n.x} cy={n.y} r={n.r} fill={n.c} fillOpacity={isSel ? 0.95 : 0.85}
                  stroke="#fff" strokeWidth={isSel ? 2.5 : 1.5} />
                {n.m.perfEstimated && (
                  <circle cx={n.x} cy={n.y} r={n.r + 3} fill="none" stroke={n.c} strokeOpacity="0.5"
                    strokeWidth="1" strokeDasharray="2 2.5" />
                )}
              </g>
            )
          })}
        </g>

        {/* badges de quadrant, en pilule blanche — dessinés après les points : sinon une bulle
            positionnée sous un badge (ça arrive, ex. Anthropic sous "BEST IN CLASS") le
            recouvrait et rendait le texte illisible. Un badge reste toujours entièrement
            lisible, quitte à recouvrir une bulle plutôt que l'inverse. `pointerEvents="none"` :
            un badge est un pur repère visuel, il ne doit jamais intercepter le clic/survol
            d'une bulle en dessous. */}
        <g pointerEvents="none">
          {badgeSpecs.map((b) => (
            <QuadrantBadge key={b.q} label={b.label} cx={b.cx} y={b.cy} color={QUADRANT_META[b.q].color} />
          ))}
        </g>

        {/* traits de rappel : uniquement pour les étiquettes écartées de leur bulle faute de
            place libre à proximité immédiate (amas denses) */}
        <g pointerEvents="none">
          {labels.filter((l) => l.leader).map((l) => (
            <line key={`ldr-${l.id}`} x1={l.leader!.x1} y1={l.leader!.y1} x2={l.leader!.x2} y2={l.leader!.y2}
              stroke={l.c} strokeOpacity="0.55" strokeWidth="1" />
          ))}
        </g>

        {/* étiquettes */}
        <g pointerEvents="none">
          {labels.map((l) => (
            <text key={l.id} className="node-label" x={l.x} y={l.y} textAnchor={l.anchor} fill={l.c}>
              {l.text}
            </text>
          ))}
        </g>
      </svg>

      {hover && <Tip m={hover.m} x={hover.x} y={hover.y} cfg={cfg} perfLabel={perfLabel} />}
    </div>
    </div>
  )
}

function QuadrantBadge({ label, cx, y, color }: { label: string; cx: number; y: number; color: string }) {
  const r = badgeRect(cx, y, label)
  return (
    <g>
      <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={11} fill="#fff" stroke="rgba(2,64,89,0.14)" />
      <text x={cx} y={y + 4} textAnchor="middle" className="q-label" fill={color}>{label}</text>
    </g>
  )
}

function Tip({ m, x, y, cfg, perfLabel }: { m: ScoredModel; x: number; y: number; cfg: Config; perfLabel: string }) {
  const meta = xAxisMeta(cfg)
  const flip = x > window.innerWidth - 350
  const flipY = y > window.innerHeight - 250
  const v = m.raw.variants[0]
  return (
    <div className="tip" style={{
      left: flip ? undefined : x + 16, right: flip ? window.innerWidth - x + 16 : undefined,
      top: flipY ? undefined : y + 14, bottom: flipY ? window.innerHeight - y + 14 : undefined,
    }}>
      <div className="tip-title">{m.raw.name}</div>
      <div className="tip-sub">
        {m.raw.creator}, {frDate(m.raw.release_date)}
        {m.quadrant && (
          <>, <span style={{ color: QUADRANT_META[m.quadrant].color, fontWeight: 650 }}>{m.quadrant}</span></>
        )}
      </div>
      <dl className="tip-grid">
        <dt>{perfLabel}</dt>
        <dd>{fmtNum(m.perfRaw)}{m.perfEstimated ? ' *' : ''}</dd>
        <dt>{meta.label}</dt>
        <dd>{formatAxisValue(m.adoptRaw, meta)}</dd>
        <dt style={{ paddingTop: 6, borderTop: '1px solid rgba(2,64,89,.07)' }}>Intelligence</dt>
        <dd style={{ paddingTop: 6, borderTop: '1px solid rgba(2,64,89,.07)' }}>{fmtNum(m.variant.intelligence)}</dd>
        <dt>Agentique</dt>
        <dd style={{ color: m.variant.agentic == null ? 'var(--aib-coral)' : undefined }}>
          {m.variant.agentic == null ? 'manquant' : fmtNum(m.variant.agentic)}
        </dd>
        <dt>Code</dt>
        <dd>{fmtNum(m.variant.coding)}</dd>
        <dt>Variante</dt>
        <dd style={{ fontSize: 10.5 }}>{m.variant.label}</dd>
        <dt>Prix ($/Mtok 3:1)</dt>
        <dd>{v.price_blended == null ? 'n.d.' : '$' + fmtNum(m.variant.price_blended, 2)}</dd>
        {m.raw.or.slug && (<><dt>OpenRouter</dt><dd style={{ fontSize: 10, fontWeight: 500 }}>{m.raw.or.slug}</dd></>)}
      </dl>
      <div className="hint" style={{ marginTop: 9 }}>
        {m.perfEstimated && '* index estimé par régression. '}
        Cliquez pour isoler, double-cliquez pour la fiche détaillée
      </div>
    </div>
  )
}
