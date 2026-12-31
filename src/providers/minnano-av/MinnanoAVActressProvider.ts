import { compact } from 'lodash-es'
import { closePage, openPage } from '../../lib/puppeteer'
import type { ActressProvider } from '../ActressProvider'
import type { Actor } from '@/model/Actor'
import type { Page } from 'puppeteer-core'

const commonMinnanoPageOptions: Parameters<typeof openPage>[1] = {
  cookies: [
    {
      name: 'age_verified',
      value: 'true',
      domain: 'www.minnano-av.com',
      path: '/',
    },
  ],
}

export type ActressCandidate = {
  href: string
  name: string
}

/**
 * Alias names on Minnano-AV often carry annotations in brackets, e.g.
 * `鳥希はな【旧名】` ("former name"). Those annotations are not part of
 * the name and must not end up in the actress data.
 */
export const cleanActressAlias = (name: string) =>
  name
    .replace(/【[^】]*】/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .split(/[(（]/)[0]
    .trim()

/**
 * When a search returns several actresses (including duplicate records
 * for the same person), use the first result whose displayed name
 * actually contains the searched name. Results offer the same profile
 * through several links (thumbnail, name, "more info"), so keep only the
 * first link per profile. Returns undefined when nothing corresponds,
 * rather than guessing at a different actress.
 */
export const pickActressCandidate = (
  candidates: ActressCandidate[],
  searchedName: string,
) => {
  const seen = new Set<string>()
  for (const candidate of candidates) {
    if (seen.has(candidate.href)) {
      continue
    }
    seen.add(candidate.href)
    if (candidate.name.includes(searchedName)) {
      return candidate
    }
  }
  return undefined
}

export class MinnanoAvActressProvider implements ActressProvider {
  name = 'minnano-av'
  domain = 'https://www.minnano-av.com'

  private async getActressProfile(page: Page) {
    const actress = await page.$eval('h1', (el) => {
      const span = el.querySelector('span')?.textContent ?? ''

      const text: string | undefined = Array.prototype.filter
        .call(el.childNodes, (child) => child.nodeType === Node.TEXT_NODE)
        .map((child) => child.textContent.trim())
        .find(Boolean)
      const jpName = text?.split('(')[0]
      const [furigana, enName] = span.split('/').map((t) => t.trim())
      return { jpName, furigana, enName }
    })
    const thumbnail = await page
      .$eval('.actress-header .thumb img', (img) => img.getAttribute('src'))
      .then((img) => (img?.startsWith('/') ? `${this.domain}${img}` : img))
    const aliases = compact(
      await page.$$eval('.act-profile td', (arr) =>
        arr
          .filter((td) => td.textContent.includes('別名'))
          .map((td) => td.querySelector('p')?.textContent.split(/[(（]/)[0]),
      ),
    )
      .map(cleanActressAlias)
      .filter(Boolean)
    return { ...actress, thumbnail: thumbnail ?? '', aliases } as Actor
  }

  private async findCandidate(page: Page, name: string) {
    const candidates = await page.$$eval('a', (anchors) =>
      anchors.flatMap((a) => {
        const href = a.getAttribute('href') ?? ''
        if (!/^actress[0-9]+\.html$/.test(href)) {
          return []
        }
        const label =
          a.textContent.trim() ||
          a.querySelector('img')?.getAttribute('alt') ||
          ''
        return label ? [{ href, name: label }] : []
      }),
    )
    return pickActressCandidate(candidates, name)
  }

  async getInfo(info: Partial<Actor>) {
    const name = info.jpName || info.enName
    if (!name) {
      return
    }
    const page = await openPage(
      `https://www.minnano-av.com/search_result.php?search_scope=actress&search_word=${encodeURIComponent(name)}&search=+Go+`,
      commonMinnanoPageOptions,
    )
    if (page.isClosed()) {
      return
    }
    try {
      if (page.url().includes('/actress')) {
        return await this.getActressProfile(page)
      }
      // Several results came back: open the first one whose name
      // actually corresponds to the searched name, if any does.
      const candidate = await this.findCandidate(page, name)
      if (!candidate) {
        return
      }
      await page.goto(`${this.domain}/${candidate.href}`, {
        timeout: 30000,
      })
      if (!page.url().includes('/actress')) {
        return
      }
      return await this.getActressProfile(page)
    } finally {
      closePage(page)
    }
  }
}
