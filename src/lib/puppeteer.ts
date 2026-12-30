import { createServerOnlyFn } from '@tanstack/react-start'
import puppeteer from 'puppeteer-core'
import type { Browser, BrowserContext, CookieData, Page } from 'puppeteer-core'

export type { Page }

// Blood Browser is not a library and it is not Chromium: it is a separate
// process that speaks CDP. Start it before the app, for example:
//   docker run --rm -p 127.0.0.1:9222:9222 ghcr.io/context-dot-dev/blood-browser
//   blood-browser serve --cdp --port 9222        (Linux / macOS, native)
// See https://bloodbrowser.context.dev/docs/puppeteer
const cdpUrl = process.env.BLOOD_BROWSER_CDP_URL ?? 'http://127.0.0.1:9222'
const cdpToken = process.env.BLOOD_BROWSER_TOKEN

let browser: Browser | undefined = undefined
let connecting: Promise<Browser> | undefined = undefined

const getBrowser = async () => {
  if (browser?.connected) {
    return browser
  }
  connecting ??= puppeteer
    .connect({
      browserURL: cdpUrl,
      ...(cdpToken ? { headers: { Authorization: `Bearer ${cdpToken}` } } : {}),
    })
    .then((connected) => {
      browser = connected
      connected.on('disconnected', () => {
        if (browser === connected) {
          browser = undefined
        }
      })
      return connected
    })
    .finally(() => {
      connecting = undefined
    })
  return connecting
}

const resetBrowser = () => {
  const stale = browser
  browser = undefined
  try {
    stale?.disconnect()
  } catch {
    // Already gone; the next getBrowser() call reconnects.
  }
}

// One isolated context per page replaces the old `--incognito` launch flag
// and keeps one provider's cookies from leaking into the next page.
const contexts = new WeakMap<Page, BrowserContext>()

const blockedUrl = [
  'https://www.googletagmanager.com',
  'https://bs.nakanohito.jp',
  'https://stat.i3.dmm.com',
  'https://www.google-analytics.com/analytics.js',
  'https://www.googleoptimize.com/optimize.js',
  'https://stats.g.doubleclick.net/dc.js',
  'https://d2ezz24t9nm0vu.cloudfront.net',
  'https://static.cloudflareinsights.com',
  'https://pagead2.googlesyndication.com',
  'https://unrulypause.com',
  'https://media.fc2.com/counter_empjs.php',
  'https://media.fc2.com/counter_img.php',
  'https://guidepaparazzisurface.com',
  'https://www.imaginary-flower.pro',
  'https://mc.yandex.ru/',
  'https://coosync.com',
  'https://error.fc2.com/other/',
  'https://excavatenearbywand.com',
  'https://widget-view.dmm.co.jp',
]

const gotoWithRetry = async (page: Page, url: string, count = 0) => {
  if (count > 5) {
    throw new Error(`Timeout: ${url}`)
  }
  await new Promise<void>((resolve) => setTimeout(() => resolve(), 1000))
  await page.goto(url, { timeout: 10000 }).catch(async () => {
    await gotoWithRetry(page, url, count + 1)
  })
}

const openPageOnce = async (url: string, opts?: { cookies?: CookieData[] }) => {
  const connected = await getBrowser()
  const context: BrowserContext = await connected.createBrowserContext()
  try {
    if (opts?.cookies?.length) {
      await context.setCookie(...opts.cookies)
    }
    const page = await context.newPage()
    contexts.set(page, context)
    await page.setRequestInterception(true)
    page.on('request', (req) => {
      const requestUrl = req.url()
      const action = blockedUrl.some((u) => requestUrl.startsWith(u))
        ? req.abort()
        : req.continue()
      // A request can race page teardown; interception is best-effort.
      void Promise.resolve(action).catch(() => {})
    })
    await gotoWithRetry(page, url)
    return page
  } catch (error) {
    await context.close().catch(() => {})
    throw error
  }
}

export const openPage = createServerOnlyFn(
  async (url: string, opts?: { cookies?: CookieData[] }) => {
    try {
      return await openPageOnce(url, opts)
    } catch {
      // Blood Browser may have restarted; drop the dead connection and
      // retry once on a fresh one, as the Chrome version did.
      resetBrowser()
      return openPageOnce(url, opts)
    }
  },
)

export const closePage = async (page: Page) => {
  if (!page.isClosed()) {
    await page.close().catch(() => {})
  }
  const context = contexts.get(page)
  if (context) {
    contexts.delete(page)
    await context.close().catch(() => {})
  }
}
