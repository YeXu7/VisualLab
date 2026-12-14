import { afterEach, expect, test, vi } from 'vitest'
import { createAsset, fetchAssets, isLocalEditMode, uploadMedia } from '../src/lib/vaultClient'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('uses the build base for the public manifest and prevents writes', async () => {
  vi.stubEnv('DEV', false)
  vi.stubEnv('BASE_URL', './')
  const manifest = { mode: 'public', assets: [] }
  const fetchMock = vi.fn(async () => Response.json(manifest))
  vi.stubGlobal('fetch', fetchMock)
  expect(isLocalEditMode()).toBe(false)
  expect(await fetchAssets()).toEqual(manifest)
  expect(fetchMock).toHaveBeenCalledWith('./assets-manifest.json', expect.anything())
  await expect(createAsset({
    meta: {
      id: 'test', title: 'test', index: '1', category: 'style',
      tags: [], defaultPreviewBg: 'paper', createdAt: '2026-12-13',
    },
  })).rejects.toThrow('只读')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('fetches the local API and uses Base64 JSON for uploads', async () => {
  vi.stubEnv('DEV', true)
  const local = { mode: 'local', assets: [] }
  const fetchMock = vi.fn(async () => Response.json(local))
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('FileReader', class extends EventTarget {
    result = ''
    readAsDataURL() {
      this.result = 'data:image/webp;base64,YQ=='
      this.dispatchEvent(new Event('load'))
    }
  })
  expect(isLocalEditMode()).toBe(true)
  expect(await fetchAssets()).toEqual(local)
  expect(fetchMock).toHaveBeenCalledWith('/api/assets', expect.anything())
  await uploadMedia('example', new File(['a'], 'cover.webp'), 'cover')
  expect(fetchMock).toHaveBeenLastCalledWith('/api/assets/example/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: 'cover.webp', data: 'YQ==', target: 'cover' }),
  })
})
