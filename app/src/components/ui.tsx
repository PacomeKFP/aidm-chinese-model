import React, { useState } from 'react'
import { createPortal } from 'react-dom'

export function Icon({ name, size = 15 }: { name: string; size?: number }) {
  const p: Record<string, React.ReactNode> = {
    chevron: <path d="M6 3.5L10.5 8L6 12.5" />,
    close: <path d="M4 4l8 8M12 4l-8 8" />,
    download: <path d="M8 2v8m0 0l3-3m-3 3L5 7M2.5 12.5h11" />,
    reset: <path d="M2.5 8a5.5 5.5 0 109-4.2M12.5 2v3.2H9.3" />,
    search: <><circle cx="7" cy="7" r="4.2" /><path d="M10.2 10.2L13.5 13.5" /></>,
    matrix: <><path d="M2.5 13.5V2.5M2.5 13.5h11" /><circle cx="6" cy="9" r="1.4" /><circle cx="10.5" cy="5" r="1.4" /></>,
    table: <><rect x="2.5" y="3" width="11" height="10" rx="1.5" /><path d="M2.5 6.5h11M6.5 6.5v6.5" /></>,
    trend: <path d="M2.5 11L6 7l2.5 2L13 3.5" />,
    audit: <><circle cx="7.2" cy="7.2" r="4.4" /><path d="M10.5 10.5l3 3M7.2 5.2v2.4" /></>,
    info: <><circle cx="8" cy="8" r="6" /><path d="M8 7.2v4M8 5.1v.1" /></>,
    filter: <path d="M2.5 4h11M4.5 8h7M6.5 12h3" />,
    pin: <path d="M8 2v6m0 0l-3 3.5h6L8 8zM8 11.5V14" />,
    camera: <><rect x="2" y="4.5" width="12" height="8.5" rx="2" /><circle cx="8" cy="8.7" r="2.2" /><path d="M6 4.5l1-1.5h2l1 1.5" /></>,
    layers: <path d="M8 2.5l5.5 3-5.5 3-5.5-3zM2.5 9l5.5 3 5.5-3" />,
    expand: <path d="M2.5 6V2.5H6M10 2.5H13.5V6M13.5 10V13.5H10M6 13.5H2.5V10" />,
    collapse: <path d="M6 2.5V6H2.5M10 6H13.5V2.5M13.5 10V6M2.5 10H6V13.5M10 13.5V10H13.5" />,
  }
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {p[name]}
    </svg>
  )
}

export function Section({
  title, badge, children, defaultOpen = false, icon,
}: { title: string; badge?: string; children: React.ReactNode; defaultOpen?: boolean; icon?: string }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="sec">
      <button className="sec-head" data-open={open} onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="chev"><Icon name="chevron" size={13} /></span>
        {icon && <span style={{ color: 'var(--aib-blue-mid)' }}><Icon name={icon} size={14} /></span>}
        <h3>{title}</h3>
        {badge && <span className="badge">{badge}</span>}
      </button>
      {open && <div className="sec-body">{children}</div>}
    </div>
  )
}

export function Field({
  label, hint, help, children,
}: { label: string; hint?: string; help?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label>{label}{help && <Help text={help} />}</label>
      {children}
      {hint && <div className="hint">{hint}</div>}
    </div>
  )
}

export function Slider({
  label, value, min, max, step = 1, onChange, format, help,
}: {
  label?: string; value: number; min: number; max: number; step?: number
  onChange: (v: number) => void; format?: (v: number) => string; help?: string
}) {
  return (
    <div className="field">
      {label && <label>{label}{help && <Help text={help} />}</label>}
      <div className="slider-row">
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={(e) => onChange(Number(e.target.value))} />
        <span className="slider-val">{format ? format(value) : value}</span>
      </div>
    </div>
  )
}

export function Switch({
  label, on, onChange, help,
}: { label: string; on: boolean; onChange: (v: boolean) => void; help?: string }) {
  return (
    <div className="switch">
      <span>{label}{help && <Help text={help} />}</span>
      <button className="toggle" data-on={on} onClick={() => onChange(!on)}
        role="switch" aria-checked={on} aria-label={label} />
    </div>
  )
}

export function Seg<T extends string>({
  value, options, onChange,
}: { value: T; options: { v: T; l: string; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" style={{ width: '100%' }}>
      {options.map((o) => (
        <button key={o.v} data-on={value === o.v} onClick={() => onChange(o.v)} style={{ flex: 1 }}
          title={o.hint}>
          {o.l}
        </button>
      ))}
    </div>
  )
}

export function Chips({
  options, selected, onToggle, colors,
}: {
  options: string[]; selected: string[]; onToggle: (v: string) => void
  colors?: Record<string, string>
}) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o} className="chip" data-on={selected.includes(o)} onClick={() => onToggle(o)}>
          {colors && <span className="dot" style={{ background: colors[o] ?? '#94A3B8' }} />}
          {o}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------------------
   Picker : liste déroulante maison.
   Chaque option porte une aide qui s'affiche au survol, dans le pied du menu.
   ----------------------------------------------------------------------------- */

export interface PickerOption<T extends string> {
  v: T
  l: string
  hint?: string
  group?: string
}

/**
 * Le menu est rendu par portail sur le corps de page, en position fixe.
 * Sans cela il resterait prisonnier de la carte qui le contient : les cartes en
 * verre dépoli créent un contexte d'empilement par leur backdrop-filter, et la
 * colonne de réglages rogne tout débordement. Le menu passerait alors derrière
 * les blocs suivants ou serait coupé.
 */
