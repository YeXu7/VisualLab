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
  expect(vault.scan().map(({ id }) => id)).toEqual(['early', 'silk-light', 'late'])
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
