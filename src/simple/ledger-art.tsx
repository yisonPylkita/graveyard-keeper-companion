import type { InjectionId, OrganFamily } from '../domain/types'

const INJECTION_COLOURS: Record<InjectionId, string> = {
  lye: '#5f8b5a',
  glue: '#b8893e',
  silver: '#9aa6a3',
  gold: '#d2a733',
  dark: '#5d4968',
  acid: '#86a23c',
  restore: '#6f9a87',
  preservative: '#4d7c79',
}

function iconClass(className: string): string {
  return className ? `ledger-icon ${className}` : 'ledger-icon'
}

export function ChurchArt({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 154 82"
      className={`church-art ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="#6e5536" strokeWidth="1.25" strokeLinecap="round">
        <path d="M3 72c14-2 27-2 40 0 15 2 28 2 42 0 21-3 40-2 66 0" />
        <path d="M9 76c10-2 20-2 31 0" opacity=".45" />
        <path d="M111 76c9-2 17-2 26 0" opacity=".45" />
      </g>
      <g stroke="#6e5536" strokeWidth="1.2" strokeLinejoin="round">
        <path d="M51 67V40h39v27" fill="#ead5a7" />
        <path d="M47 41 70.5 21 94 41Z" fill="#c9a873" />
        <path d="M83 67V32h22v35" fill="#e1c894" />
        <path d="M79 33 94 11l15 22Z" fill="#b7915d" />
        <path d="M94 11V3" />
        <path d="M89.5 6.5h9" strokeWidth="1.5" />
        <path d="M61 67V54c0-5 4-8 9-8s9 3 9 8v13" fill="#705638" />
        <path d="M70 67V55" stroke="#d3b781" strokeWidth="1" />
        <path d="M58 46h7v8h-7Zm18 0h7v8h-7Z" fill="#8c744b" />
        <path d="M88 40h5v7h-5Zm9 0h5v7h-5Zm-9 13h5v7h-5Zm9 0h5v7h-5Z" fill="#8c744b" />
        <path d="M55 27h31M63 20h16" stroke="#8a6a3f" strokeWidth=".8" opacity=".65" />
      </g>
      <g fill="#7b8250" stroke="#5e6940" strokeWidth="1">
        <path d="M33 69V40c0-6 4-12 7-15 4 5 7 10 7 16v28Z" />
        <path d="M115 70V48c0-5 3-10 6-13 3 4 5 8 5 13v22Z" opacity=".9" />
        <path d="M19 70V57c0-4 2-7 5-9 3 2 5 5 5 9v13Z" opacity=".8" />
        <path d="M133 71V62c0-3 1-5 3-6 2 1 3 3 3 6v9Z" opacity=".8" />
      </g>
      <g stroke="#6d573a" strokeWidth="1.1" fill="#c3b291">
        <path d="M22 72V64c0-4 3-6 6-6s6 2 6 6v8Z" />
        <path d="M40 72V67c0-3 2-5 5-5s5 2 5 5v5Z" />
        <path d="M126 72v-7c0-3 2-5 5-5s5 2 5 5v7Z" />
      </g>
      <g fill="none" stroke="#8d7650" strokeWidth=".9" opacity=".8">
        <path d="M25 67v-4m6 4v-4M44 70v-3m5 3v-3" />
        <path d="M8 62c2-2 4-2 6 0m120-4c2-2 4-2 6 0" />
      </g>
    </svg>
  )
}

export function CornerFlourish({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 76 76"
      className={`corner-flourish ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
        <path d="M5 72V31C5 16 16 5 31 5h41" />
        <path d="M12 60c0-18 9-31 26-35 6-1 11-1 16 0" opacity=".75" />
        <path d="M5 72c11-2 17-7 19-17" opacity=".65" />
        <path d="M28 19c-5-1-8-4-9-9 5 0 9 3 10 8 1 4-1 7-4 8" />
        <path d="M19 28c-5-1-8-4-9-9 5 0 9 3 10 8 1 4-1 7-4 8" opacity=".7" />
        <path d="M42 13c-3-4-2-8 2-11 3 4 3 8-1 11" />
      </g>
      <circle cx="5" cy="72" r="2" fill="currentColor" />
      <circle cx="72" cy="5" r="1.4" fill="currentColor" opacity=".7" />
    </svg>
  )
}

export function Flourish({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 26"
      className={`flourish ${className}`}
      aria-hidden="true"
      preserveAspectRatio="none"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
        <path d="M0 14h188c16 0 23-7 35-7" />
        <path d="M520 14H332c-16 0-23-7-35-7" />
        <path
          d="M224 7c10 0 17 3 23 7-7 1-12 4-16 8-5-7-11-10-19-10 4-1 8-3 12-5Z"
          fill="currentColor"
          stroke="none"
          opacity=".85"
        />
        <path d="m260 6 7 8-7 8-7-8 7-8Z" />
        <path d="M260 1v5m0 16v4M253 9h-5m19 8h5" opacity=".8" />
      </g>
      <circle cx="214" cy="14" r="1.6" fill="currentColor" />
      <circle cx="306" cy="14" r="1.6" fill="currentColor" />
    </svg>
  )
}

export function TransformationArrow({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 66 30"
      className={`transformation-arrow ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 15h48" strokeWidth="2" />
        <path d="m43 6 11 9-11 9" strokeWidth="2" />
        <path d="M6 15c-3-2-3-7 1-8 3-1 5 1 4 4" strokeWidth="1.2" opacity=".7" />
      </g>
    </svg>
  )
}

function PartShadow() {
  return <ellipse cx="16" cy="28" rx="9" ry="2" fill="#6f5631" opacity=".18" />
}

function SkullPartArt() {
  return (
    <>
      <PartShadow />
      <path
        d="M16 4.2c-6.4 0-10.5 4.3-10.5 10.1 0 3.7 1.6 6.4 4.3 8v3c0 2 1.5 3.4 3.5 3.4h5.4c2 0 3.5-1.4 3.5-3.4v-3c2.7-1.6 4.3-4.3 4.3-8 0-5.8-4.1-10.1-10.5-10.1Z"
        fill="#ead9ae"
        stroke="#6d5437"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M11.4 14.1c0-2.2 1.5-3.7 3.2-3.7s3.2 1.5 3.2 3.7-1.5 3.7-3.2 3.7-3.2-1.5-3.2-3.7Zm6.8 0c0-2.2 1.5-3.7 3.2-3.7s3.2 1.5 3.2 3.7-1.5 3.7-3.2 3.7-3.2-1.5-3.2-3.7Z"
        fill="#392b1a"
      />
      <path d="m16 19.2-1.5 2.8h3L16 19.2Z" fill="#392b1a" />
      <path
        d="M11.8 24.5h8.4v1.2h-8.4zM13.4 26.2h1.2v3h-1.2zm4 0h1.2v3h-1.2zm4-0.1h1.2v3h-1.2z"
        fill="#392b1a"
      />
      <path
        d="M8.8 9.5c1-2.2 3-3.4 5.4-3.8"
        stroke="#fff5d9"
        strokeWidth="1.2"
        strokeLinecap="round"
        fill="none"
        opacity=".65"
      />
    </>
  )
}

function BonePartArt() {
  return (
    <>
      <PartShadow />
      <g transform="rotate(-37 16 16)" stroke="#6d5437" strokeWidth="1.2">
        <rect x="8.5" y="13" width="15" height="6" rx="3" fill="#ebdeb9" />
        <circle cx="8.5" cy="12.6" r="3.6" fill="#ead9ae" />
        <circle cx="8.5" cy="19.4" r="3.6" fill="#ead9ae" />
        <circle cx="23.5" cy="12.6" r="3.6" fill="#ead9ae" />
        <circle cx="23.5" cy="19.4" r="3.6" fill="#ead9ae" />
      </g>
      <path
        d="M11.5 12.2c2.8-1.2 6.5-1.2 9.2 0"
        stroke="#fff5d9"
        strokeWidth="1.1"
        strokeLinecap="round"
        fill="none"
        opacity=".55"
      />
    </>
  )
}

function FleshPartArt() {
  return (
    <>
      <PartShadow />
      <path
        d="M4.8 16.2c0-6 4.8-10.2 11.2-10.2 3.1 0 5.4 1 7.1 2.4 2.5 2 3.7 5 3.7 8.1 0 6.1-4.9 10.1-11.2 10.1-3.8 0-6.8-1.4-8.8-4.1-1.3-1.8-2-3.9-2-6.3Z"
        fill="#c96f5c"
        stroke="#71382d"
        strokeWidth="1.2"
      />
      <path
        d="M9 14.3c2.4-3 5.4-4.2 9.2-3.4M12.3 21.2c2-2.4 4.4-3.4 7.4-3.1M20 10.3c2 2 2.4 4.9 1 7.6"
        fill="none"
        stroke="#efb19d"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M14.6 15.5c.7 1.1.7 2.5 0 3.6"
        fill="none"
        stroke="#f0c7b5"
        strokeWidth="1"
        strokeLinecap="round"
        opacity=".8"
      />
      <circle cx="25.2" cy="13.1" r="1.2" fill="#f4d5b8" opacity=".8" />
      <circle cx="8.3" cy="20.7" r=".9" fill="#f4d5b8" opacity=".65" />
    </>
  )
}

function SkinPartArt() {
  return (
    <>
      <PartShadow />
      <path
        d="M5.3 11.8C8 7.3 20.5 5.8 26 9.7c3.2 2.4 2.1 13-1.8 16.3-4.4 3.7-15.7 2.7-18.7-2.2-1.7-2.8-1.8-8.7-.2-12Z"
        fill="#d8b67b"
        stroke="#78572f"
        strokeWidth="1.2"
      />
      <path
        d="M9 13.1c3.6-2.1 8.4-2.5 12.8-1.1M9.8 21.8c4 1.8 9.4 1.5 13.2-1"
        fill="none"
        stroke="#f0d7a5"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="m13 16.9 2.2 2.2m3.2-2.4 2.2 2.2"
        stroke="#7d5b32"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M21.4 9.4c2.4 2 2.8 5.8 1.2 8.4"
        fill="none"
        stroke="#a87d45"
        strokeWidth="1"
        strokeLinecap="round"
        opacity=".8"
      />
    </>
  )
}

function BloodPartArt() {
  return (
    <>
      <PartShadow />
      <path
        d="M16 4c2.9 5.6 8.8 9.8 8.8 16.1a8.8 8.8 0 0 1-17.6 0C7.2 13.8 13.1 9.6 16 4Z"
        fill="#b83c32"
        stroke="#6d211c"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 20.3c0-2 1.1-4 3-6"
        fill="none"
        stroke="#e89685"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity=".85"
      />
      <circle cx="19.8" cy="17.6" r="1" fill="#f0b4a7" opacity=".7" />
    </>
  )
}

function FatPartArt() {
  return (
    <>
      <PartShadow />
      <path
        d="M5.4 18.8c-2.1-4.7 1.5-10.1 7.5-11.1 3.1-2.2 8.1-1.6 10.5 1.1 3 .7 4.6 3.5 3.8 6.6.9 4.3-2.4 8.1-7 8.2-2.7 2-7 1.7-9.6-.4-2.5-.8-4.2-2.4-5.2-4.4Z"
        fill="#e8c65b"
        stroke="#866b24"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M9.8 11.4c2.5-2.1 6.4-2.7 9.5-1.2"
        fill="none"
        stroke="#f8e59a"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M17.6 20.8c1.7-.2 3.2-1 4.2-2.3"
        fill="none"
        stroke="#c9a53c"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <circle cx="12.2" cy="17.8" r=".9" fill="#f8e59a" opacity=".8" />
      <circle cx="20" cy="13.4" r=".7" fill="#f8e59a" opacity=".7" />
    </>
  )
}

function HeartPartArt() {
  return (
    <>
      <PartShadow />
      <path
        d="M16 27.2S4.8 21 4.8 12.9a6 6 0 0 1 11.2-3.2 6 6 0 0 1 11.2 3.2C27.2 21 16 27.2 16 27.2Z"
        fill="#b5544e"
        stroke="#6d2e2a"
        strokeWidth="1.2"
      />
      <path
        d="M9 9.8c1.2-1.8 3.2-2.4 4.8-1.2"
        fill="none"
        stroke="#eb9b91"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity=".8"
      />
    </>
  )
}

function BrainPartArt() {
  return (
    <>
      <PartShadow />
      <path
        d="M8.2 18.5c-2.2-2.6-1.8-6.3 1-8.2.5-3.3 4-5.3 7.2-4.4 2.3-1.8 5.7-.8 6.7 2 2.7 1 3.7 4.3 2.2 6.7.9 3.2-1.5 6.3-4.8 6.6-1.6 2.4-4.9 2.9-7 1.1-2.7.4-5.2-1.3-5.3-3.8Z"
        fill="#d9a7a2"
        stroke="#7c4948"
        strokeWidth="1.2"
      />
      <path
        d="M11 10.8c1.6 0 3.1.7 4.2 1.9M10.8 16.8c1.8-.1 3.6.5 5.1 1.7M17 8.5v13M20 11.8c-1.2 1.2-1.7 2.8-1.3 4.4M13.6 21.5c.7-1.4 2-2.3 3.5-2.5"
        fill="none"
        stroke="#8b5754"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </>
  )
}

function IntestinesPartArt() {
  return (
    <>
      <PartShadow />
      <path
        d="M9.5 8.5c7-3 12.8 3.1 7.3 7.1-5.3 3.8-11.2-1.1-5.7 5.7 4.7 5.8 13 4.7 15.4-1.9 2.1-5.8-6-9.8-1.3-13.1"
        fill="none"
        stroke="#7c4944"
        strokeWidth="6.8"
        strokeLinecap="round"
      />
      <path
        d="M9.5 8.5c7-3 12.8 3.1 7.3 7.1-5.3 3.8-11.2-1.1-5.7 5.7 4.7 5.8 13 4.7 15.4-1.9 2.1-5.8-6-9.8-1.3-13.1"
        fill="none"
        stroke="#cf8f80"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M12 8.8c2-.5 3.9-.1 5.3 1.1M10.7 18.2c1 1.4 2.6 2.2 4.3 2.1"
        fill="none"
        stroke="#eab6a8"
        strokeWidth="1"
        strokeLinecap="round"
        opacity=".8"
      />
    </>
  )
}

export function PartArt({
  family,
  size = 32,
  className = '',
}: {
  family: OrganFamily
  size?: number
  className?: string
}) {
  const art = {
    skull: <SkullPartArt />,
    bone: <BonePartArt />,
    flesh: <FleshPartArt />,
    skin: <SkinPartArt />,
    blood: <BloodPartArt />,
    fat: <FatPartArt />,
    heart: <HeartPartArt />,
    brain: <BrainPartArt />,
    intestines: <IntestinesPartArt />,
  }[family]
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={iconClass(className)}
      aria-hidden="true"
      focusable="false"
    >
      {art}
    </svg>
  )
}

export function InjectionArt({
  id,
  size = 30,
  className = '',
}: {
  id: InjectionId
  size?: number
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={iconClass(className)}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="16" cy="29" rx="7.6" ry="1.7" fill="#6f5631" opacity=".18" />
      <path
        d="M12 7h8v7.8l3.9 5.8a6.6 6.6 0 0 1-5.5 10.2h-4.8a6.6 6.6 0 0 1-5.5-10.2L12 14.8V7Z"
        fill="#f1e3c2"
        stroke="#665034"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M9.1 22.2c1.7 1 4.2 1.6 6.9 1.6s5.2-.6 6.9-1.6a5.4 5.4 0 0 1 .6 2.4c0 3.1-3.4 5.7-7.5 5.7s-7.5-2.6-7.5-5.7c0-.9.2-1.7.6-2.4Z"
        fill={INJECTION_COLOURS[id]}
        opacity=".92"
      />
      <path
        d="M14.6 9.2v6.3M16 16.5c-1.5 1.8-2.6 3.4-2.9 5.4"
        fill="none"
        stroke="#fff9e8"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity=".7"
      />
      <rect
        x="11.2"
        y="4.4"
        width="9.6"
        height="3.8"
        rx="1.1"
        fill="#8a6338"
        stroke="#5e4326"
        strokeWidth="1"
      />
      <path d="M13 2.7h6" stroke="#6a4b2c" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="20.4" cy="24.1" r="1" fill="#fff6dc" opacity=".45" />
    </svg>
  )
}

export function SyringeArt({ size = 26, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={iconClass(className)}
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(-43 16 16)" stroke="#5f4b31" strokeWidth="1.1" strokeLinejoin="round">
        <rect x="4.5" y="12.5" width="18.5" height="7" rx="1.4" fill="#f1e3c2" />
        <rect x="6.5" y="14.4" width="9.5" height="4.2" fill="#7f9c61" />
        <path d="M23 14.4h3.2v3.2H23Z" fill="#c9b88d" />
        <path d="M26.2 16h4.1" strokeWidth="1.6" />
        <path d="M4.5 16H1.6" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M8.3 11.2v9.6" />
      </g>
      <path d="M3.2 3.2 8.6 8.6" stroke="#5f4b31" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

export function GraveArt({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 36"
      width={size}
      height={size * 1.125}
      className={iconClass(className)}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="16" cy="33" rx="12" ry="2.2" fill="#6f5631" opacity=".18" />
      <path
        d="M7.2 29V14.2C7.2 7.8 11.1 3.6 16 3.6s8.8 4.2 8.8 10.6V29"
        fill="#a9a696"
        stroke="#5d594b"
        strokeWidth="1.2"
      />
      <path
        d="M4.2 29h23.6v3H4.2Zm2.1-3.6h19.4v2.2H6.3Z"
        fill="#8d897b"
        stroke="#5d594b"
        strokeWidth="1"
      />
      <path
        d="M16 9.4v10.2M11.8 13.3h8.4"
        stroke="#625e50"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M10.1 20.7c1.7 1.4 3.7 2.1 5.9 2.1s4.2-.7 5.9-2.1"
        fill="none"
        stroke="#747062"
        strokeWidth=".9"
        opacity=".7"
      />
      <path
        d="M9.3 13.8c.7-4.1 2.8-6.7 6.1-7.7"
        fill="none"
        stroke="#c8c4b3"
        strokeWidth="1"
        strokeLinecap="round"
        opacity=".6"
      />
    </svg>
  )
}

export function ZombieArt({ size = 30, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={iconClass(className)}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M2.8 27.5c2.8-2.9 6.3-4.5 10.4-4.7 5.8-.2 10.9 1.3 15 4.7Z"
        fill="#6f5631"
        opacity=".85"
      />
      <path
        d="M10.1 28.4c-.5-4.4-.4-8 .2-11.3l2.6.1c.1 1.3.2 2.6.4 3.9.2-4.1.7-7 1.6-8.8l2.6.6c-.5 1.8-.8 3.8-.9 6 1.1-3 2.4-5.2 4-6.1l2.1 1.5c-1.6 1.8-2.7 3.7-3.4 5.8l2.7-.4.9 2.4c-1.7.4-3 .9-4 1.7 1.9.2 3.6.6 5.2 1.4l-1.2 2.4c-2.3-.8-4.4-1.1-6.5-1-2.7.1-4.8.8-6.3 2.1Z"
        fill="#78955b"
        stroke="#465f33"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="m14 13 .2 4M18.7 9.5l-.4 5.4M22.9 10.9l-1.1 5"
        stroke="#cbd8a5"
        strokeWidth=".9"
        strokeLinecap="round"
        opacity=".8"
      />
      <path
        d="M12 24.1c1.6-.5 3.2-.4 4.8.4"
        fill="none"
        stroke="#4c6636"
        strokeWidth=".9"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function FreshnessArt({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={iconClass(className)}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5 19C7.2 12 11.2 7.6 17 5.3c.8 5.7-1.1 10.8-5.5 13.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M6.5 20.5c1.3-5.4 4.2-9.1 8.8-11.4-2.6 3.3-4.1 6.9-4.6 10.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity=".75"
      />
      <path
        d="M14.5 9.5c2.1-.6 3.7-.5 4.9.2-1.2 1.5-2.9 2.1-5.1 1.7M10.7 14.1c-1.7 0-3.1.4-4 1.3 1.4 1 3.1 1 5 .1"
        fill="currentColor"
        opacity=".8"
      />
    </svg>
  )
}

export function ClipboardArt({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={iconClass(className)}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M6.2 4.8H5a1.8 1.8 0 0 0-1.8 1.8v13A1.8 1.8 0 0 0 5 21.4h14a1.8 1.8 0 0 0 1.8-1.8v-13A1.8 1.8 0 0 0 19 4.8h-1.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect x="8" y="2.6" width="8" height="4.2" rx="1.2" fill="currentColor" opacity=".9" />
      <path
        d="M8.1 10.2h7.8M8.1 13.4h7.8M8.1 16.6h5.1"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity=".85"
      />
    </svg>
  )
}

export function CheckSeal({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path
        d="M24 3.5 31 8l8 1.7 2.3 7.7 4.2 6.6-4.2 6.6L39 38.3 31 40l-7 4.5-7-4.5-8-1.7-2.3-7.7L2.5 24l4.2-6.6L9 9.7 17 8Z"
        fill="#315b35"
        stroke="#1e3d26"
        strokeWidth="1.3"
      />
      <path
        d="m15.5 24.2 5.6 5.6L33 18.5"
        fill="none"
        stroke="#f3e2bb"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
