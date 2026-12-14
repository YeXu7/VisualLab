import type {
  AssetCollection, AssetRecord, CreateAssetInput, MediaTarget, UpdateAssetInput, UploadResult,
} from '../types/assets'

function apiPath() {
  const base = new URL(import.meta.env.BASE_URL || '/', 'http://localhost/').pathname
  return base.replace(/\/+$/, '') + '/api/assets'
}

export function isLocalEditMode(): boolean {
  return import.meta.env.DEV
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options)
  if (!response.ok) {
    const body = await response.json().catch(() => undefined)
    throw new Error(body?.error ?? `素材请求失败（${response.status}）`)
  }
  if (response.status === 204) return undefined as T
  return response.json()
}

export function fetchAssets(signal?: AbortSignal): Promise<AssetCollection> {
  const path = isLocalEditMode() ? apiPath() : `${import.meta.env.BASE_URL}assets-manifest.json`
  return request(path, { signal })
}

export function subscribeToVaultUpdates(onUpdate: () => void): () => void {
  const hot = import.meta.env.DEV ? import.meta.hot : undefined
  hot?.on('vault:updated', onUpdate)
  return () => hot?.off('vault:updated', onUpdate)
}

function write<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (!isLocalEditMode()) return Promise.reject(new Error('公开展厅为只读模式'))
  return request(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

export function createAsset(input: CreateAssetInput): Promise<AssetRecord> {
  return write('POST', apiPath(), input)
}

export function updateAsset(id: string, input: UpdateAssetInput): Promise<AssetRecord> {
  return write('PUT', `${apiPath()}/${encodeURIComponent(id)}`, input)
}

export function deleteAsset(id: string): Promise<void> {
  return write('DELETE', `${apiPath()}/${encodeURIComponent(id)}`)
}

export async function uploadMedia(id: string, file: File, target?: MediaTarget): Promise<UploadResult> {
  if (!isLocalEditMode()) throw new Error('公开展厅为只读模式')
  if (file.size > 30 * 1024 ** 2) throw new Error('媒体文件超过 30MB 上限')
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => resolve(String(reader.result).split(',', 2)[1]))
    reader.addEventListener('error', () => reject(reader.error ?? new Error('读取媒体失败')))
    reader.readAsDataURL(file)
  })
  return write('POST', `${apiPath()}/${encodeURIComponent(id)}/upload`, { filename: file.name, data, target })
}
