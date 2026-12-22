import type { AssetRecord } from '../types/assets'
import { formatParamValue, hasCustomParams } from './sandboxBridge'

function titleBlock(asset: AssetRecord): string {
  return asset.subtitle ? `# ${asset.title}\n\n${asset.subtitle}` : `# ${asset.title}`
}

function section(heading: string, content: string): string {
  return content.trim() ? `## ${heading}\n\n${content}` : ''
}

function formatParams(asset: AssetRecord, customParams?: Record<string, number>): string {
  const escapeCell = (value: string) => value.replaceAll('|', '\\|').replace(/\r?\n/g, '<br>')
  const rows = asset.params?.map(param => {
    const value = formatParamValue(param, customParams?.[param.id ?? param.key])
    return `| ${escapeCell(param.key)} | ${escapeCell(value)} |`
  }) ?? []
  if (!rows.length) return ''
  const table = ['| 参数 | 值 |', '| --- | --- |', ...rows].join('\n')
  return customParams && hasCustomParams(asset.params, customParams)
    ? `> 以下参数包含在 Visual Lab 中实时调定后的自定义值，复刻时请以此为准。\n\n${table}`
    : table
}

function sourceBlock(source: string): string {
  if (!source.trim()) return ''
  const ticks = Array.from(source.matchAll(/`+/g), (match) => match[0].length)
  const fence = '`'.repeat(Math.max(3, ...ticks.map((length) => length + 1)))
  return `${fence}html\n${source}${source.endsWith('\n') ? '' : '\n'}${fence}`
}

function metadata(asset: AssetRecord) {
  const context = [
    asset.skillName && `- 关联 Skill：${asset.skillName}`,
    asset.subType && `- 细分类：${asset.subType}`,
    asset.tags.length && `- 标签：${asset.tags.join('、')}`,
    asset.techStack?.length && `- 技术栈：${asset.techStack.join('、')}`,
    asset.palette?.length && `- 色板：${asset.palette.join(" ")}`,
    asset.modelHint && `- 工具：${asset.modelHint}`,
    asset.source && `- 来源：${asset.source}`,
  ].filter(Boolean).join('\n')
  return context
}

export function styleContextPack(asset: AssetRecord): string {
  return [
    titleBlock(asset), metadata(asset), section('关键参数', formatParams(asset)),
    section('风格规则', asset.notes), section('便携总 Prompt', asset.prompt),
  ].filter(Boolean).join('\n\n')
}

export function copyPack(asset: AssetRecord, customParams?: Record<string, number>): string {
  if (asset.category === 'style') return asset.prompt.trim() ? asset.prompt : asset.notes
  return [
    'AI 复刻指令包 · 请以「' + asset.title + '」为参考视觉目标，结合下方参数与源码适配目标项目的技术栈和布局。保留核心物理手感、交互节奏与 prefers-reduced-motion 静态降级逻辑。',
    titleBlock(asset), metadata(asset), section('关键参数', formatParams(asset, customParams)),
    section('拆解思路', asset.notes), section('复刻 Prompt · prompt.md', asset.prompt),
    section('独立可运行参考源码 · demo.html', sourceBlock(asset.demoCode)),
  ].filter(Boolean).join('\n\n')
}
