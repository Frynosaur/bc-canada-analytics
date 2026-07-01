import { Link } from '@tanstack/react-router'
import { ThemeToggle } from './theme-toggle'

const nav = [
  { to: '/', label: 'Overview' },
  { to: '/economy', label: 'Economy & Society' },
  { to: '/environment', label: 'Environment' },
] as const

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 glass">
      <div className="mx-auto flex h-15 max-w-7xl items-center gap-6 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 font-display">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-[13px] font-bold tracking-tight text-primary-foreground shadow-sm">
            AF
          </span>
          <span className="text-[15px] font-semibold tracking-tight">Adam Fryer</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            · Canada &amp; BC analytics
          </span>
        </Link>

        <nav className="ml-auto flex items-center gap-0.5 sm:gap-1">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === '/' }}
              className="rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-foreground"
            >
              <span className="hidden sm:inline">{item.label}</span>
              <span className="sm:hidden">{item.label.split(' ')[0]}</span>
            </Link>
          ))}
          <div className="mx-1.5 h-5 w-px bg-border" aria-hidden />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
