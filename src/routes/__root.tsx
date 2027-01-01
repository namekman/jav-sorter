import {
  HeadContent,
  Link,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import {
  Film,
  HeartPulse,
  LayoutGrid,
  ListChecks,
  Settings,
} from 'lucide-react'
import Header from '../components/Header'

import TanStackQueryDevtools from '../integrations/tanstack-query/devtools'

import appCss from '../styles.css?url'
import type { QueryClient } from '@tanstack/react-query'

import { Toaster } from '@/components/ui/sonner'
import { ThemeProvider } from '@/components/theme-provider'
import { ScanContextProvider } from '@/contexts/ScanContext'

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      {
        title: 'JAV Sorter',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),

  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* The SSR body can stream in before the stylesheet arrives,
            which paints the unstyled UI for a while. Keep the page
            hidden until the stylesheet has loaded; the inline script
            below lifts the gate, with a timeout fallback so a failed
            stylesheet can never leave a blank page. */}
        <style>{`html:not(.styles-ready) body { visibility: hidden; }`}</style>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var d=document.documentElement;function ready(){d.classList.add('styles-ready')}function isStylesheet(e){return e.target&&e.target.tagName==='LINK'&&e.target.rel==='stylesheet'}document.addEventListener('load',function(e){if(isStylesheet(e)){ready()}},true);document.addEventListener('error',function(e){if(isStylesheet(e)){ready()}},true);window.addEventListener('load',ready);setTimeout(ready,2500);})();`,
          }}
        />
        <HeadContent />
        <noscript>
          <style>{`html:not(.styles-ready) body { visibility: visible; }`}</style>
        </noscript>
      </head>
      <body className="grid h-dvh grid-rows-[76px_1fr] bg-background text-foreground">
        <ThemeProvider>
          <ScanContextProvider>
            <Header />
            <div className="m-3 min-h-0 min-w-0 pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0">
              {children}
            </div>
            <nav className="fixed inset-x-0 bottom-0 z-40 flex h-14 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
              <Link
                to="/"
                className="flex flex-1 flex-col items-center justify-center gap-0.5 text-xs"
                activeProps={{
                  className:
                    'flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-primary',
                }}
              >
                <Film className="h-5 w-5" />
                Library
              </Link>
              <Link
                to="/library"
                className="flex flex-1 flex-col items-center justify-center gap-0.5 text-xs"
                activeProps={{
                  className:
                    'flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-primary',
                }}
              >
                <LayoutGrid className="h-5 w-5" />
                Sorted
              </Link>
              <Link
                to="/queue"
                className="flex flex-1 flex-col items-center justify-center gap-0.5 text-xs"
                activeProps={{
                  className:
                    'flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-primary',
                }}
              >
                <ListChecks className="h-5 w-5" />
                Queue
              </Link>
              <Link
                to="/health"
                className="flex flex-1 flex-col items-center justify-center gap-0.5 text-xs"
                activeProps={{
                  className:
                    'flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-primary',
                }}
              >
                <HeartPulse className="h-5 w-5" />
                Health
              </Link>
              <Link
                to="/settings"
                className="flex flex-1 flex-col items-center justify-center gap-0.5 text-xs"
                activeProps={{
                  className:
                    'flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-primary',
                }}
              >
                <Settings className="h-5 w-5" />
                Settings
              </Link>
            </nav>
          </ScanContextProvider>
        </ThemeProvider>
        <Toaster position="top-center" />
        {import.meta.env.DEV && (
          <TanStackDevtools
            config={{
              position: 'bottom-right',
            }}
            plugins={[
              {
                name: 'Tanstack Router',
                render: <TanStackRouterDevtoolsPanel />,
              },
              TanStackQueryDevtools,
            ]}
          />
        )}

        <Scripts />
      </body>
    </html>
  )
}
