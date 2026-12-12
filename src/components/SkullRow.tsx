import { SkullIcon } from './SkullIcon'

interface SkullRowProps {
  red: number
  white: number
  green: number
  title?: string
  size?: number
  showEmpty?: boolean
}

function SkullGroup({
  variant,
  count,
  label,
  size,
}: {
  variant: 'red' | 'white' | 'green'
  count: number
  label: string
  size: number
}) {
  const safe = Math.max(0, Math.trunc(count))
  return (
    <div className="skull-group" role="group" aria-label={`${label}: ${safe}`}>
      <div className="skull-group-label">
        {label}
        <strong>{safe}</strong>
      </div>
      <div className="skull-icons" aria-hidden="true">
        {safe === 0 ? <span className="skull-empty">None</span> : null}
        {Array.from({ length: Math.min(safe, 40) }, (_, index) => (
          <SkullIcon key={`${variant}-${index}`} variant={variant} size={size} />
        ))}
      </div>
    </div>
  )
}

export function SkullRow({ red, white, green, title, size = 22 }: SkullRowProps) {
  return (
    <div className="skull-panel">
      {title ? (
        <div className="skull-panel-header">
          <span className="skull-panel-title">{title}</span>
          {green > 0 ? (
            <span className="skull-total">
              <SkullIcon variant="green" size={14} />
              <strong>{green}</strong> lost
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="skull-groups">
        <SkullGroup variant="red" count={red} label="Red" size={size} />
        <SkullGroup variant="white" count={white} label="White" size={size} />
        {green > 0 || title ? (
          <SkullGroup variant="green" count={green} label="Green / lost" size={size} />
        ) : null}
      </div>
    </div>
  )
}
