import type { AssetCategory, AssetRecord } from '../types/assets'

export interface AssetFilters {
  query?: string
  category?: AssetCategory | 'all'
  liveOnly?: boolean
  tags?: readonly string[]
}

const normalize = (value: string) => value.normalize('NFKC').trim().toLowerCase()

export function filterAssets(assets: readonly AssetRecord[], filters: AssetFilters = {}): AssetRecord[] {
  const terms = normalize(filters.query ?? '').split(/\s+/).filter(Boolean)
  const tags = (filters.tags ?? []).map(normalize).filter(Boolean)
  return assets.filter((asset) => {
    if (filters.category && filters.category !== 'all' && asset.category !== filters.category) return false
    if (filters.liveOnly && !asset.hasLiveDemo) return false
    const assetTags = asset.tags.map(normalize)
    if (!tags.every((tag) => assetTags.includes(tag))) return false
    const fields = [
      asset.title, asset.skillName ?? '', asset.subtitle ?? '', ...assetTags, ...asset.techStack ?? [], asset.notes, asset.prompt,
    ].map(normalize)
    return terms.every((term) => fields.some((field) => field.includes(term)))
  })
}

export function topTags(assets: readonly AssetRecord[], limit = 10): { tag: string; count: number }[] {
  const tags = new Map<string, { tag: string; count: number }>()
  for (const asset of assets) {
    const seen = new Set<string>()
    for (const label of asset.tags) {
      const key = normalize(label)
      if (!key || seen.has(key)) continue
      seen.add(key)
      const entry = tags.get(key)
      if (entry) entry.count++
      else tags.set(key, { tag: label.trim(), count: 1 })
    }
  }
  return [...tags.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-CN'))
    .slice(0, Math.max(0, limit))
}
