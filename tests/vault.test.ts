import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { buildManifest } from '../scripts/build-manifest'
import { createVault } from '../src/server/vaultEngine'
import type { AssetMeta } from '../src/types/assets'

const meta: AssetMeta = {
  id: 'silk-light', index: '010', title: '丝绸光', category: 'motion', tags: ['光影'],
  hasLiveDemo: false, defaultPreviewBg: 'dark', createdAt: '2026-12-13',
}
let root: string
let vault: ReturnType<typeof createVault>

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'visual-lab-'))
  mkdirSync(join(root, 'vault'))
  vault = createVault(join(root, 'vault'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

test('rejects malformed slugs and media path traversal', () => {
  for (const id of ['../outside', 'UPPER', '-start', 'a/b', 'a'.repeat(65)]) {
    expect(() => vault.create({ meta: { ...meta, id } })).toThrow()
    expect(() => vault.delete(id)).toThrow()
  }
  expect(() => vault.create({ meta: { ...meta, cover: 'media/../../secret.webp' } })).toThrow()
  vault.create({ meta })
  expect(() => vault.upload(meta.id, '../test.webp', Buffer.from('image'))).toThrow()
  expect(() => vault.upload(meta.id, 'test.html', Buffer.from('html'))).toThrow()
  expect(() => vault.staticFile(meta.id, 'media/../meta.json')).toThrow()
  expect(vault.scan()[0].coverUrl).toBeUndefined()
})

test('blocks symlinked asset folders, files and media destinations', () => {
  const outside = join(root, 'outside')
  mkdirSync(outside)
  writeFileSync(join(outside, 'secret.webp'), 'secret')
  symlinkSync(outside, join(root, 'vault', 'linked'))
  expect(() => vault.delete('linked')).toThrow()
  vault.create({ meta })
  const media = join(root, 'vault', meta.id, 'media')
  rmSync(media, { recursive: true })
  symlinkSync(outside, media)
  expect(() => vault.upload(meta.id, 'secret.webp', Buffer.from('overwrite'))).toThrow()
  expect(() => vault.staticFile(meta.id, 'media/secret.webp')).toThrow()
  expect(readFileSync(join(outside, 'secret.webp'), 'utf8')).toBe('secret')
})

test('creates, partially updates and deletes assets with text files', () => {
  const asset = vault.create({ meta, prompt: '旧 prompt' })
  expect(asset.hasLiveDemo).toBe(false)
  expect(asset.demoUrl).toBeUndefined()
  for (const [name, value] of [['notes.md', ''], ['prompt.md', '旧 prompt'], ['demo.html', '']]) {
    expect(readFileSync(join(root, 'vault', meta.id, name), 'utf8')).toBe(value)
  }
  expect(() => vault.create({ meta })).toThrow()
  expect(() => vault.update(meta.id, { meta: { id: 'renamed' } } as never)).toThrow()
  const updated = vault.update(meta.id, { meta: { title: '新标题' }, notes: '拆解', demoCode: '<canvas></canvas>' })
  expect(updated).toMatchObject({
    title: '新标题', notes: '拆解', prompt: '旧 prompt', hasLiveDemo: true,
    demoUrl: './vault/silk-light/demo.html', demoCode: '<canvas></canvas>',
  })
  expect(vault.update(meta.id, { demoCode: '' }).hasLiveDemo).toBe(false)
  vault.delete(meta.id)
  expect(vault.scan()).toEqual([])
})

test('saves sanitized media and tracks covers, references and size rules', () => {
  vault.create({ meta })
  const large = Buffer.alloc(5 * 1024 ** 2 + 1)
  const result = vault.upload(meta.id, 'My Cover.WEBP', large, 'cover')
  expect(result.warning).toMatch(/5\s*MB/)
  expect(result.asset.cover).toBe('media/My-Cover.webp')
  expect(readFileSync(join(root, 'vault', meta.id, result.path)).equals(large)).toBe(true)
  expect(vault.upload(meta.id, 'My Cover.WEBP', Buffer.from('b'), 'reference').asset.references)
    .toEqual(['media/My-Cover-2.webp'])
  expect(() => vault.upload(meta.id, 'large.mp4', Buffer.alloc(30 * 1024 ** 2 + 1)))
    .toThrow(expect.objectContaining({ status: 413 }))
})

test('scans AI-written files and builds a public manifest and media tree', () => {
  vault.create({ meta: { ...meta, index: '2' } })
  vault.create({ meta: { ...meta, id: 'early', index: '2', createdAt: '2026-12-01' } })
  vault.create({ meta: { ...meta, id: 'late', index: '10' } })
  const dir = join(root, 'vault', meta.id)
  writeFileSync(join(dir, 'demo.html'), '<canvas>demo</canvas>')
  writeFileSync(join(dir, 'media', 'loop.mp4'), 'video')
  vault.update(meta.id, { meta: { references: ['media/loop.mp4'] } })
  expect(vault.scan().map(({ id }) => id)).toEqual(['late', 'silk-light', 'early'])
  const output = join(root, 'dist')
  const manifest = buildManifest(join(root, 'vault'), output)
  expect(manifest.mode).toBe('public')
  expect(JSON.parse(readFileSync(join(output, 'assets-manifest.json'), 'utf8'))).toEqual(manifest)
  expect(manifest.assets[1]).toMatchObject({
    hasLiveDemo: true, demoCode: '<canvas>demo</canvas>',
    referenceUrls: ['./vault/silk-light/media/loop.mp4'],
  })
  expect(readFileSync(join(output, 'vault', meta.id, 'demo.html'), 'utf8')).toBe('<canvas>demo</canvas>')
  expect(readFileSync(join(output, 'vault', meta.id, 'media', 'loop.mp4'), 'utf8')).toBe('video')
  vault.delete(meta.id)
  buildManifest(join(root, 'vault'), output)
  expect(() => readFileSync(join(output, 'vault', meta.id, 'demo.html'))).toThrow()
})

test('skillName survives create, partial updates and scan, and can be cleared', () => {
  vault.create({meta:{...meta,skillName:'original'}})
  expect(vault.scan()[0].skillName).toBe('original')
  vault.update(meta.id,{meta:{skillName:'new'}})
  expect(vault.update(meta.id,{notes:'notes'}).skillName).toBe('new')
  expect(() => vault.update(meta.id,{meta:{skillName:42}} as never)).toThrow()
  vault.update(meta.id,{meta:{skillName:''}})
  expect(vault.scan()[0].skillName).toBeUndefined()
})

test('normalizes mixed references in order and preserves metadata through updates, uploads and manifest builds', () => {
  vault.create({ meta })
  const dir = join(root, 'vault', meta.id)
  const cover = vault.upload(meta.id, 'cover.png', Buffer.from('cover'), 'cover').path
  const legacy = vault.upload(meta.id, 'legacy.webp', Buffer.from('legacy')).path
  const reference = {
    path: 'media/参考 图.png', title: '商业参考', note: '保留光影层次', source: 'Studio',
    sourceUrl: 'https://example.com/work', aspectRatio: 1.5,
  }
  writeFileSync(join(dir, reference.path), 'reference')
  const params = [{ key: '速度', value: '1x', id: 'speed', control: {
    type: 'range' as const, min: 0, max: 2, step: 0.1, default: 1, unit: 'x',
  } }]
  const references = [reference, legacy]
  const asset = vault.update(meta.id, { meta: {
    references, originType: 'deconstructed', gapNote: '近似光场', params,
  } })
  const referenceItems = [
    { ...reference, url: './vault/silk-light/media/%E5%8F%82%E8%80%83%20%E5%9B%BE.png' },
    { path: legacy, url: './vault/silk-light/media/legacy.webp' },
  ]
  expect(asset.referenceItems).toEqual(referenceItems)
  expect(asset.referenceUrls).toEqual(referenceItems.map(item => item.url))
  expect(asset.cover).toBe(cover)
  expect(vault.update(meta.id, { notes: '更新笔记' })).toMatchObject({ references, referenceItems, params })
  const appended = vault.upload(meta.id, 'next.webp', Buffer.from('next'), 'reference')
  expect(appended.asset.references).toEqual([...references, appended.path])
  expect(vault.upload(meta.id, 'new-cover.webp', Buffer.from('new cover'), 'cover').asset.references)
    .toEqual([...references, appended.path])
  const scanned = vault.scan()[0]
  expect(scanned).toMatchObject({ originType: 'deconstructed', gapNote: '近似光场', params })
  expect(scanned.referenceItems).toEqual([...referenceItems, {
    path: appended.path, url: './vault/silk-light/media/next.webp',
  }])
  const output = join(root, 'dist')
  const manifest = buildManifest(join(root, 'vault'), output)
  expect(manifest.assets[0]).toEqual(scanned)
  expect(JSON.parse(readFileSync(join(output, 'assets-manifest.json'), 'utf8')).assets[0].referenceItems)
    .toEqual(scanned.referenceItems)
  expect(readFileSync(join(output, 'vault', meta.id, reference.path), 'utf8')).toBe('reference')
  expect(() => vault.update(meta.id, { meta: { references: [{ path: 'media/missing.png' }] } })).toThrow(/媒体文件不存在/)
  expect(vault.scan()[0].references).toEqual([...references, appended.path])
})

test('falls back to the cover in referenceItems only when explicit references are empty', () => {
  expect(vault.create({ meta }).referenceItems).toEqual([])
  const { asset, path } = vault.upload(meta.id, 'cover.png', Buffer.from('cover'), 'cover')
  const fallback = [{ path, url: './vault/silk-light/media/cover.png' }]
  expect(asset.referenceItems).toEqual(fallback)
  expect(asset.referenceUrls).toEqual([])
  for (const references of [[], null]) {
    expect(vault.update(meta.id, { meta: { references } }).referenceItems).toEqual(fallback)
  }
  expect(vault.update(meta.id, { meta: { cover: null } }).referenceItems).toEqual([])
})

test('editor can clear an existing origin without losing other metadata', () => {
  vault.create({meta:{...meta,originType:'original',gapNote:'保留说明'}})
  vault.update(meta.id,{meta:{originType:null}})
  expect(vault.scan()[0].originType).toBeUndefined()
  expect(vault.scan()[0].gapNote).toBe('保留说明')
})
