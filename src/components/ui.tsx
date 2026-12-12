import { AlertTriangle, Check, Info, Minus, Plus, X } from 'lucide-react'
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { clamp } from '../domain/utils'

interface NumberFieldProps {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
  help?: string
  disabled?: boolean
  id?: string
  ariaLabel?: string
}

export function NumberField({
  label,
  value,
  onChange,
  min = -99,
  max = 99,
  step = 1,
  suffix,
  help,
  disabled = false,
  id,
  ariaLabel,
}: NumberFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const accessibleName = ariaLabel ?? label
  const [draftState, setDraftState] = useState(String(value))
  const [focused, setFocused] = useState(false)
  const draft = focused ? draftState : String(value)

  const commit = (raw: string) => {
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return
    onChange(clamp(parsed, min, max))
  }

  const nudge = (direction: number) => {
    const next = clamp(value + direction * step, min, max)
    onChange(next)
    setDraftState(String(next))
  }

  return (
    <div className="field">
      <label className="field-label" htmlFor={inputId}>
        <span className="label-main">{label}</span>
        {suffix ? <span>{suffix}</span> : null}
      </label>
      <div className="stepper">
        <button
          type="button"
          className="stepper-button"
          onClick={() => nudge(-1)}
          disabled={disabled || value <= min}
          aria-label={`Decrease ${accessibleName}`}
        >
          <Minus />
        </button>
        <input
          id={inputId}
          className="input"
          type="number"
          inputMode="decimal"
          value={draft}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          aria-label={accessibleName}
          onFocus={() => {
            setFocused(true)
            setDraftState(String(value))
          }}
          onBlur={() => {
            setFocused(false)
            commit(draft)
            setDraftState(String(clamp(Number(draft), min, max)))
          }}
          onChange={(event) => {
            const raw = event.target.value
            setDraftState(raw)
            if (raw !== '' && raw !== '-') commit(raw)
          }}
        />
        <button
          type="button"
          className="stepper-button"
          onClick={() => nudge(1)}
          disabled={disabled || value >= max}
          aria-label={`Increase ${accessibleName}`}
        >
          <Plus />
        </button>
      </div>
      {help ? <p className="field-help">{help}</p> : null}
    </div>
  )
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  help?: string
  children: ReactNode
}

export function SelectField({ label, help, children, id, ...props }: SelectFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  return (
    <div className="field">
      <label className="field-label" htmlFor={inputId}>
        <span className="label-main">{label}</span>
      </label>
      <select id={inputId} className="select" {...props}>
        {children}
      </select>
      {help ? <p className="field-help">{help}</p> : null}
    </div>
  )
}

interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  description?: string
  disabled?: boolean
}

export function Toggle({ checked, onChange, label, description, disabled }: ToggleProps) {
  return (
    <label className="toggle">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <strong>{label}</strong>
        {description ? <small>{description}</small> : null}
      </span>
    </label>
  )
}

interface BadgeProps {
  children: ReactNode
  tone?: 'default' | 'gold' | 'red' | 'green' | 'ivory'
}

export function Badge({ children, tone = 'default' }: BadgeProps) {
  return <span className={`badge ${tone === 'default' ? '' : tone}`}>{children}</span>
}

interface NoticeProps {
  tone?: 'info' | 'warning' | 'danger' | 'success'
  title?: string
  children: ReactNode
  onDismiss?: () => void
}

export function Notice({ tone = 'info', title, children, onDismiss }: NoticeProps) {
  const Icon =
    tone === 'danger' || tone === 'warning' ? AlertTriangle : tone === 'success' ? Check : Info
  return (
    <div className={`notice ${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon />
      <div>
        {title ? <strong>{title}</strong> : null}
        {title ? <div>{children}</div> : <>{children}</>}
      </div>
      {onDismiss ? (
        <button type="button" className="notice-close" onClick={onDismiss} aria-label="Dismiss">
          <X size={14} />
        </button>
      ) : null}
    </div>
  )
}

interface StatProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  tone?: 'default' | 'gold' | 'red' | 'ivory' | 'green' | 'positive'
  wide?: boolean
}

export function Stat({ label, value, hint, tone = 'default', wide }: StatProps) {
  return (
    <div className={`stat ${tone === 'default' ? '' : tone} ${wide ? 'wide' : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {hint ? <div className="stat-hint">{hint}</div> : null}
    </div>
  )
}

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
}

export function EmptyState({ icon, title, children, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      {icon}
      <strong>{title}</strong>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  )
}

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'default' | 'small'
  icon?: ReactNode
}

export function ActionButton({
  variant = 'default',
  size = 'default',
  icon,
  children,
  className = '',
  ...props
}: ActionButtonProps) {
  return (
    <button
      type="button"
      className={`button ${variant === 'default' ? '' : variant} ${
        size === 'small' ? 'small' : ''
      } ${className}`.trim()}
      {...props}
    >
      {icon}
      {children}
    </button>
  )
}

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}

export function Modal({ open, onClose, title, description, children, footer, wide }: ModalProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const previouslyFocused = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    previouslyFocused.current = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 20)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current()
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previouslyFocused.current?.focus()
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className={`modal ${wide ? 'wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={dialogRef}
      >
        <div className="modal-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <button
            type="button"
            className="button ghost icon small"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}

export function SectionHeading({
  kicker,
  title,
  hint,
  actions,
}: {
  kicker?: string
  title: string
  hint?: string
  actions?: ReactNode
}) {
  return (
    <div className="panel-header">
      <div>
        {kicker ? <span className="panel-kicker">{kicker}</span> : null}
        <h2 className="panel-title">{title}</h2>
        {hint ? <p className="panel-hint">{hint}</p> : null}
      </div>
      {actions ? <div className="row">{actions}</div> : null}
    </div>
  )
}

export function NumberInput({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  suffix,
  help,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  suffix?: string
  help?: string
}) {
  const id = useId()
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        <span className="label-main">{label}</span>
        {suffix ? <span>{suffix}</span> : null}
      </label>
      <input
        id={id}
        className="range"
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
      />
      <div className="range-labels">
        <span>
          {min}
          {suffix}
        </span>
        <span>
          {Math.round(value)}
          {suffix}
        </span>
        <span>
          {max}
          {suffix}
        </span>
      </div>
      {help ? <p className="field-help">{help}</p> : null}
    </div>
  )
}

export function TextInput({
  label,
  value,
  onChange,
  placeholder,
  help,
  type = 'text',
  ...props
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  help?: string
  type?: string
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
  const id = useId()
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        <span className="label-main">{label}</span>
      </label>
      <input
        id={id}
        className="input"
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
      {help ? <p className="field-help">{help}</p> : null}
    </div>
  )
}
