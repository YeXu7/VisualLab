import { randomUUID } from 'node:crypto'
import {
  copyFileSync, lstatSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createVault } from '../src/server/vaultEngine'
import { isMediaPath, scopedPath } from '../src/server/vaultPaths'
import type { AssetCollection } from '../src/types/assets'

function copyMedia(source: string, destination: string, parts: string[]): void {
  const from = scopedPath(source, ...parts)
  if (!lstatSync(from, { throwIfNoEntry: false })) return
  mkdirSync(scopedPath(destination, ...parts))
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const path = [...parts, entry.name]
    const file = scopedPath(source, ...path)
    if (entry.isDirectory()) copyMedia(source, destination, path)
    else if (entry.isFile() && isMediaPath(path.join('/'))) {
      copyFileSync(file, scopedPath(destination, ...path))
    }
  }
}

function contains(root: string, target: string): boolean {
  const path = relative(root, target)
  return !isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`)
}

export function buildManifest(vaultRoot: string, outputRoot: string): AssetCollection {
  const root = resolve(vaultRoot)
  const output = resolve(outputRoot)
  if (contains(root, output) || contains(output, root)) {
    throw new Error('构建目录与素材目录不能重叠')
  }
  const manifest: AssetCollection = { mode: 'public', assets: createVault(root).scan() }
  const target = scopedPath(output, 'vault')
  const manifestFile = scopedPath(output, 'assets-manifest.json')
  const staging = scopedPath(output, `.manifest-${randomUUID()}`)
  mkdirSync(staging, { recursive: true })
  try {
    const copy = scopedPath(staging, 'vault')
    mkdirSync(copy)
    for (const { id } of manifest.assets) {
      const source = scopedPath(root, id)
      const destination = scopedPath(copy, id)
      mkdirSync(destination)
      const demo = scopedPath(source, 'demo.html')
      if (lstatSync(demo, { throwIfNoEntry: false })?.isFile()) {
        copyFileSync(demo, scopedPath(destination, 'demo.html'))
      }
      copyMedia(source, destination, ['media'])
    }
    const nextManifest = scopedPath(staging, 'assets-manifest.json')
    writeFileSync(nextManifest, JSON.stringify(manifest, null, 2) + '\n')
    rmSync(target, { recursive: true, force: true })
    renameSync(copy, target)
    renameSync(nextManifest, manifestFile)
    return manifest
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const manifest = buildManifest('vault', 'dist')
  console.log(`Generated dist/assets-manifest.json (${manifest.assets.length} assets)`)
}
