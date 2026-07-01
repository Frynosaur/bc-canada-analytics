import { createRootRouteWithContext, Outlet, useRouterState } from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import { SiteHeader } from '@/components/layout/site-header'
import { SiteFooter } from '@/components/layout/site-footer'

interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
})

function RootComponent() {
  // Re-key the main region by path so each page gets a subtle fade-in.
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main key={pathname} className="flex-1 duration-500 animate-in fade-in-0">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
