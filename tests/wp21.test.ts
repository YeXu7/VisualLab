import { expect, test, vi } from 'vitest'
import { assetMetaSchema, createSchema, updateSchema } from '../src/server/vaultSchema'
import { defaultParamValues, formatParamValue, hasCustomParams, setParams } from '../src/lib/sandboxBridge'
import type { AssetMeta, AssetParam } from '../src/types/assets'

const meta: AssetMeta = {
  id: 'example', index: '1', title: '标本', category: 'motion', tags: [],
  hasLiveDemo: false, defaultPreviewBg: 'dark', createdAt: '2026-12-13',
}
const range = { type: 'range' as const, min: 0, max: 2, step: 0.1, default: 1, unit: 'x' }
const speed: AssetParam = { key: '速度', value: '1.0x', id: 'speed', control: range }
const density: AssetParam = { key: '密度', value: '8', control: { ...range, max: 20, default: 8, unit: undefined } }
const staticParam: AssetParam = { key: '颜色', value: '蓝色', id: 'color' }

test('all schemas retain optional metadata, mixed references and both static and range parameters', () => {
  const extension = {
    references: ['media/old.webp', { path: 'media/ref.mp4', title: '参考', note: '批注', source: '作者',
      sourceUrl: 'https://example.com/work', aspectRatio: 0.75 }],
    originType: 'deconstructed', gapNote: '取舍', params: [speed, density, staticParam],
  }
  expect(assetMetaSchema.parse({ ...meta, ...extension })).toMatchObject(extension)
  expect(createSchema.parse({ meta: { ...meta, ...extension } }).meta).toMatchObject(extension)
  expect(updateSchema.parse({ meta: extension }).meta).toEqual(extension)
  expect(updateSchema.parse({ meta: { references: null } }).meta).toEqual({ references: null })
  expect(assetMetaSchema.parse(meta)).toEqual(meta)
  expect(updateSchema.safeParse({ meta: { references: [{ path: 'media/a.png', sourceUrl: 'http://example.com' }] } }).success).toBe(true)
})

test.each(['ftp://example.com', 'javascript:alert(1)', 'data:image/png;base64,a', '/relative', 'not a URL', 'https://'])
  ('rejects invalid reference sourceUrl %s', sourceUrl => {
    const patch = { references: [{ path: 'media/ref.png', sourceUrl }] }
    expect(assetMetaSchema.safeParse({ ...meta, ...patch }).success).toBe(false)
    expect(createSchema.safeParse({ meta: { ...meta, ...patch } }).success).toBe(false)
    expect(updateSchema.safeParse({ meta: patch }).success).toBe(false)
  })

test.each([
  { path: 'other/ref.png' }, { path: 'media/../ref.png' }, { path: 'media/ref.html' },
  { path: 'media/ref.png', aspectRatio: 0 }, { path: 'media/ref.png', aspectRatio: -1 },
  { path: 'media/ref.png', aspectRatio: Infinity }, { title: 'missing path' },
])('rejects malformed structured references %j', reference => {
  expect(updateSchema.safeParse({ meta: { references: [reference] } }).success).toBe(false)
})

test.each([
  { min: 2 }, { min: 3 }, { step: 0 }, { step: -1 }, { default: -1 }, { default: 3 },
  { max: Infinity }, { default: NaN }, { type: 'select' }, { unit: 42 },
])('rejects invalid range control %j', patch => {
  const extension = { params: [{ ...speed, control: { ...range, ...patch } }] }
  expect(assetMetaSchema.safeParse({ ...meta, ...extension }).success).toBe(false)
  expect(updateSchema.safeParse({ meta: extension }).success).toBe(false)
})

test('validates origin, gap note, optional id and inclusive range endpoints', () => {
  for (const patch of [{ originType: 'copied' }, { gapNote: 3 }, { params: [{ ...speed, id: ' ' }] }]) {
    expect(updateSchema.safeParse({ meta: patch }).success).toBe(false)
  }
  for (const value of [range.min, range.max]) {
    expect(updateSchema.safeParse({ meta: { originType: 'original', params: [{ ...speed, control: { ...range, default: value } }] } }).success).toBe(true)
  }
})

test('posts only finite parameter values to the opaque-origin frame and ignores empty inputs', () => {
  const postMessage = vi.fn()
  const frame = { contentWindow: { postMessage } } as unknown as HTMLIFrameElement
  setParams(frame, { speed: 0, density: 14, hue: -1, invalid: NaN, infinite: Infinity, negativeInfinite: -Infinity })
  expect(postMessage).toHaveBeenCalledExactlyOnceWith({
    type: 'visual-lab:set-params', params: { speed: 0, density: 14, hue: -1 },
  }, '*')
  setParams(frame, {})
  setParams(frame, { speed: NaN })
  setParams(null, { speed: 1 })
  setParams({ contentWindow: null } as HTMLIFrameElement, { speed: 1 })
  expect(postMessage).toHaveBeenCalledTimes(1)
})

test('derives defaults, detects only finite changed slider values and formats them consistently', () => {
  const params = [speed, density, staticParam]
  expect(defaultParamValues()).toEqual({})
  expect(defaultParamValues(params)).toEqual({ speed: 1, 密度: 8 })
  expect(hasCustomParams(undefined, { speed: 0 })).toBe(false)
  expect(hasCustomParams(params, { speed: 1, 密度: 8, color: 1, unknown: 2 })).toBe(false)
  expect(hasCustomParams(params, { speed: NaN, 密度: Infinity })).toBe(false)
  expect(hasCustomParams(params, { speed: 0 })).toBe(true)
  expect(hasCustomParams(params, { 密度: 12 })).toBe(true)
  expect(formatParamValue(speed)).toBe('1.0x')
  expect(formatParamValue(speed, 1)).toBe('1.0x')
  expect(formatParamValue(speed, NaN)).toBe('1.0x')
  expect(formatParamValue(speed, 0)).toBe('0x')
  expect(formatParamValue(speed, 0.45)).toBe('0.45x')
  expect(formatParamValue(density, 12)).toBe('12')
  expect(formatParamValue(staticParam, 2)).toBe('蓝色')
})