export function Picker<T extends string>({
  value, options, onChange, placeholder,
}: {
  value: T
  options: PickerOption<T>[]
  onChange: (v: T) => void
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState<T | null>(null)
  const box = React.useRef<HTMLDivElement>(null)
  const menu = React.useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxH: number } | null>(null)
  const [flyout, setFlyout] = useState<{ left: number; top: number; width: number; side: 'right' | 'left' } | null>(null)

  const place = React.useCallback(() => {
    const el = box.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const margin = 10
    const below = window.innerHeight - r.bottom - margin
    const above = r.top - margin
    const wanted = 340
    const openUp = below < Math.min(wanted, 220) && above > below
    const maxH = Math.max(150, Math.min(wanted, openUp ? above : below))
    // le menu peut déborder du bouton vers la droite pour ne pas tronquer les libellés
    const width = Math.min(Math.max(r.width, 268), window.innerWidth - 16)
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8))
    const top = openUp ? r.top - 6 - maxH : r.bottom + 6
    setPos({ left, top, width, maxH })
    // la description de l'option survolée s'affiche à côté du menu, jamais dedans : plus
    // visible qu'un texte tassé sous la liste (retour terrain : pas assez lisible en place).
    const flyoutW = 240
    const roomRight = window.innerWidth - (left + width) - 16
    const side: 'right' | 'left' = roomRight >= flyoutW ? 'right' : 'left'
    setFlyout({
      left: side === 'right' ? left + width + 8 : Math.max(8, left - flyoutW - 8),
      top: Math.max(8, Math.min(top, window.innerHeight - 16)),
      width: flyoutW,
      side,
    })
  }, [])

  React.useLayoutEffect(() => {
    if (!open) { setPos(null); setFlyout(null); return }
    place()
  }, [open, place])

  React.useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node
      if (box.current?.contains(t)) return
      if (menu.current?.contains(t)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    // un défilement dans la colonne de réglages doit suivre le bouton
    const onScroll = () => place()
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [open, place])

  const current = options.find((o) => o.v === value)
  const shown = hovered ? options.find((o) => o.v === hovered) : current
  const groups: { name: string | undefined; items: PickerOption<T>[] }[] = []
  for (const o of options) {
    const last = groups[groups.length - 1]
    if (last && last.name === o.group) last.items.push(o)
    else groups.push({ name: o.group, items: [o] })
  }

  return (
    <div className="picker" ref={box}>
      <button className="picker-btn" data-open={open} onClick={() => setOpen(!open)}
        aria-haspopup="listbox" aria-expanded={open}>
        <span className="trunc">{current ? current.l : placeholder ?? 'Choisir'}</span>
        <span className="picker-chev"><Icon name="chevron" size={12} /></span>
      </button>

      {open && pos && createPortal(
        <div className="picker-menu" ref={menu} role="listbox"
          style={{ left: pos.left, top: pos.top, width: pos.width, maxHeight: pos.maxH }}
          onMouseLeave={() => setHovered(null)}>
          <div className="picker-list" style={{ maxHeight: pos.maxH }}>
            {groups.map((g, gi) => (
              <React.Fragment key={gi}>
                {g.name && <div className="picker-group">{g.name}</div>}
                {g.items.map((o) => (
                  <button key={o.v} role="option" aria-selected={o.v === value}
                    className="picker-opt" data-on={o.v === value}
                    onMouseEnter={() => setHovered(o.v)}
                    onClick={() => { onChange(o.v); setOpen(false); setHovered(null) }}>
                    <span className="picker-tick">{o.v === value ? <Check /> : null}</span>
                    <span className="trunc">{o.l}</span>
                  </button>
                ))}
              </React.Fragment>
            ))}
          </div>
        </div>,
        document.body,
      )}

      {open && flyout && shown?.hint && createPortal(
        <div className={`picker-help-flyout side-${flyout.side}`}
          style={{ left: flyout.left, top: flyout.top, width: flyout.width }}>
          <b>{shown.l}</b>
          {shown.hint}
        </div>,
        document.body,
      )}
    </div>
  )
}

function Check() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round"><path d="M2 6.4l2.6 2.6L10 3.2" /></svg>
  )
}

/**
 * Petite bulle d'aide déclenchée au survol, pour documenter un réglage.
 * Rendue par portail sur <body>, comme Picker : sans ça, elle serait rognée par le
 * panneau de réglages (`overflow-x: hidden`) dès qu'un champ est proche du bord.
 */
export function Help({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const ref = React.useRef<HTMLSpanElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number; flip: boolean } | null>(null)

  const place = React.useCallback(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const width = 250
    const left = Math.max(8, Math.min(r.left + r.width / 2 - width / 2, window.innerWidth - width - 8))
    const flip = r.top < 110
    setPos({ left, top: flip ? r.bottom + 8 : r.top - 8, flip })
  }, [])

  React.useEffect(() => {
    if (!open) return
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open, place])

  return (
    <span className="help" ref={ref} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <Icon name="info" size={12} />
      {open && pos && createPortal(
        <span className="help-pop" data-flip={pos.flip} style={{ left: pos.left, top: pos.top }}>
          {text}
        </span>,
        document.body,
      )}
    </span>
  )
}
