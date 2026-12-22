# Visual Lab｜AI 一键归档规范（AI Archive Guide）

> 当 yulia 在任意对话中完成一次视觉风格反推、动效拆解或交互原型实验，并要求**「把这套存进素材空间 / Visual Lab」**时，AI 应严格按本规范直接向 `/Users/lei/Desktop/素材空间/vault/` 写入标准化资产目录。本地开发服务（`npm run dev`）会自动监听变动并实时热刷新页面。

---

## 1. 标准目录结构

每条素材独占一个子目录：`vault/<id>/`

```text
vault/<id>/
├── meta.json        # 必填：结构化元数据（严格通过 vaultSchema 校验）
├── notes.md         # 选填：拆解思路、核心物理/设计原理、避坑笔记
├── prompt.md        # 选填：可复用视觉 Prompt、风格 DNA 规则或 AI 复刻说明
├── demo.html        # 选填：零依赖单文件自运行活体预览（动效/交互/风格标本）
└── media/           # 选填：封面图与参考媒体（推荐单张 < 500KB，视频 < 3MB）
    └── cover.png    # 或 cover.webp（允许后缀：.webp/.png/.jpg/.jpeg/.gif/.avif/.mp4/.webm）
```

### 命名与编号规则
1. 先扫描现有 `vault/` 目录中的最大 `index`（如 `006`），新素材顺延为三位数字（如 `007`）。
2. `id` 必须与目录名完全一致，仅允许小写英文字母、数字与连字符（正则 `^[a-z0-9][a-z0-9-]{0,63}$`），推荐格式：`<三位编号>-<英文短slug>`（如 `007-glass-ripple-card`）。
3. **严禁使用符号链接**，严禁写入 `.svg` 作为 `cover` 或 `references`（白名单仅限位图与视频格式）。

---

## 2. `meta.json` 必填与推荐模板

```json
{
  "id": "007-example-motion",
  "index": "007",
  "title": "简洁中文主标题",
  "subtitle": "Optional English Subtitle",
  "category": "motion",
  "subType": "shader-light",
  "tags": ["光影", "微交互", "暗色"],
  "techStack": ["Canvas 2D", "WebGL"],
  "hasLiveDemo": true,
  "defaultPreviewBg": "dark",
  "aspectRatio": 1.25,
  "cover": "media/cover.webp",
  "originType": "deconstructed",
  "gapNote": "可选：1–2 句原参考与活体实现的保真度取舍说明",
  "references": [
    {
      "path": "media/cover.png",
      "title": "AI 标本视觉图",
      "tag": "AI 实现"
    },
    {
      "path": "media/ref-01.webp",
      "title": "商业参考图短标题（选填）",
      "note": "一句话灵感批注（选填）",
      "source": "工作室 / 站点名（选填）",
      "sourceUrl": "https://example.com"
    }
  ],
  "source": "来源项目 / 参考链接 / 原创拆解",
  "createdAt": "2026-12-22",
  "modelHint": "原生前端 / Midjourney v6 / CSS System",
  "skillName": "visual-style-ascii",
  "params": [
    {
      "key": "流动速度",
      "value": "1.0x",
      "id": "speed",
      "control": { "type": "range", "min": 0.2, "max": 2.2, "step": 0.05, "default": 1.0, "unit": "x" }
    }
  ],
  "palette": ["#050608", "#8EB8FF"]
}
```

### 字段要点
- `category`：仅允许 `"motion"`（动效/光影/交互）或 `"style"`（视觉风格母版）。
- `hasLiveDemo`：仅当目录中存在非空 `demo.html` 时设为 `true`；纯静态视觉图请设为 `false`（前端瀑布流会自动隐藏 `试玩` 按钮）。
- `defaultPreviewBg`：按素材气质选择 `"dark"`、`"paper"` 或 `"grid"`。
- `aspectRatio`：正数宽高比（宽 / 高），与封面图实际比例一致可让瀑布流排布最自然。
- `createdAt`：严格 `YYYY-MM-DD` 格式。
- `cover`：首页封面路径，可自由指定为精选商业参考图或实现图/轻量循环视频（`< 2MB`）。
- `references`：既支持旧版纯路径字符串数组，也支持 v2.0 结构化对象数组（`path` 必填，`title`/`tag`/`note`/`source`/`sourceUrl`/`aspectRatio` 选填；`sourceUrl` 仅限 `http:`/`https:`）；若包含 AI 视觉实现图，默认放首张并标 `tag: "AI 实现"`；单母版挂载 `>= 2` 张参考图时详情页自动启用苹果相册式正方缩略图条。
- `originType`（选填）：`"original"`（自研提取）或 `"deconstructed"`（商业参考反推）；`gapNote`（选填）用于简述原参考与活体实现的取舍边界。
- `params[].control`（选填，**仅限动效 / Shader 核心手感参数，每条严控 2–4 个**）：配置 `{ type: "range", min, max, step, default, unit? }` 及 `id` 后，详情页自动渲染原地玻璃微滑块，并将调定值实时注入复刻指令包；风格类参数保持静态只读。
- `skillName`（选填）：若该风格或动效已封装为本地 AI Skill（如 `visual-style-brutalism`、`visual-style-ascii`），填入对应 skill 名称，详情页会在元信息中轻标 `Skill · <name>`。

