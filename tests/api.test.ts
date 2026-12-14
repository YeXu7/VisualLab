import { request as httpRequest } from 'node:http'
import { Duplex, PassThrough } from 'node:stream'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { vaultPlugin } from '../src/server/vaultPlugin'

const meta = {
  id: 'example', index: '1', title: '标本', category: 'motion', tags: [],
  defaultPreviewBg: 'grid', createdAt: '2026-12-13',
}
let root: string
let server: ViteDevServer | undefined
let origin: string | undefined

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'visual-lab-api-'))
  mkdirSync(join(root, 'vault'))
  server = await createServer({
    root, configFile: false, plugins: [vaultPlugin()], base: '/lab/', logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, watch: { usePolling: true } },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    await server.listen()
  } catch (error) {
    const failure = error as NodeJS.ErrnoException
    if (failure.code !== 'EPERM' || failure.syscall !== 'listen') throw error
    console.warn('TCP listen denied. Testing the Vite HTTP server over in-memory streams.')
    return
  }
  const address = server.httpServer?.address()
  if (!address || typeof address === 'string') throw new Error('测试服务未监听 TCP')
  origin = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  try {
    await server?.close()
  } finally {
    if (root) rmSync(root, { recursive: true, force: true })
  }
})

const api = '/api/assets'
// Keep Node's HTTP parser and the real Vite middleware when loopback binding is denied.
function request(path: string, options: { method?: string; headers?: Record<string,string>; body?: string } = {}) {
  if (origin) return fetch(origin + path, options)
  const outgoing = new PassThrough()
  const incoming = new PassThrough()
  const client = Duplex.from({ readable: incoming, writable: outgoing })
  const peer = Duplex.from({ readable: outgoing, writable: incoming })
  server!.httpServer!.emit('connection', peer)
  return new Promise<Response>((resolve, reject) => {
    const req = httpRequest({
      path, method: options.method, headers: options.headers,
      createConnection: () => client,
    }, res => {
      const chunks: Buffer[] = []
      res.on('data', chunk => chunks.push(chunk))
      res.on('error', reject)
      res.on('end', () => {
        const headers = new Headers()
        for (let i = 0; i < res.rawHeaders.length; i += 2) headers.append(res.rawHeaders[i], res.rawHeaders[i+1])
        resolve(new Response(res.statusCode === 204 ? null : Buffer.concat(chunks), { status: res.statusCode, headers }))
      })
    })
    req.on('error', reject)
    req.end(options.body)
  })
}
const send = (method: string, path: string, body: unknown) =>
  request(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

test('serves local CRUD, media, upload size limits and traversal errors over HTTP', async () => {
  expect(await (await request(api)).json()).toEqual({ mode: 'local', assets: [] })
  expect((await send('POST', api, { meta, demoCode: '<canvas></canvas>' })).status).toBe(201)
  const uploadPath = `${api}/example/upload`
  const response = await send('POST', uploadPath, {
    filename: 'cover.webp', data: Buffer.alloc(5 * 1024 ** 2 + 1).toString('base64'), target: 'cover',
  })
  expect(response.status).toBe(201)
  expect(await response.json()).toMatchObject({
    warning: '媒体文件超过 5MB', asset: { coverUrl: './vault/example/media/cover.webp' },
  })
  const tooLarge = await send('POST', uploadPath, {
    filename: 'large.mp4', data: Buffer.alloc(30 * 1024 ** 2 + 1).toString('base64'),
  })
  expect(tooLarge.status).toBe(413)
  const media = await request('/lab/vault/example/media/cover.webp', { headers: { Range: 'bytes=0-3' } })
  expect(media.status).toBe(206)
  expect(media.headers.get('content-type')).toBe('image/webp')
  expect((await media.arrayBuffer()).byteLength).toBe(4)
  const demo = await request('/lab/vault/example/demo.html')
  expect(demo.headers.get('content-security-policy')).toBe('sandbox allow-scripts')
  expect(await demo.text()).toBe('<canvas></canvas>')
  expect((await request('/lab/vault/example/media/%2e%2e%2fmeta.json')).status).toBe(400)
  expect((await request(`${api}/%2e%2e%2fexample`, { method: 'DELETE' })).status).toBe(400)
  expect((await request(`${api}/example`, {
    method: 'DELETE', headers: { Origin: 'https://elsewhere.example' },
  })).status).toBe(403)
  expect(await (await send('PUT', `${api}/example`, { notes: '已修改' })).json())
    .toMatchObject({ notes: '已修改' })
  expect((await request(`${api}/example`, { method: 'DELETE' })).status).toBe(204)
  expect(await (await request(api)).json()).toEqual({ mode: 'local', assets: [] })
})

test('sends vault:updated on a direct filesystem write', async () => {
  const assetDir = join(root, 'vault', meta.id)
  mkdirSync(assetDir)
  writeFileSync(join(assetDir, 'meta.json'), JSON.stringify({ ...meta, hasLiveDemo: false }))
  await vi.waitFor(() => {
    expect(Object.keys(server!.watcher.getWatched()).some((path) => path.endsWith('/vault/example'))).toBe(true)
  }, { timeout: 2500 })
  const spy = vi.spyOn(server!.ws, 'send')
  try {
    writeFileSync(join(assetDir, 'notes.md'), '直接写入')
    await vi.waitFor(() => expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      type: 'custom', event: 'vault:updated',
    })), { timeout: 2500 })
    expect(await (await request(api)).json()).toMatchObject({ assets: [{ notes: '直接写入' }] })
  } finally {
    spy.mockRestore()
  }
})
