import http from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { findBrokenImages } from './image-check'
import type { AddressInfo } from 'node:net'

describe('findBrokenImages', () => {
  let server: http.Server
  let base = ''

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === '/ok.jpg') {
        res.writeHead(200, { 'Content-Type': 'image/jpeg' })
        res.end('x')
      } else {
        res.writeHead(404)
        res.end()
      }
    })
    await new Promise<void>((resolve) => server.listen(0, resolve))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  it('reports 404s and unreachable hosts, keeps healthy images', async () => {
    const broken = await findBrokenImages(
      [
        `${base}/ok.jpg`,
        `${base}/gone.jpg`,
        'http://127.0.0.1:1/nothing.jpg',
        `${base}/ok.jpg`,
      ],
      { timeoutMs: 2000 },
    )
    expect(broken.sort()).toEqual(
      [`${base}/gone.jpg`, 'http://127.0.0.1:1/nothing.jpg'].sort(),
    )
  })

  it('handles an empty list', async () => {
    expect(await findBrokenImages([])).toEqual([])
  })
})
