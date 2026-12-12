interface SkullIconProps {
  variant: 'red' | 'white' | 'green'
  size?: number
  label?: string
  className?: string
}

export function SkullIcon({ variant, size = 22, label, className = '' }: SkullIconProps) {
  const colorClass = variant === 'red' ? 'red' : variant === 'green' ? 'green' : 'white'
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`skull-icon ${colorClass} ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path
        d="M32 4.8c-13.4 0-22.2 9-22.2 21.3 0 7.8 3.3 13.4 8.9 16.7v6.4c0 4.4 3.2 7.1 7.4 7.1h1.6v-6.2c0-1.2 1-2.2 2.2-2.2s2.2 1 2.2 2.2v6.2h4.5v-6.2c0-1.2 1-2.2 2.2-2.2s2.2 1 2.2 2.2v6.2h1.6c4.2 0 7.4-2.7 7.4-7.1v-6.4c5.6-3.3 8.9-8.9 8.9-16.7C54.2 13.8 45.4 4.8 32 4.8Z"
        fill="currentColor"
        stroke="#5b4327"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M20.1 25.4c0-4 2.6-6.7 6.2-6.7s6.2 2.7 6.2 6.7c0 3.8-2.5 6.7-6.2 6.7s-6.2-2.9-6.2-6.7Zm11.4 0c0-2.1-.9-3.5-2.5-3.9 1.1.8 1.6 2.2 1.6 3.9 0 1.8-.6 3.2-1.8 4 1.9-.2 2.7-1.7 2.7-4Z"
        fill="#10130e"
      />
      <path
        d="M31.4 25.4c0-4 2.6-6.7 6.2-6.7s6.2 2.7 6.2 6.7c0 3.8-2.5 6.7-6.2 6.7s-6.2-2.9-6.2-6.7Zm11.4 0c0-2.1-.9-3.5-2.5-3.9 1.1.8 1.6 2.2 1.6 3.9 0 1.8-.6 3.2-1.8 4 1.9-.2 2.7-1.7 2.7-4Z"
        fill="#10130e"
      />
      <path d="m32 33.5-3.2 6.5h6.4L32 33.5Z" fill="#10130e" />
      <path
        d="M22.2 44.1h19.6v2.1H22.2v-2.1Zm1.8 4.3h3v5.1h-3v-5.1Zm6.1 0h3v5.1h-3v-5.1Zm6.2 0h3v5.1h-3v-5.1Z"
        fill="#10130e"
        opacity=".9"
      />
      <path
        d="M43.4 12.6c2.8 2.4 4.3 5.7 4.5 9.9M17.2 27.8c-.1-2 .2-3.8 1-5.5"
        stroke="rgba(255,255,255,.32)"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  )
}

export function BrandSkull() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path
        d="M32 5.5c-13 0-21.2 8.5-21.2 20.1 0 7.3 3 12.4 8.3 15.6v6.6c0 4 2.9 6.5 6.8 6.5h1.4v-6c0-1.2 1-2.2 2.2-2.2s2.2 1 2.2 2.2v6h4.6v-6c0-1.2 1-2.2 2.2-2.2s2.2 1 2.2 2.2v6h1.4c3.9 0 6.8-2.5 6.8-6.5v-6.6c5.3-3.2 8.3-8.3 8.3-15.6C53.2 14 45 5.5 32 5.5Z"
        fill="currentColor"
        color="#d1b06f"
      />
      <path
        d="M21.2 25.5c0-3.8 2.4-6.3 5.8-6.3s5.8 2.5 5.8 6.3c0 3.6-2.4 6.3-5.8 6.3s-5.8-2.7-5.8-6.3Zm10.8 0c0-2-.9-3.3-2.4-3.7 1 .8 1.5 2.1 1.5 3.7 0 1.7-.6 3-1.7 3.8 1.8-.2 2.6-1.6 2.6-3.8Zm-.3 0c0-3.8 2.4-6.3 5.8-6.3s5.8 2.5 5.8 6.3c0 3.6-2.4 6.3-5.8 6.3s-5.8-2.7-5.8-6.3Zm10.8 0c0-2-.9-3.3-2.4-3.7 1 .8 1.5 2.1 1.5 3.7 0 1.7-.6 3-1.7 3.8 1.8-.2 2.6-1.6 2.6-3.8Z"
        fill="#14170f"
      />
      <path d="m32 33 -3 6h6l-3-6Z" fill="#14170f" />
      <path
        d="M22.5 43.5h19v2h-19v-2Zm1.8 4h2.8v4.8h-2.8v-4.8Zm6 0h2.8v4.8h-2.8v-4.8Zm6.1 0h2.8v4.8h-2.8v-4.8Z"
        fill="#14170f"
      />
    </svg>
  )
}
