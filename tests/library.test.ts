import { expect, test } from 'vitest'
import { copyPack, styleContextPack } from '../src/lib/copyPack'
import { filterAssets, topTags } from '../src/lib/searchFilter'
import type { AssetRecord } from '../src/types/assets'

const motion: AssetRecord = {
  id: 'silk', index: '01', title: '丝绸光', subtitle: 'Silk Light', category: 'motion',
  tags: ['材质', '丝绸', '丝绸'], techStack: ['WebGL'], hasLiveDemo: true,
  defaultPreviewBg: 'dark', createdAt: '2026-12-13', params: [{ key: '频率', value: '1|2 Hz' }],
  notes: '分层噪声', prompt: '重建光场', demoCode: '<script>const fence = "```";</script>',
  referenceUrls: [],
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
