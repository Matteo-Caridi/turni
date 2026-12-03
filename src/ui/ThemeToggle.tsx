import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'
const KEY = 'turni:theme'

function savedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

const systemDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false

/** Follows the system until the user picks a theme, then remembers the choice. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => savedTheme() ?? (systemDark() ? 'dark' : 'light'))

  useEffect(() => {
    const saved = savedTheme()
    if (saved) document.documentElement.dataset.theme = saved
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    const follow = () => {
      if (!savedTheme()) setTheme(media.matches ? 'dark' : 'light')
    }
    media?.addEventListener('change', follow)
    return () => media?.removeEventListener('change', follow)
  }, [])

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // The choice still applies for this visit.
    }
    setTheme(next)
  }

  const label = theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'
  return (
    <button type="button" className="icon-button theme-toggle" onClick={toggle} aria-label={label} title={label}>
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {theme === 'dark' ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        )}
      </svg>
    </button>
  )
}
