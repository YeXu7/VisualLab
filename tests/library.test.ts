import { expect, test } from 'vitest'
import { copyPack, styleContextPack } from '../src/lib/copyPack'
import { filterAssets, topTags } from '../src/lib/searchFilter'
import type { AssetRecord } from '../src/types/assets'

const motion: AssetRecord = {
  id: 'silk', index: '01', title: '丝绸光', subtitle: 'Silk Light', category: 'motion',
  tags: ['材质', '丝绸', '丝绸'], techStack: ['WebGL'], hasLiveDemo: true,
  defaultPreviewBg: 'dark', createdAt: '2026-12-13', params: [{ key: '频率', value: '1|2 Hz' }],
  notes: '分层噪声', prompt: '重建光场', demoCode: '<script>const fence = "```";</script>',
  referenceUrls: [], referenceItems: [],
}
const style: AssetRecord = {
  ...motion, id: 'paper', title: '纸本', subtitle: 'Paper', category: 'style', hasLiveDemo: false,
  tags: ['材质', '版式'], techStack: ['CSS'], notes: '留白取舍', prompt: '纸白底', demoCode: '',
}

test('motion pack includes the metadata, notes, prompt and intact standalone source', () => {
  const result = copyPack(motion)
  for (const item of ['丝绸光', 'Silk Light', '频率', '1\\|2 Hz', '分层噪声', '重建光场', motion.demoCode]) {
    expect(result).toContain(item)
  }
  expect(result).toContain('````html')
})

test('style main text and full context have separate outputs', () => {
  expect(copyPack(style)).toBe('纸白底')
  expect(styleContextPack(style)).toContain('留白取舍')
  expect(styleContextPack(style)).toContain('纸白底')
})

test('motion packs inject changed range values only and preserve the original pack at defaults', () => {
  const asset: AssetRecord = { ...motion, params: [
    ...motion.params!,
    { key: '速度', value: '1.0x', id: 'speed', control: { type: 'range', min: 0, max: 2, step: 0.1, default: 1, unit: 'x' } },
    { key: '密度', value: '8', control: { type: 'range', min: 1, max: 20, step: 1, default: 8 } },
  ] }
  const baseline = copyPack(asset)
  const defaultCases: Record<string, number>[] = [{}, { speed: 1, 密度: 8 }, { speed: NaN, 密度: Infinity }, { unknown: 2, 频率: 5 }]
  for (const params of defaultCases) {
    expect(copyPack(asset, params)).toBe(baseline)
  }
  expect(copyPack(asset, { speed: 0, 密度: 14, 频率: 7 })).toContain(
    '## 关键参数\n\n> 以下参数包含在 Visual Lab 中实时调定后的自定义值，复刻时请以此为准。\n\n' +
    '| 参数 | 值 |\n| --- | --- |\n| 频率 | 1\\|2 Hz |\n| 速度 | 0x |\n| 密度 | 14 |',
  )
  const partial = copyPack(asset, { speed: 0.45, 密度: NaN })
  expect(partial).toContain('| 速度 | 0.45x |\n| 密度 | 8 |')
  expect(partial).toContain(asset.demoCode)
  expect(copyPack({ ...asset, category: 'style' }, { speed: 0 })).toBe(asset.prompt)
  expect(copyPack(motion, { 频率: 1 })).toBe(copyPack(motion))
})

test('matches all supported search fields, combines filters and counts each tag per asset', () => {
  const all = [motion, style]
  for (const query of ['丝绸光', 'silk light', '丝绸', 'webgl', '分层噪声', '重建光场']) {
    expect(filterAssets(all, { query })).toEqual([motion])
  }
  expect(filterAssets(all, { query: 'WEBGL 噪声', category: 'motion', liveOnly: true, tags: ['材质'] }))
    .toEqual([motion])
  expect(filterAssets(all, { category: 'style', liveOnly: true })).toEqual([])
  expect(filterAssets(all, { tags: ['材质', '版式'] })).toEqual([style])
  expect(topTags(all, 1)).toEqual([{ tag: '材质', count: 2 }])
})

test('skill search and portable versus agent rules', () => {
  const asset = {...style,skillName:'visual-style-demo',demoCode:motion.demoCode}
  expect(filterAssets([motion,asset],{query:'VISUAL-style-demo'})).toEqual([asset])
  expect(copyPack({...asset,prompt:'  '})).toBe(asset.notes)
  const pack = styleContextPack(asset)
  expect(pack).toMatch(/^# 纸本.*关联 Skill：visual-style-demo.*## 关键参数.*## 风格规则\n\n留白取舍.*## 便携总 Prompt\n\n纸白底$/s)
  expect(pack).not.toContain('demo.html')
  expect(pack).not.toContain(asset.demoCode)
  expect(styleContextPack(style)).not.toContain('关联 Skill')
})
