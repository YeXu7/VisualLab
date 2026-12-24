import { randomUUID } from 'node:crypto'
import {
  closeSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { extname, resolve } from 'node:path'
import type { AssetMeta, AssetRecord, MediaTarget, UploadResult } from '../types/assets'
import {
  isMediaPath, MEDIA_LIMIT_BYTES, MEDIA_WARNING_BYTES, sanitizeMediaName, scopedPath, slug, VaultError,
} from './vaultPaths'
import { assetMetaSchema, createSchema, parseInput, updateSchema } from './vaultSchema'

const textFiles = { notes: 'notes.md', prompt: 'prompt.md', demoCode: 'demo.html' } as const
const textKeys = Object.keys(textFiles) as (keyof typeof textFiles)[]
const indexOrder = new Intl.Collator('en', { numeric: true })

function fileExists(file: string): boolean {
  const stats = lstatSync(file, { throwIfNoEntry: false })
  if (stats && !stats.isFile()) throw new VaultError(400, '素材文件路径必须指向普通文件')
  return Boolean(stats)
}

const readOptional = (file: string) => fileExists(file) ? readFileSync(file, 'utf8') : undefined
const serializeMeta = (meta: AssetMeta) => JSON.stringify(meta, null, 2) + '\n'

function writeAtomic(dir: string, name: string, value: string): void {
  const target = scopedPath(dir, name)
  const staging = scopedPath(dir, `.write-${randomUUID()}`)
  try {
    writeFileSync(staging, value, { flag: 'wx' })
    renameSync(staging, target)
  } finally {
    rmSync(staging, { force: true })
  }
}

function validateMedia(dir: string, meta: AssetMeta): void {
  const references = (meta.references ?? []).map(entry => typeof entry === 'string' ? entry : entry.path)
  for (const path of [meta.cover, ...references]) {
    if (path !== undefined && !fileExists(scopedPath(dir, ...path.split('/')))) {
      throw new VaultError(400, `媒体文件不存在：${path}`)
    }
  }
}

function toRecord(
  dir: string,
  meta: AssetMeta,
  texts: Pick<AssetRecord, 'notes' | 'prompt' | 'demoCode'>,
): AssetRecord {
  validateMedia(dir, meta)
  const url = (path: string) => `./vault/${meta.id}/${path.split('/').map(encodeURIComponent).join('/')}`
  const hasLiveDemo = texts.demoCode.trim().length > 0
  const references = (meta.references ?? []).map(entry => {
    const item = typeof entry === 'string' ? { path: entry } : entry
    return { ...item, url: url(item.path) }
  })
  return {
    ...meta, ...texts, hasLiveDemo,
    demoUrl: hasLiveDemo ? url('demo.html') : undefined,
    coverUrl: meta.cover ? url(meta.cover) : undefined,
    referenceItems: references.length || !meta.cover ? references : [{ path: meta.cover, url: url(meta.cover) }],
    referenceUrls: references.map(item => item.url),
  }
}

export function createVault(vaultRoot: string) {
  const root = resolve(vaultRoot)
  scopedPath(root)

  function directory(id: string, required = true): string {
    if (!slug.test(id)) throw new VaultError(400, '素材 ID 必须是合法 slug')
    const dir = scopedPath(root, id)
    if (required && !lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
      throw new VaultError(404, '素材不存在')
    }
    return dir
  }

  function read(id: string): AssetRecord {
    const dir = directory(id)
    const raw = readOptional(scopedPath(dir, 'meta.json'))
    if (raw === undefined) throw new VaultError(404, '素材缺少 meta.json')
    let data: unknown
    try {
      data = JSON.parse(raw)
    } catch {
      throw new VaultError(400, 'meta.json 不是合法的 JSON')
    }
    const meta = parseInput(assetMetaSchema, data)
    if (meta.id !== id) throw new VaultError(400, 'meta.json 的 id 必须与目录名一致')
    return toRecord(dir, meta, {
      notes: readOptional(scopedPath(dir, textFiles.notes)) ?? '',
      prompt: readOptional(scopedPath(dir, textFiles.prompt)) ?? '',
      demoCode: readOptional(scopedPath(dir, textFiles.demoCode)) ?? '',
    })
  }

  function scan(): AssetRecord[] {
    const base = scopedPath(root)
    if (!lstatSync(base, { throwIfNoEntry: false })) return []
    const assets = readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && slug.test(entry.name)
        && lstatSync(scopedPath(base, entry.name, 'meta.json'), { throwIfNoEntry: false }))
      .map((entry) => {
        try {
          return read(entry.name)
        } catch (error) {
          throw new VaultError(error instanceof VaultError ? error.status : 500,
            `${entry.name}: ${error instanceof Error ? error.message : '读取素材失败'}`)
        }
      })
    return assets.sort((a, b) => b.createdAt.localeCompare(a.createdAt)
      || indexOrder.compare(b.index, a.index) || b.id.localeCompare(a.id))
  }

  function create(input: unknown): AssetRecord {
    const { meta, notes = '', prompt = '', demoCode = '' } = parseInput(createSchema, input)
    const target = directory(meta.id, false)
    if (lstatSync(target, { throwIfNoEntry: false })) throw new VaultError(409, '素材 ID 已存在')
    mkdirSync(scopedPath(root), { recursive: true })
    const staging = scopedPath(root, `.create-${randomUUID()}`)
    mkdirSync(staging)
    try {
      mkdirSync(scopedPath(staging, 'media'))
      const record = toRecord(staging, meta, { notes, prompt, demoCode })
      for (const key of textKeys) writeFileSync(scopedPath(staging, textFiles[key]), record[key])
      writeFileSync(scopedPath(staging, 'meta.json'), serializeMeta({ ...meta, hasLiveDemo: record.hasLiveDemo }))
      renameSync(staging, target)
      return record
    } finally {
      rmSync(staging, { recursive: true, force: true })
    }
  }

  function update(id: string, input: unknown): AssetRecord {
    const patch = parseInput(updateSchema, input)
    const current = read(id)
    const dir = directory(id)
    const merge = { ...current, ...patch.meta }
    const meta = parseInput(assetMetaSchema, {
      ...merge, originType: merge.originType ?? undefined, skillName: merge.skillName || undefined, cover: merge.cover ?? undefined, references: merge.references ?? undefined,
    })
    const record = toRecord(dir, meta, {
      notes: patch.notes ?? current.notes,
      prompt: patch.prompt ?? current.prompt,
      demoCode: patch.demoCode ?? current.demoCode,
    })
    const changed: { name: string; previous?: string }[] = []
    try {
      for (const key of textKeys) {
        if (patch[key] === undefined) continue
        const name = textFiles[key]
        const previous = readOptional(scopedPath(dir, name))
        writeAtomic(dir, name, record[key])
        changed.push({ name, previous })
      }
      writeAtomic(dir, 'meta.json', serializeMeta({ ...meta, hasLiveDemo: record.hasLiveDemo }))
    } catch (error) {
      for (const { name, previous } of changed.reverse()) {
        if (previous === undefined) rmSync(scopedPath(dir, name), { force: true })
        else writeAtomic(dir, name, previous)
      }
      throw error
    }
    return record
  }

  function remove(id: string): void {
    const dir = directory(id)
    const staging = scopedPath(root, `.delete-${randomUUID()}`)
    renameSync(dir, staging)
    rmSync(staging, { recursive: true })
  }

  function upload(id: string, name: string, bytes: Buffer, target?: MediaTarget): UploadResult {
    if (bytes.length > MEDIA_LIMIT_BYTES) throw new VaultError(413, '媒体文件超过 30MB 上限')
    if (!bytes.length) throw new VaultError(400, '媒体文件不能为空')
    const safeName = sanitizeMediaName(name)
    const current = read(id)
    const dir = directory(id)
    const mediaDir = scopedPath(dir, 'media')
    mkdirSync(mediaDir, { recursive: true })
    const extension = extname(safeName)
    let candidate = safeName
    let number = 2
    while (lstatSync(scopedPath(mediaDir, candidate), { throwIfNoEntry: false })) {
      candidate = `${safeName.slice(0, -extension.length)}-${number++}${extension}`
    }
    const path = `media/${candidate}`
    const file = scopedPath(mediaDir, candidate)
    let created = false
    try {
      const descriptor = openSync(file, 'wx')
      created = true
      try {
        writeFileSync(descriptor, bytes)
      } finally {
        closeSync(descriptor)
      }
      let asset = current
      if (target === 'cover') asset = update(id, { meta: { cover: path } })
      if (target === 'reference') asset = update(id, { meta: { references: [...current.references ?? [], path] } })
      return { asset, path, warning: bytes.length > MEDIA_WARNING_BYTES ? '媒体文件超过 5MB' : undefined }
    } catch (error) {
      if (created) rmSync(file, { force: true })
      throw error
    }
  }

  function staticFile(id: string, path: string): string {
    if (path !== 'demo.html' && !isMediaPath(path)) {
      throw new VaultError(400, '素材静态路径无效')
    }
    const file = scopedPath(directory(id), ...path.split('/'))
    if (!fileExists(file)) throw new VaultError(404, '素材文件不存在')
    return file
  }

  return { scan, create, update, delete: remove, upload, staticFile }
}
