const sources = [
  { label: 'Bank of Canada — Valet API', href: 'https://www.bankofcanada.ca/valet/docs' },
  { label: 'Statistics Canada — WDS', href: 'https://www.statcan.gc.ca/en/developers/wds' },
  { label: 'BC Data Catalogue', href: 'https://catalogue.data.gov.bc.ca/' },
  { label: 'CARTO basemaps', href: 'https://carto.com/basemaps/' },
]

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border/80">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm">
            <p className="font-display text-sm font-semibold">Adam Fryer</p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              A demonstration analytics portfolio built on open Canadian &amp; British
              Columbian data. Figures are point-in-time snapshots for illustration.
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Data sources
            </p>
            <ul className="mt-2 space-y-1.5">
              {sources.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-8 text-xs text-muted-foreground">
          © {new Date().getFullYear()} Adam Fryer. Built with Vite, React, ECharts &amp;
          MapLibre. Not affiliated with any government agency.
        </p>
      </div>
    </footer>
  )
}