---

## 3. `notes.md` 与 `prompt.md` 分类写作规范

核心原则：**按 `motion`（动效）与 `style`（视觉风格 / Skill）严格分流写作——动效写清楚机制与踩坑，视觉风格写透 6 段式设计系统规则；底层精确数学与 Demo 标本源码交给 `demo.html` 兜底。**

### 3.1 动效类（`category: "motion"`）

#### `notes.md`（详情页「拆解思路」Tab · 4 段模板）
1. `### 目标效果`：用感官与设计语言讲清画面质感、情绪与交互手感。
2. `### 核心思路`：用通俗设计逻辑解释空间、光影或物理原理，不堆叠代码文件名和晦涩变量。
3. `### 踩坑与反面案例`：记录真实走查踩过的坑、常见翻车做法与纠偏方向。
4. `### 适配与微调方向`：换到新项目时，想更克制、更强烈、换色系或适配浅底时如何调整。

#### `prompt.md`（详情页「提示词」Tab · 动效指挥指令）
1. **开头 2–3 行写清核心效果目标**（无多余标题，直接作为首页卡片 Hover 3 行速览摘要）。
2. **视觉与动效语言**：层次、光影、材质、节奏与互动反馈。
3. **关键手感基准**：保留 3–5 个肉眼可感知的核心验收点。
4. **避坑禁区**：明确禁止的廉价或翻车效果，以及 `prefers-reduced-motion` 与后台停绘要求。

### 3.2 视觉风格 / 风格 Skill 类（`category: "style"`）

#### `notes.md`（详情页「风格规则」Tab · 6 段式 Skill 框架）
严格按成熟视觉风格 Skill 的 **6 段式架构** 沉淀（支持 Markdown 表格与 `##` / `###` 层级），**面向跨项目复用，不局限于某张 Demo 卡片**：
1. `## 1. 风格 DNA`：风格锚点、核心情绪、核心冲突、适用场景与不适用场景。
2. `## 2. 设计语法`：空间结构、色彩策略与语义 Token 表、阅读层级、字体分层、形态与边框、动效气质、表面质感。
3. `## 3. UI 转译规则`：页面外壳、标题区、导航/筛选、按钮、卡片/面板、标签/状态等具体组件落法。
4. `## 4. 场景模式`：不同产品场景（如 Report / Gallery / Landing / Poster / Tool）的风格强度矩阵表。
5. `## 5. 反向约束与纠偏`：绝对禁止清单、常见跑偏方向以及“太柔 / 太吵 / 影响阅读”时的具体纠偏规则。
6. `## 6. 进化校准`：来自真实项目走查的已验证经验与后续增量更新原则。

#### `prompt.md`（详情页「提示词」Tab · 跨项目精炼便携总 Prompt）
> 对应底部主按钮「复制风格规则」，专门用于日常直接粘贴给各类 AI 使用；完整 6 段式规则则通过旁边的「复制完整规则（AI Agent）」一键复制给 Agent 执行。

1. **开头 2–3 行**：一句话风格锚点与核心美学定位（兼作首页卡片 Hover 3 行速览）。
2. **中段核心规则**：配色策略/语义 Token 原则、排版层级、空间形态、关键质感与动效原则（**绝不写死某张左侧 Demo 标本卡片的文案或编号**）。
3. **尾段强反向约束**：列出 4–6 条绝对禁止的跑偏做法；若本地已封装 Skill，末行轻注 `本地 Skill：<skillName>`。

---

## 4. `demo.html` 活体沙盒硬规范（有交互预览时必守）

1. **零外部依赖、单文件自包含**：所有 CSS 与 JS 内联在单个 `demo.html` 中，不依赖外部 CDN 或打包器，确保离线与 GitHub Pages 均 100% 可运行。
2. **接入 `sandboxBridge` 无重载切底色与实时调参协议**：
   - 读取初始 `?bg=dark|paper|grid` 参数，并监听 `window.addEventListener('message', ...)` 响应 `{ type: 'visual-lab:set-bg', bg }` 实时切换画布主题色，不中断动画；
   - 动效 / Shader 若在 `meta.json` 暴露了 `params[].control`，同步监听 `{ type: 'visual-lab:set-params', params: Record<string, number> }`，对每个接收值做有限数值检查与安全范围 clamp，实时更新渲染参数，绝不重载画布或重置交互状态。
3. **性能与无障碍底线**：
   - 尊重 `prefers-reduced-motion: reduce`（静态呈现首帧或关闭连续位移）；
   - 监听 `document.visibilitychange`，页面隐藏时暂停 `requestAnimationFrame`；
   - 响应式铺满视口（`100vw × 100vh`，`overflow: hidden`），无多余滚动条。

---

## 5. 入库后自检清单

写入完成后建议运行（或在本地服务热加载后核对）：
1. `npm run build:manifest` 确认 Schema 与媒体路径校验通过且零报错；
2. 确认新目录中单张静态图 `< 500KB`（视频 `< 3MB`），避免撑爆 GitHub Pages 仓库体积；
3. 严禁修改、删除或格式化任何跨项目原始素材源仓库。
