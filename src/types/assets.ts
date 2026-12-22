export type AssetCategory = 'motion' | 'style'

export interface ReferenceItemInput {
  path: string
  title?: string
  tag?: string
  note?: string
  source?: string
  sourceUrl?: string
  aspectRatio?: number
}

export type ReferenceEntry = string | ReferenceItemInput

export interface ReferenceItemRecord extends ReferenceItemInput {
  url: string
}

export interface ParamControlRange {
  type: 'range'
  min: number
  max: number
  step: number
  default: number
  unit?: string
}

export interface AssetParam {
  key: string
  value: string
  id?: string
  control?: ParamControlRange
}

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
  references?: ReferenceEntry[]
  originType?: 'original' | 'deconstructed'
  gapNote?: string
  source?: string
  createdAt: string
  palette?: string[]
  modelHint?: string
  params?: AssetParam[]
}

export interface AssetRecord extends AssetMeta {
  notes: string
  prompt: string
  demoCode: string
  demoUrl?: string
  coverUrl?: string
  referenceItems: ReferenceItemRecord[]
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
  meta?: Partial<Omit<AssetMeta, 'id' | 'cover' | 'references' | 'originType'>> & {
    originType?: AssetMeta['originType'] | null
    cover?: string | null
    references?: ReferenceEntry[] | null
  }
}

export type MediaTarget = 'cover' | 'reference'

export interface UploadResult {
  path: string
  asset: AssetRecord
  warning?: string
}
