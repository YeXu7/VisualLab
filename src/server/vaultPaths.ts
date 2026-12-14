import { lstatSync } from 'node:fs'
import { extname, isAbsolute, relative, resolve, sep } from 'node:path'

export class VaultError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
  }
}

export const slug = /^[a-z0-9][a-z0-9-]{0,63}$/
export const MEDIA_WARNING_BYTES = 5 * 1024 ** 2
export const MEDIA_LIMIT_BYTES = 30 * 1024 ** 2

export const mediaTypes: Readonly<Record<string, string>> = {
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.avif': 'image/avif',
  '.bmp': 'image/bmp', '.ico': 'image/x-icon', '.mp4': 'video/mp4',
  '.webm': 'video/webm', '.m4v': 'video/mp4', '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
}

export function mediaType(name: string): string | undefined {
  return mediaTypes[extname(name).toLowerCase()]
}

function isSafeSegment(segment: string): boolean {
  return segment.length > 0 && segment !== '.' && segment !== '..'
    && !/[\\/:\u0000-\u001f\u007f]/u.test(segment)
}

export function isMediaPath(path: string): boolean {
  const parts = path.split('/')
  return parts.length >= 2 && parts[0] === 'media' && parts.every(isSafeSegment)
    && Boolean(mediaType(parts.at(-1)!))
}

export function scopedPath(root: string, ...segments: string[]): string {
  const base = resolve(root)
  const target = resolve(base, ...segments)
  const local = relative(base, target)
  if (local === '..' || local.startsWith(`..${sep}`) || isAbsolute(local)
      || !segments.every(isSafeSegment)) {
    throw new VaultError(400, '路径超出允许范围')
  }
  let current = base
  for (const segment of ['', ...segments]) {
    current = resolve(current, segment)
    if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new VaultError(400, '素材路径不允许使用符号链接')
    }
  }
  return target
}

export function sanitizeMediaName(name: string): string {
  if (!isSafeSegment(name) || !mediaType(name)) {
    throw new VaultError(400, '媒体文件名或后缀无效')
  }
  const extension = extname(name)
  const stem = name.slice(0, -extension.length).normalize('NFC')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '')
  return (Array.from(stem).slice(0, 48).join('') || 'media') + extension.toLowerCase()
}
