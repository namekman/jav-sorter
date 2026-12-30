import { closeChromePage, openChromePage } from '../../lib/chrome'
import type { Page } from '../../lib/chrome'
import type { Provider } from '../Provider'
import type { Metadata } from '@/model/Metadata'

// FD2 sits behind a Cloudflare challenge that Blood Browser cannot pass,
// so this provider goes through a normally launched Chrome instead (see
// lib/chrome). If no Chrome is available its calls fail and the scanner's
// allSettled handling simply moves on to the other FC2 providers.
export class FD2Provider implements Provider {
  name = 'fd2'
  domain = 'https://fd2ppv.cc'

  private async getContentMetadata(page: Page) {
    const title = await page
      .waitForSelector('.work-brief', { timeout: 15000 })
      .then(() => page.$eval('.work-brief', (el) => el.textContent.trim()))
      .catch(() => undefined)
    if (!title || (await page.title()).includes('Page Not Found')) {
      return
    }
    const id = ((parts) => parts[parts.length - 1])(
      page.url().split('/').filter(Boolean),
    )
    const rows = await page.$eval('.work-info-section .work-meta', (row) => {
      const elements = [...row.children]
      const chunks = [...Array(Math.ceil(elements.length / 2))].map((_) =>
        elements.splice(0, 2),
      )
      return chunks.map((chunk) => ({
        header: chunk[0].textContent.trim(),
        content: chunk[1].textContent.trim(),
      }))
    })
    // The image section holds a plain newline-separated URL list, not
    // <img> tags: the first is the cover, the rest are screenshots.
    const images = await page
      .$eval('.work-image-section', (el) => el.textContent)
      .then((text) =>
        text.split(/\s+/).filter((part) => part.startsWith('http')),
      )
      .catch(() => [] as string[])
    return {
      url: page.url(),
      type: 'fc2',
      id: `FC2PPV-${id}`,
      title,
      genres: await page
        .$$eval('.work-tags a', (arr) => arr.map((el) => el.textContent))
        .then((genres) => genres.map((genre) => genre.trim()).filter(Boolean)),
      runTime: rows
        .find(({ header }) => header === '収録時間')
        ?.content.split(':')
        .slice(0, -1)
        .reverse()
        .reduce((acc, curr, idx) => acc + +curr * 60 ** idx, 0),
      releaseDate: ((val) => (val ? new Date(val).getTime() : val))(
        rows.find(({ header }) => header === '配信日')?.content,
      ),
      cover: images[0],
      screenshots: images.slice(1),
      maker: rows.find(({ header }) => header === 'メーカー')?.content,
      label: rows.find(({ header }) => header === '販売者')?.content,
      series: rows.find(({ header }) => header === '販売者')?.content,
      actors: (
        await page.$$eval('.artist-name a', (els) =>
          els.map((el) => el.textContent),
        )
      ).map((jpName) => ({ enName: jpName, jpName })),
    } as Metadata
  }

  async getMetadata(url: string) {
    const page = await openChromePage(url)
    return await this.getContentMetadata(page).finally(() => {
      closeChromePage(page)
    })
  }

  async getCandidates(id: string) {
    // Scan ids can carry a trailing separator (e.g. "5030308_").
    const result = id.match(/([0-9]+)(-[0-9])?_?$/)
    if (result) {
      const [, movieId, part] = result
      return { urls: [`${this.domain}/articles/${movieId}/`], part: -+part }
    }
    return { urls: [] }
  }
}
