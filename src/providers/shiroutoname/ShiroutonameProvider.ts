import { compact, uniq } from 'lodash-es'
import { closePage, openPage } from '../../lib/puppeteer'
import type { Provider } from '../Provider'
import type { Metadata } from '@/model/Metadata'

// Shiroutoname identifies the actresses in amateur (素人) works. Its
// detail pages carry no product title, so title, maker and the rest are
// left to the other providers and merged in by the scanner; this one
// contributes the product code, series, release date, cover and,
// above all, the actress names.
export class ShiroutonameProvider implements Provider {
  name = 'shiroutoname'
  domain = 'https://shiroutoname.com'

  async getMetadata(url: string): Promise<Metadata | undefined> {
    const page = await openPage(url)
    if (page.isClosed()) {
      return
    }
    try {
      const rows = await page
        .$$eval('.post-area > .details .flex', (elements) =>
          elements.map((row) => ({
            header: row.firstElementChild?.textContent
              .replace(/：$/, '')
              .trim(),
            content: row.lastElementChild?.textContent.trim(),
          })),
        )
        .catch(() => [])
      const id = rows.find(({ header }) => header === '品番')?.content
      if (!id) {
        return
      }
      const actors = uniq(
        await page
          .$$eval(
            '.post-area > .details .actress-name a.mlink:not(.sbuy)',
            (anchors) => anchors.map((a) => a.textContent.trim()),
          )
          .catch(() => [] as string[]),
      ).filter(Boolean)
      return {
        url: page.url(),
        type: 'jav',
        id,
        series: rows.find(({ header }) => header === 'シリーズ')?.content,
        releaseDate: ((val) => (val ? new Date(val).getTime() : val))(
          rows.find(({ header }) => header === '配信日')?.content,
        ),
        cover: await page
          .$eval(
            'img.p-thumb',
            (el) => el.getAttribute('data-src') ?? el.getAttribute('src'),
          )
          .catch(() => undefined),
        actors: actors.map((jpName) => ({ jpName })),
      } as Metadata
    } finally {
      await closePage(page)
    }
  }

  async getCandidates(id: string) {
    const page = await openPage(`${this.domain}/?s=${encodeURIComponent(id)}`)
    if (page.isClosed()) {
      return { urls: [] }
    }
    return await page
      .$$eval('article', (articles) =>
        articles.flatMap((article) => {
          const code = article
            .querySelector('.product-title-name')
            ?.textContent.trim()
          if (!code) {
            return []
          }
          const href = article
            .querySelector('.product-title-name a, figure a')
            ?.getAttribute('href')
          return href ? [{ code, href }] : []
        }),
      )
      .then((results) =>
        results
          .filter(({ code }) => code.toUpperCase() === id.toUpperCase())
          .map(({ href }) => href),
      )
      .then(compact)
      .then(uniq)
      .then((urls) => ({ urls }))
      .finally(() => closePage(page))
  }
}
