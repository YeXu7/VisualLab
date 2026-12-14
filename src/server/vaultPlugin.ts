import { createReadStream, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { relative, resolve, sep } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'
import { z } from 'zod'
import { buildManifest } from '../../scripts/build-manifest'
import { createVault } from './vaultEngine'
import { MEDIA_LIMIT_BYTES, mediaType, VaultError } from './vaultPaths'
import { parseInput } from './vaultSchema'

const JSON_LIMIT = 4 * 1024 ** 2
const UPLOAD_LIMIT = 4 * Math.ceil(MEDIA_LIMIT_BYTES / 3) + 4096
const uploadSchema = z.strictObject({
  filename: z.string().max(255),
  data: z.base64(),
  target: z.enum(['cover', 'reference']).optional(),
})

function json(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new VaultError(415, '请求需要 application/json')
  }
  if (Number(req.headers['content-length']) > limit) {
    req.resume()
    throw new VaultError(413, '请求体超过大小上限')
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > limit) {
      req.resume()
      throw new VaultError(413, '请求体超过大小上限')
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new VaultError(400, '请求体不是合法的 JSON')
  }
}

function decode(path: string): string {
  try {
    return decodeURIComponent(path)
  } catch {
    throw new VaultError(400, 'URL 编码无效')
  }
}

function checkOrigin(req: IncomingMessage): void {
  const origin = req.headers.origin
  if (origin === undefined) return
  if (origin !== `http://${req.headers.host}` && origin !== `https://${req.headers.host}`) {
    throw new VaultError(403, '素材写入需要同源请求')
  }
}

function serveFile(req: IncomingMessage, res: ServerResponse, file: string, demo: boolean): void {
  const size = statSync(file).size
  const headers: Record<string, string | number> = {
    'Content-Type': demo ? 'text/html; charset=utf-8' : mediaType(file)!,
    'Content-Length': size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  }
  // A direct visit to a local demo should have the same origin isolation as its iframe.
  if (demo) headers['Content-Security-Policy'] = 'sandbox allow-scripts'

  let start = 0
  let end = size - 1
  let status = 200
  if (!demo) {
    headers['Accept-Ranges'] = 'bytes'
    const range = req.headers.range
    const match = range?.match(/^bytes=(\d*)-(\d*)$/)
    if (match) {
      start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
      end = match[1] && match[2] ? Math.min(end, Number(match[2])) : end
      if (start > end || (!match[1] && !match[2])) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
        return
      }
      status = 206
      headers['Content-Length'] = end - start + 1
      headers['Content-Range'] = `bytes ${start}-${end}/${size}`
    }
  }
  res.writeHead(status, headers)
  if (req.method === 'HEAD' || size === 0) {
    res.end()
    return
  }
  const stream = createReadStream(file, { start, end })
  res.on('close', () => stream.destroy())
  stream.on('error', () => res.destroy())
  stream.pipe(res)
}

export function vaultPlugin(): Plugin {
  let config: ResolvedConfig
  let root: string
  function inVault(file: string): boolean {
    const path = relative(root, file)
    return Boolean(path) && path !== '..' && !path.startsWith(`..${sep}`)
  }
  return {
    name: 'visual-lab-vault',
    configResolved(resolved) {
      config = resolved
      root = resolve(config.root, 'vault')
    },
    configureServer(server) {
      const vault = createVault(root)
      let timer: ReturnType<typeof setTimeout> | undefined
      const watch = (_event: string, file: string) => {
        if (resolve(file) !== root && !inVault(resolve(file))) return
        clearTimeout(timer)
        timer = setTimeout(() => server.ws.send({ type: 'custom', event: 'vault:updated', data: {} }), 100)
      }
      server.watcher.add(root).on('all', watch)
      server.httpServer?.once('close', () => {
        clearTimeout(timer)
        server.watcher.off('all', watch)
      })

      server.middlewares.use((req, res, next) => {
        let path = (req.url ?? '/').split('?')[0]
        if (config.base !== '/' && path.startsWith(config.base)) {
          path = path.slice(config.base.length - 1)
        }
        const api = path === '/api/assets' || path.startsWith('/api/assets/')
        const staticAsset = path.startsWith('/vault/')
        if (!api && !staticAsset) return next()

        async function handle(): Promise<void> {
          if (staticAsset) {
            if (req.method !== 'GET' && req.method !== 'HEAD') throw new VaultError(405, '方法不受支持')
            const [, , id, ...parts] = path.split('/')
            const assetPath = parts.map(decode).join('/')
            const file = vault.staticFile(decode(id), assetPath)
            serveFile(req, res, file, assetPath === 'demo.html')
            return
          }

          const method = req.method
          if (method !== 'GET' && method !== 'HEAD') checkOrigin(req)
          if (path === '/api/assets') {
            if (method === 'GET') return json(res, 200, { mode: 'local', assets: vault.scan() })
            if (method === 'POST') return json(res, 201, vault.create(await readJson(req, JSON_LIMIT)))
            throw new VaultError(405, '方法不受支持')
          }
          const match = path.match(/^\/api\/assets\/([^/]+)(\/upload)?$/)
          if (!match) throw new VaultError(404, '接口不存在')
          const id = decode(match[1])
          if (match[2]) {
            if (method !== 'POST') throw new VaultError(405, '方法不受支持')
            const body = parseInput(uploadSchema, await readJson(req, UPLOAD_LIMIT))
            const bytes = Buffer.from(body.data, 'base64')
            return json(res, 201, vault.upload(id, body.filename, bytes, body.target))
          }
          if (method === 'PUT') return json(res, 200, vault.update(id, await readJson(req, JSON_LIMIT)))
          if (method === 'DELETE') {
            vault.delete(id)
            res.writeHead(204).end()
            return
          }
          throw new VaultError(405, '方法不受支持')
        }

        void handle().catch((error: unknown) => {
          if (error instanceof VaultError) return json(res, error.status, { error: error.message })
          server.config.logger.error(error instanceof Error ? error.message : String(error))
          json(res, 500, { error: '读取或写入素材失败' })
        })
      })
    },
    handleHotUpdate({ file }) {
      if (inVault(file)) return []
    },
    writeBundle(options) {
      buildManifest(root, resolve(config.root, options.dir ?? config.build.outDir))
    },
  }
}
