export type AssetCategory = 'motion' | 'style'

export interface AssetMeta {
  id: string
  index: string
  title: string
  subtitle?: string
  category: AssetCategory
  skillName?: string
  subType?: string
  tags: string[]
  techStack?: string[]
  hasLiveDemo: boolean
  defaultPreviewBg: 'dark' | 'paper' | 'grid'
  aspectRatio?: number
  cover?: string
  references?: string[]
  source?: string
  createdAt: string
  palette?: string[]
  modelHint?: string
  params?: { key: string; value: string }[]
}

export interface AssetRecord extends AssetMeta {
  notes: string
  prompt: string
  demoCode: string
  demoUrl?: string
  coverUrl?: string
  referenceUrls: string[]
}

export interface AssetCollection {
  mode: 'local' | 'public'
  assets: AssetRecord[]
}

interface AssetText {
  notes?: string
  prompt?: string
  demoCode?: string
}

export interface CreateAssetInput extends AssetText {
  meta: Omit<AssetMeta, 'hasLiveDemo'> & { hasLiveDemo?: boolean }
}

export interface UpdateAssetInput extends AssetText {
  meta?: Partial<Omit<AssetMeta, 'id' | 'cover' | 'references'>> & {
    cover?: string | null
    references?: string[] | null
  }
}

export type MediaTarget = 'cover' | 'reference'

export interface UploadResult {
  path: string
  asset: AssetRecord
  warning?: string
}
