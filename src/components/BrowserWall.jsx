import './BrowserWall.css'

function UnlitDiyaIcon({ size = 48 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 2v4M12 18v4M12 6c-2 1-3 3-3 5a3 3 0 0 0 6 0c0-2-1-4-3-5z" />
      <ellipse cx="12" cy="20" rx="3" ry="1" fill="currentColor" opacity="0.4" />
    </svg>
  )
}

export function BrowserWall() {
  return (
    <div className="browser-wall">
      <div className="browser-wall__icon">
        <UnlitDiyaIcon size={48} />
      </div>
      <h1 className="browser-wall__title">This browser can&apos;t keep your memory yet</h1>
      <p className="browser-wall__body">
        Kaizen keeps everything on your device, with no account and no server.
        To do that it needs a browser feature this one doesn&apos;t have.
        <br /><br />
        Open this page in Chrome or Edge (on a phone or a computer) to begin.
      </p>
    </div>
  )
}
