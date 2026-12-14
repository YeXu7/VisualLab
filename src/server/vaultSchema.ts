import { z } from 'zod'
import { isMediaPath, slug, VaultError } from './vaultPaths'

const nonBlank = z.string().refine((value) => value.trim().length > 0)
const mediaPath = z.string().refine(isMediaPath, '媒体路径必须位于 media/ 下并使用允许的后缀')

export const assetMetaSchema = z.object({
  id: z.string().regex(slug),
  index: nonBlank,
  title: nonBlank,
  subtitle: z.string().optional(),
  category: z.enum(['motion', 'style']),
  skillName: z.string().optional(),
  subType: z.string().optional(),
  tags: z.array(nonBlank),
  techStack: z.array(nonBlank).optional(),
  hasLiveDemo: z.boolean(),
  defaultPreviewBg: z.enum(['dark', 'paper', 'grid']),
  aspectRatio: z.number().positive().optional(),
  cover: mediaPath.optional(),
  references: z.array(mediaPath).optional(),
  source: z.string().optional(),
  createdAt: z.iso.date(),
  palette: z.array(z.string().regex(/^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i)).optional(),
  modelHint: z.string().optional(),
  params: z.array(z.object({ key: z.string(), value: z.string() })).optional(),
})

const textFields = {
  notes: z.string().optional(),
  prompt: z.string().optional(),
  demoCode: z.string().optional(),
}

export const createSchema = z.strictObject({
  meta: assetMetaSchema.extend({ hasLiveDemo: z.boolean().default(false) }),
  ...textFields,
})

export const updateSchema = z.strictObject({
  meta: z.strictObject(assetMetaSchema.omit({ id: true }).shape).partial().extend({
    cover: mediaPath.nullable().optional(),
    references: z.array(mediaPath).nullable().optional(),
  }).optional(),
  ...textFields,
})

export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input)
  if (result.success) return result.data
  const issue = result.error.issues[0]
  throw new VaultError(400, `${issue.path.join('.') || '请求数据'}：${issue.message}`)
}
