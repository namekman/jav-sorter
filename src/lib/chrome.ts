import { execFile, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createServerOnlyFn } from '@tanstack/react-start'
import puppeteer from 'puppeteer-core'
import type { ChildProcess } from 'node:child_process'
import type { Browser, Page } from 'puppeteer-core'

export type { Page }

// Some sites (FD2) sit behind a Cloudflare challenge that no automated
// browser gets through: Blood Browser, headless Chrome, and even a
// puppeteer-launched Chrome all stall on "Just a moment...", because the
// challenge fingerprints the automation flags. A Chrome started as a
// normal process has none of those flags, so the challenge clears on its
// own after a few seconds. This helper starts such a Chrome once (or
// reuses one already listening), keeps a persistent profile under
// config/ so the clearance cookie survives restarts, and connects to it
// over the DevTools protocol. It opens a visible Chrome window; there is
// no headless variant of this trick.

// A full Chrome is by far the heaviest process in the app, so don't keep
// it around forever: once no FD2 page has been open for this long, shut
// it down. The clearance cookie lives in the profile on disk, so the
// next FD2 fetch only pays a few seconds to relaunch and reconnect.
const idleTimeoutMs = Number(
  process.env.FD2_CHROME_IDLE_TIMEOUT_MS ?? 5 * 60 * 1000,
)

const port = Number(process.env.FD2_CHROME_PORT ?? 9333)
const cdpUrl = `http://127.0.0.1:${port}`
const profileDir =
  process.env.FD2_CHROME_PROFILE ??
  path.join(process.cwd(), 'config', 'chrome-profile')

const chromeCandidates = () => {
  if (process.env.CHROME_EXECUTABLE_PATH) {
    return [process.env.CHROME_EXECUTABLE_PATH]
  }
  switch (process.platform) {
    case 'win32':
      return [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    case 'darwin':
      return [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      ]
    default:
      return [
        'google-chrome',
        'google-chrome-stable',
        'chromium',
        'chromium-browser',
      ]
        .flatMap((name) =>
          (process.env.PATH ?? '')
            .split(path.delimiter)
            .map((dir) => path.join(dir, name)),
        )
        .concat(['/usr/bin/google-chrome', '/usr/bin/chromium'])
  }
}

const findChromeExecutable = () =>
  chromeCandidates().find((candidate) => {
    try {
      return fs.statSync(candidate).isFile()
    } catch {
      return false
    }
  })

const isListening = async () => {
  try {
    const response = await fetch(`${cdpUrl}/json/version`)
    return response.ok
  } catch {
    return false
  }
}

let launching: Promise<void> | undefined = undefined
let spawnedChrome: ChildProcess | undefined = undefined
let openPages = 0
let idleTimer: NodeJS.Timeout | undefined = undefined

const killSpawnedChrome = () => {
  const pid = spawnedChrome?.pid
  spawnedChrome = undefined
  if (!pid) {
    return
  }
  if (process.platform === 'win32') {
    // Kill the whole tree; Chrome's renderer children would otherwise
    // outlive the main process and keep the profile locked.
    execFile('taskkill', ['/PID', String(pid), '/T', '/F'], () => {})
  } else {
    try {
      // Detached spawn made Chrome a process-group leader.
      process.kill(-pid, 'SIGTERM')
    } catch {
      try {
        process.kill(pid, 'SIGTERM')
      } catch {
        // Already gone.
      }
    }
  }
}

const scheduleIdleShutdown = () => {
  if (idleTimer) {
    clearTimeout(idleTimer)
    idleTimer = undefined
  }
  if (!Number.isFinite(idleTimeoutMs) || idleTimeoutMs <= 0) {
    return
  }
  idleTimer = setTimeout(() => {
    idleTimer = undefined
    if (openPages > 0) {
      scheduleIdleShutdown()
      return
    }
    try {
      browser?.disconnect()
    } catch {
      // Already gone; the next getBrowser() call reconnects.
    }
    browser = undefined
    // Only kill a Chrome we launched. One that was already listening
    // belongs to whoever started it; just drop our connection to it.
    killSpawnedChrome()
  }, idleTimeoutMs)
  idleTimer.unref()
}

const ensureChrome = async () => {
  if (await isListening()) {
    return
  }
  launching ??= (async () => {
    const executable = findChromeExecutable()
    if (!executable) {
      throw new Error(
        'No Chrome or Edge executable found; set CHROME_EXECUTABLE_PATH to use the FD2 provider',
      )
    }
    fs.mkdirSync(profileDir, { recursive: true })
    const child = spawn(
      executable,
      [
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${profileDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        'about:blank',
      ],
      { detached: true, stdio: 'ignore' },
    )
    spawnedChrome = child
    child.on('exit', () => {
      if (spawnedChrome === child) {
        spawnedChrome = undefined
      }
    })
    child.unref()
    const deadline = Date.now() + 30000
    while (Date.now() < deadline) {
      if (await isListening()) {
        return
      }
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
    throw new Error(`Chrome did not start listening on ${cdpUrl}`)
  })().finally(() => {
    launching = undefined
  })
  return launching
}

let browser: Browser | undefined = undefined

const getBrowser = async () => {
  if (browser?.connected) {
    return browser
  }
  await ensureChrome()
  const connected = await puppeteer.connect({ browserURL: cdpUrl })
  browser = connected
  connected.on('disconnected', () => {
    if (browser === connected) {
      browser = undefined
    }
  })
  return connected
}

// The challenge page clears by itself once Cloudflare is satisfied; poll
// the title instead of guessing a fixed delay.
const waitOutChallenge = async (page: Page, timeoutMs = 90000) => {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (!(await page.title()).includes('Just a moment')) {
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 2000))
  }
}

export const openChromePage = createServerOnlyFn(async (url: string) => {
  if (idleTimer) {
    clearTimeout(idleTimer)
    idleTimer = undefined
  }
  const connected = await getBrowser()
  const page = await connected.newPage()
  openPages++
  try {
    await page.goto(url, { timeout: 30000 })
    await waitOutChallenge(page)
    return page
  } catch (error) {
    openPages--
    await page.close().catch(() => {})
    scheduleIdleShutdown()
    throw error
  }
})

export const closeChromePage = async (page: Page) => {
  if (!page.isClosed()) {
    await page.close().catch(() => {})
  }
  openPages = Math.max(0, openPages - 1)
  if (openPages === 0) {
    scheduleIdleShutdown()
  }
}
