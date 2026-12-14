# Visual Lab｜产品需求与架构规格文档（PRD）

- **文档状态**：`v2.1 冻结版（Visual Lab · 无缝半屏 Hero + 纯瀑布流 + 单色液态镜面悬停 + Hover 3行速览抽屉 + Mobbin 毛玻璃详情浮窗）`
- **更新日期**：2026-12-14
- **工作区路径**：`/Users/lei/Desktop/素材空间`
- **协作分工**：Antigravity 任总管 / Planner / Reviewer；Codex 任唯一代码执行 Worker（详见同目录 [GEMINI.md](./GEMINI.md)）

---

## 1. 已确认核心决策 vs 待你修改/补充项

### 已确认（v1.0 冻结基线）
- **站点正式名称**：**`Visual Lab`**（中文副标：`Yulia 视觉与动效母版库` / 英文副标：`VISUAL & MOTION ARCHIVE`）。
- **定位**：公开精品级「视觉风格母版 & 动效素材库」（私人 Eagle 的活体进化版）。
- **公开与分享策略**：全部素材默认公开展示（只收录可对外展示的精品母版），支持 GitHub Pages 线上跨设备查看与对外分享，换电脑通过 `git clone` 完整迁移。
- **架构路线**：**本地优先 + 线上静态同源（A + B 融合）**，零外部数据库，素材全部以明文文件夹存于 `vault/`。
- **录入方式**：**双轨并行**（平时和 AI 聊完直接让 AI 写文件进 `vault/`，同时本地网页端保留快捷新建/拖拽上传入口；发布到线上后自动隐藏编辑能力）。
- **复用输出**：**按素材类型智能一键复制**（动效 → 一键复制「AI 复刻指令包 + 参数 + 源码」；视觉风格 → 一键复制「Prompt 母版 / 风格规则」）。
- **视觉大方向（v2.1 冻结）**：**无缝暗色液态玻璃 × 发光像素矩阵 ASCII 画廊**——纯深空统一背景 + 底部透明羽化无缝衔接的半屏 Hero（缩小慢漂水母 + 小半径鼠标光晕 + 强 Bloom 像素体主标 `VISUAL LAB`）+ 暗色液态玻璃极简中文 UI（`lucide-react` 成熟图标库）+ **克制单色液态镜面悬停**（全面移除彩珠/炫彩点阵边框）+ 卡片 Hover 底部玻璃速览抽屉（3 行截断提示词 + `复制 / 试玩 / 详情` 按钮组）+ **Mobbin 式原页毛玻璃详情浮窗**（详见 [docs/VISUAL-MOTION-SPEC.md](./docs/VISUAL-MOTION-SPEC.md)）。
- **首页布局（v2.1 收敛）**：**单一极简瀑布流（Eagle Masonry）**——移除书架视图与视图切换按钮，聚焦纯净浏览体验。
- **首批内容**：精选 5–6 条真实种子样本（个人网站代表动效 4 条 + Codex 视觉风格 Skill 2 条）跑通全链路。

---

## 2. 产品目标与明确边界（Scope / Anti-Scope）

### 2.1 要解决的核心痛点
普通图片管理工具（如 Eagle / Notion）只能存静态截图或录屏，无法直接试玩反推出来的动效代码，也难以把“参考视觉 + 拆解逻辑 + 可直接喂给 AI 的复刻指令/Prompt”打包成活资产，且手动填表摩擦大、容易吃灰。

本网站要做到四件事：
1. **活体陈列**：动效母版可在详情页直接交互运行，视觉风格母版带真实 UI 标本预览。
2. **零代码门槛复用**：无需懂构建/打包，点一下按钮即可复制结构化内容直接给 AI 在新项目复现。
3. **无痛入库**：本地目录即数据库，既可在网页拖拽新建，也可直接让 AI 生成标准目录入库。
4. **随时随地可看可分享**：一键构建发布到 GitHub Pages，电脑/手机都能访问和复制。

### 2.2 MVP 明确不做（Anti-Scope，防止 Codex 过度设计）
- 不做云端数据库、用户注册登录、后台权限系统。
- 不做“公开/私密”分级过滤（全部默认公开精品）。
- 不做在线图片裁切/滤镜编辑器或复杂多级嵌套目录树。
- MVP 暂不做：Prompt 胶囊变量填空交互、按主色系自动搜图、参考 vs 复现对比滑块、静态图实时转 ASCII 彩蛋（均列为二期增强项，架构上预留字段不阻塞二期扩展）。

---

## 3. 双模同源技术架构

### 3.1 技术选型
- **前端**：`Vite + React + TypeScript + Tailwind CSS`（与个人网站同源，轻快、易维护、GitHub Pages 开箱即用）。
- **数据层**：纯本地文件系统 `vault/`（`meta.json` + `notes.md` + `prompt.md` + `demo.html` + `media/`），零外部数据库。
- **双模驱动（内置于 `vite.config.ts` 插件 + 构建脚本）**：

| 能力维度 | 本地工作台模式 (`npm run dev`) | 线上公开展厅模式 (`npm run build` → GitHub Pages) |
| :--- | :--- | :--- |
| 数据来源 | 实时扫描 `vault/` 并通过本地中间件提供 `/api/assets` | 构建期生成静态 `assets-manifest.json`，随 `dist/` 一起静态托管 |
| 新增 / 编辑 / 删除 | **开启**：顶部显示 `[LOCAL EDIT]`，支持网页表单新建、拖拽上传图片/视频、编辑保存并直写 `vault/` | **关闭**：自动隐藏所有写入/编辑按钮，避免线上出现不可用交互 |
| AI 写入热更新 | 监听 `vault/` 目录变动，AI 写入新文件夹后前端自动刷新 | 不适用（推送 Git 后经 GitHub Actions 重新发布） |
| 动效沙盒 `demo.html` | 直接由本地静态路径提供，运行在隔离 `iframe` 中 | 拷贝至 `dist/vault/<id>/demo.html`，纯静态直接运行 |

### 3.2 GitHub Pages 媒体体积防爆约束
- 静态封面与参考图统一优先使用 **WebP**（建议单张 `< 500KB`）。
- 动效类素材优先用零依赖 **`demo.html`** 做活体展示（通常仅 `5–25KB`，清晰度远高于压缩视频）。
- 若需附带参考录屏，要求为短循环轻量 **MP4 / WebM**（建议单个 `< 3MB`）；本地上传入口如检测到单文件超过 `5MB` 须给出明确提示警告。

---

## 4. 视觉与微交互规格（无缝暗色液态玻璃 × 发光像素矩阵 ASCII · v2.1 冻结版）

> **权威细则文档**：完整参考图/视频逐帧拆解、液态玻璃 Token、无缝半屏 Hero 物理参数、单色镜面悬停、Hover 速览抽屉与 Mobbin 浮窗规范见 [docs/VISUAL-MOTION-SPEC.md](./docs/VISUAL-MOTION-SPEC.md)。本节为 Codex WP-2 v2.1 唯一视觉实现基准。

### 4.1 风格 DNA 核心原则（v2.1 冻结）
- **去工具感、去中英叠写、极致做减法**：
  - 全站操作 UI 统一使用**简洁中文**，**禁止中英双语重复叠写**；仅在品牌主标 `VISUAL LAB` 及代码等天然英文位置保留英文。
  - 全站图标统一采用 **`lucide-react`**（统一容器尺寸与 `strokeWidth={1.6}`），严禁手画粗糙 SVG 或 Unicode 字符图标。
- **半屏无缝深海 Hero（消除一切硬边界断层）**：
  - **无缝羽化衔接**：Hero 容器不设不透明纯黑硬底色与硬截断遮罩，改为对 Hero 像素水母 Canvas 施加底部透明羽化蒙版（`mask-image: linear-gradient(to bottom, #000 0%, #000 58%, transparent 100%)`），让深海像素矩阵自然消融进全页统一暗场背景与环境光晕。
  - **半屏呼吸感与水母慢漂**：Hero 高度扩展至半屏体量（`clamp(440px, 50vh, 560px)`）；水母主体缩小约 `30–35%` 释放左右负空间，由原地微颤升级为**慢速大跨度有机漂浮轨迹**；鼠标光晕衰减半径缩小约一半，强度克制细腻。
  - **发光像素主标题**：定制锐利像素字形 **`VISUAL LAB`** + 三层冷白/蓝紫柔和磷光 Bloom + 居中的高通透液态玻璃胶囊搜索框，周围零杂物。
- **克制单色液态镜面悬停（全面告别彩珠/RGB 炫彩边框）**：
  - 彻底删除外圈彩色点阵跑马灯与彩虹光晕。
  - 所有瀑布流卡片统一采用高质感单色暗色液态玻璃悬停：极轻上浮（`translateY(-3px)`）+ 冷银冰白 `1px` 玻璃折射边提亮（`rgba(205, 224, 255, 0.28)`）+ 顶缘镜面高光微增 + 一道极克制的冷月白单色液态玻璃斜向反光（Specular Sheen）。
- **可读性红线**：中文标题、提示词摘要、拆解笔记正文一律使用高清晰现代无衬线与等宽混排，**绝不对中文正文使用点阵像素字**。

### 4.2 暗色液态玻璃语义 Token（v2.1 冻结）

```css
:root {
  --bg-void: #050608;                          /* 全局极深宇宙黑底 */
  --glass-card-bg: rgba(13, 16, 26, 0.62);     /* 卡片 / 面板毛玻璃底 */
  --glass-chrome-bg: rgba(14, 19, 32, 0.50);   /* 顶栏 / 搜索条 / 工具条 / 浮窗液态玻璃底 */
  --glass-blur-card: 12px;                     /* 桌面卡片背景模糊（移动端降为 8px） */
  --glass-blur-chrome: 18px;                   /* 悬浮玻璃栏与 Mobbin 遮罩背景模糊 */
  --glass-specular-top: rgba(255, 255, 255, 0.16); /* 顶缘 1px 液态镜面折光高光 */
  --border-hairline: rgba(255, 255, 255, 0.09);    /* 默认 1px 玻璃细边 */
  --border-active: rgba(205, 224, 255, 0.30);      /* Hover / Focus 冷银折射边提亮 */
  --ink-primary: #F2F4F8;                      /* 主文字柔白 */
  --ink-secondary: #9499AA;                    /* 次级正文 */
  --ink-muted: #5F6678;                        /* 弱辅助信息 */
  --accent-phosphor: #8EB8FF;                  /* 冷磷光冰蓝强调色 */
  --accent-live: #5CE1B8;                      /* 极小面积可交互微光圆点 */
}
```

### 4.3 动效与毛玻璃性能降级硬约束
- **严禁动画 `backdrop-filter`**：Hover/状态切换只能过渡 `border-color`、`background-color`、`box-shadow` 与 `transform`/`opacity`，不得改变模糊半径；移动端卡片 `blur` 降为 `8px`。
- Hero 像素矩阵光场使用**单张轻量 Canvas 2D（限帧 24–30fps）**，不在主站引入 Three.js；滚动离屏（`IntersectionObserver`）或切后台（`document.hidden`）立即停绘，把 GPU 完整留给活体沙盒。
- 严格支持 `prefers-reduced-motion: reduce`（冻结背景静帧、取消位移与反光动画，仅留清晰边框高亮）及触屏降级。

---

## 5. 目录结构与 `vault/` 数据规范

### 5.1 仓库目录规划

```text
/Users/lei/Desktop/素材空间/
├── PRD.md                          # 本需求文档（Antigravity 维护，yulia 可直接改）
├── GEMINI.md                       # Antigravity 总管 + Codex 执行协作规则
├── docs/
│   ├── VISUAL-MOTION-SPEC.md       # 暗色 ASCII 视觉与动效反推规格书（WP-2 权威依据）
│   └── AI-ARCHIVE-GUIDE.md         # 标准化 AI 一键归档规范（给未来 AI 对话用）
├── vault/                          # 资产主目录（每条素材一个独立子目录）
│   ├── 001-silk-light/
│   │   ├── meta.json               # 结构化元数据（必填）
│   │   ├── notes.md                # 拆解思路与避坑笔记（选填）
│   │   ├── prompt.md               # Prompt 母版 / 风格规则 / AI 复刻说明（选填）
│   │   ├── demo.html               # 零依赖独立可运行活体预览（选填）
│   │   └── media/                  # 封面图、参考图或轻量循环视频
│   │       └── cover.webp
│   └── ...
├── scripts/
│   └── build-manifest.ts           # 扫描 vault/ 生成清单 + 校验 schema/媒体路径
├── src/                            # React + TS 前端应用
├── tests/                          # 关键逻辑单测（manifest 解析、复制包拼装、API 校验）
└── vite.config.ts                  # 本地读写 API 中间件 + 静态构建配置
```

### 5.2 `meta.json` 字段定义

| 字段 | 类型 | 必填 | 说明 |
| :--- | :--- | :---: | :--- |
| `id` | `string` | 是 | 目录唯一 slug（如 `001-silk-light`，仅允许小写字母、数字、连字符） |
| `index` | `string` | 是 | 展示用标本编号（如 `"001"`） |
| `title` | `string` | 是 | 中文主标题 |
| `subtitle` | `string` | 否 | 英文副标 / 技术代号 |
| `category` | `"motion" \| "style"` | 是 | 一级大类：`motion`（动效/光影/交互）或 `style`（视觉风格母版） |
| `subType` | `string` | 否 | 细分类（如 `shader-light`、`interaction`、`typography`、`editorial-system`） |
| `tags` | `string[]` | 是 | 检索标签数组（情绪、材质、视觉特征） |
| `techStack` | `string[]` | 否 | 技术栈或生成工具（如 `WebGL`、`Canvas 2D`、`CSS 3D`、`Design Rules`） |
| `hasLiveDemo` | `boolean` | 是 | 是否包含可独立运行的 `demo.html` |
| `defaultPreviewBg` | `"dark" \| "paper" \| "grid"` | 是 | 详情页沙盒默认预览底色 |
| `aspectRatio` | `number` | 否 | 瀑布流卡片宽高比（如 `1.33`、`0.85`），无封面图时用于稳定排版防抖 |
| `cover` | `string` | 否 | 封面图相对路径（如 `media/cover.webp`）；无图且有 `demo.html` 时显示实时/静态标本预览 |
| `references` | `string[]` | 否 | 参考图/录屏相对路径数组 |
| `source` | `string` | 否 | 资产来源说明（如 `个人网站 Myweb v2.0`、`Codex Skill` 或参考 URL） |
| `createdAt` | `string` | 是 | 入库日期（`YYYY-MM-DD`） |
| `params` | `{ key: string; value: string }[]` | 否 | 关键参数摘要表（色值、缓动、频率、不透明度等） |
| `palette` | `string[]` | 否 | 可选主色 Hex 色值数组（详情页支持点击复制色值，预留二期按色筛选） |
| `modelHint` | `string` | 否 | 可选适用模型/工具提示（如 `Midjourney v6 / Flux / CSS System`） |
| `skillName` | `string` | 否 | 可选关联本地 Skill 名称（如 `visual-style-brutalism`、`visual-style-ascii`），详情页元信息轻标 `Skill · <name>` |

### 5.3 `demo.html` 活体沙盒与双向通信硬规范（`sandboxBridge.ts`）
- **零外部打包依赖**：必须为单文件自包含 HTML（内联 CSS/JS，仅用原生 HTML/CSS/Canvas 2D/WebGL 或确定可用的纯自实现逻辑，不依赖外部不可控 CDN，确保离线与 GitHub Pages 均 100% 稳定运行）。
- **无重载切换底色 + 可选遥测上报（`postMessage` 双向协议）**：
  - 父页 → 子页：`{ type: 'visual-lab:set-bg', bg: 'dark' | 'paper' | 'grid' }`，同时仍兼容初始 URL 参数 `?bg=`；切换黑/纸白/网格底色时不重载 `iframe`，避免动效被打断重置。
  - 子页 → 父页（可选）：`{ type: 'visual-lab:telemetry', fps?: number, status?: string }`，用于驱动详情页等宽遥测微条；未上报的 `demo.html` 默认显示 `LIVE SANDBOX`。
- **节能与无障碍**：尊重 `prefers-reduced-motion: reduce`（静态呈现首帧或降级）；页面不可见（`document.hidden`）时暂停 `requestAnimationFrame`。
- **安全隔离**：前端通过 `<iframe sandbox="allow-scripts" />` 加载，避免单条素材脚本影响主站状态。

---

## 6. 页面与交互详细需求

### 6.1 首页（无缝半屏 Hero + 显式提交搜索 + 单一极简瀑布流 + Hover 速览抽屉）
1. **极简浮空顶栏**：
   - 左侧小巧品牌标 `VISUAL LAB`；右侧仅在本地模式下保留一颗带 `Plus` 图标的液态玻璃按钮 `新建`。
2. **无缝半屏暗色 Hero（约 `48–52vh`）**：
   - 底层 Canvas 2D 渲染 3–4 组缩小（约减 30–35%）、慢速大跨度有机漂浮的发光方块像素矩阵水母与小半径收敛鼠标光晕，并通过底部 `mask-image` 透明羽化自然融进全局暗场背景（零硬边界断层）。
   - 居中仅保留：**强发光像素体主标题 `VISUAL LAB`** + **高通透液态玻璃胶囊搜索框**（显式提交：打字与中文 IME 拼字中途不筛选；回车或点右侧 `Search` 图标执行筛选且**保留输入框内容**；有内容时显示独立 `X` 清空按钮）。
3. **极简中文筛选条与单一瀑布流（移除书架与视图切换按钮）**：
   - 仅保留精简中文液态玻璃筛选胶囊：`全部` / `动效` / `风格` + 图标化的 `可交互` 开关。
   - **极简 Eagle 瀑布流（Masonry）**：响应式多列（桌面 3–4 列 / 平板 2 列 / 手机 1 列）按素材自然比例错落排布；卡片静息时仅展示 100% 完整高清视觉 + 底部唯一一份极简中文标题（不放右上角孤立状态点，是否可交互由 Hover 扩展区内的 `Play` 按钮自然传达）。
   - **卡片 Hover 底部向下物理延展（不遮挡封面、无重影、同列顺推不跳列）**：
     - 瀑布流采用**显式多列布局（Explicit Masonry Columns：4/3/2/1 列独立纵向列）**；卡片静息时展示 100% 完整高清封面 + 底部唯一一份干净中文标题。
     - Hover/Focus 触发单色液态玻璃微抬 + 冷银折射边提亮 + 轻单色镜面反光，同时在**唯一标题正下方平滑向下物理延展出一块扩展区（CSS `grid-template-rows: 0fr → 1fr`，绝不向上遮盖封面、无标题重影，仅顺推同列下方卡片且其他列纹丝不动绝不跳列）**，内含：
       1. **限高 3 行截断的提示词摘要（`line-clamp: 3`）**：优先显示 `prompt`，无提示词时回退显示 `notes` 摘要；
       2. **规整图标操作按钮组（`lucide-react`）**：`复制`（1 秒复制提示词/AI 复刻包并反馈已复制）、`试玩（Play）`（**仅 `hasLiveDemo === true` 时显示；纯静态视觉图彻底隐藏 `Play` 按钮**；原地激活试玩时扩展区自动收起退让，仅留角落小关闭钮；全页最多同时 1 张原地活体预览）、`详情`（打开 Mobbin 浮窗；点击卡片封面主体同样直接打开 Mobbin 浮窗）。
   - 空库与空筛选态：简洁中文提示与简洁中文按钮（“预览演示样本” / “重置筛选”）。

### 6.2 Mobbin 式原页毛玻璃详情浮窗（零跳转驻留式解剖室）
点击瀑布流卡片封面或速览区 `详情` 按钮，**绝不跳转离开首页、绝不丢失滚动位置**，在当前瀑布流之上居中浮起暗色液态玻璃双栏浮窗，同时静默同步 URL Hash（`#/specimen/:id`，确保复制链接对外分享可直接打开对应浮窗）：

- **毛玻璃背景遮罩与全局控键**：
  - 底层瀑布流覆盖暗色毛玻璃模糊遮罩（`rgba(4, 6, 12, 0.68)` + `backdrop-filter: blur(16px)`），点击空白遮罩、按 `ESC` 或点浮窗右上角规整 `×` 图标即平滑关闭回到原位；
  - 浮窗左右外侧（或顶栏统一位置）提供上一条/下一条翻页箭头，并支持键盘 **`←` `→`** 无缝连续浏览；本地模式在浮窗顶部提供规整的 `编辑` 与 `删除` 图标按钮。
- **左栏（约 58% 宽，移动端居上）：纯净高清画框与活体沙盒**
  - 顶部液态玻璃极简图标工具条：**全部图标按钮严格统一正圆尺寸（如 `34×34px`）与基线对齐**——包含 `交互预览`/`参考图` 切换（同时具备时显示）、深色/纸白/网格三个直观色块圆点按钮（通过 `sandboxBridge` `postMessage` 无重载切换）、`重播` 与 `全屏`（`ESC` 退出）。
- **右栏（约 42% 宽，移动端居下）：规整三段式中文档案工作台**
  - **顶部固定区**：中文主标题 + 极精简单行中文元信息 + 克制标签（**彻底移除色值块 Palette 行**）。
  - **中部可滚动区**：纯中文三标签：
    - Tab 1：动效类显示 `拆解思路`（目标效果 / 核心思路 / 踩坑与反面案例 / 适配微调 + 参数表）；视觉风格类显示 `风格规则`（6 段式 Skill 框架：风格 DNA / 设计语法 / UI 转译规则 / 场景模式 / 反向约束与纠偏 / 进化校准 + 参数表），内置轻量 Markdown 渲染器须支持表格与 H2/H3 层级。
    - Tab 2：`提示词`（动效类为专业 AI 复刻指挥指令；风格类为跨项目**精炼便携总 Prompt**，不写死某张 Demo 卡片）。
    - Tab 3：`源码`（等宽暗色代码视窗 + 复制图标；风格类展示左侧 UI 风格标本的演示源码）。
  - **底部吸底固定区（Sticky Footer CTA）**：醒目中文主复制按钮固定沉底——动效类显示 `复制 AI 复刻指令包`；风格类主按钮显示 `复制风格规则`（复制精炼便携总 Prompt，供日常直接使用），右侧次级图标按钮显示 `复制完整规则（AI Agent）`（复制完整 6 段式风格规则 + 便携 Prompt + 元信息，供 AI Agent 完整执行）。

### 6.3 本地快捷新建 / 编辑弹窗（仅 `dev` 模式）
- 点击首页 `[+ NEW SPECIMEN]` 或详情页 `[EDIT]` 打开硬边框抽屉/弹窗。
- 表单字段：标题（必填）、英文副标、分类（`motion`/`style`）、标签（逗号分隔）、默认预览底色、技术栈、来源说明、关键参数动态增删行、拆解思路（Markdown）、Prompt/规则、可选 `demo.html` 代码输入框。
- **拖拽上传区**：支持拖入或选择图片/轻量视频（自动设为封面或追加至参考图），后端中间件自动将文件写入 `vault/<id>/media/` 并更新 `meta.json`，提交后立即刷新前端列表。
- **AI 归档规范文件**：同时在 `docs/AI-ARCHIVE-GUIDE.md` 中固化清晰模板，方便未来任何一次 AI 对话结束后直接一句话落盘新素材。

---

## 7. 首批 6 条真实种子素材规格（严格只读源项目提取）

> **只读红线**：提取以下素材时，**严禁修改** `/Users/lei/Desktop/个人网站/Myweb` 及 `/Users/lei/.codex/skills/` 中的任何源文件。

| 编号 | ID | 素材名称 | 类别 | 只读来源 | 活体 `demo.html` 验收标准 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `001` | `001-silk-light` | 冷青白柔焦丝绸光雾 | `motion` | `Myweb/src/garden/silkLight.ts` + `paperGalleryShaders.ts` | 原生 WebGL1 实时运行多条交错单色冷青白柔焦光雾（无 RGB 色散），无 Three.js 依赖 |
| `002` | `002-water-caustics` | 流体水波焦散光丝 | `motion` | `Myweb/src/garden/waterCaustics.ts` | 原生 Canvas 2D 实时演算 26° 拉伸 + 双层 curl 扭曲 Voronoi 光丝，无多边形龟壳感 |
| `003` | `003-pointer-water-ripple` | 鼠标水波扭曲与拖尾 | `motion` | `Myweb/src/garden/pointerTrail.ts` + `scene.ts` | 交互式水面位移场演示：鼠标划过产生凹陷、拖拽波纹与 `2200ms` 自然衰减拖尾（默认静息也有轻柔演示引导） |
| `004` | `004-cylinder-scroll-text` | 3D 圆柱滚筒逐行视差文字 | `motion` | `Myweb` 首屏文字参数记录 | 纯 CSS/JS 交互演示：滚轮或拖动进度条驱动 `perspective(420px)` + `rotateX` 强纵深弧面滚动与鼠标局部虚焦 |
| `005` | `005-brutal-editorial-qa` | 粗野主义编辑部审稿风 | `style` | `~/.codex/skills/visual-style-brutalism/` | 交互式粗野审稿标本卡（切换三套语义 Token 配色）+ 完整 6 段式风格规则 + 跨项目精炼便携总 Prompt（关联 `skillName: visual-style-brutalism`） |
| `006` | `006-red-editorial-kinetic` | 红白编辑部动效粗野主义 | `style` | `~/.codex/skills/visual-style-red-editorial-kinetic/` | 纸感颗粒 + 0.5–1px 细红技术线框 + 双语杂志排版 + 游鱼点阵标本预览 + 完整 6 段式风格规则 + 跨项目精炼便携总 Prompt（关联 `skillName: visual-style-red-editorial-kinetic`） |
| `007` | `007-3d-garden-parallax` | 首屏 3D 空间透视偏移 | `motion` | `Myweb/src/garden/gardenDepth{Motion,Layout,Scene}.ts` + 走查错题本 | 60fps 原生 3D 虚拟轨道相机（58° 广角 + 鼠标反向透视偏移与视角偏转 + 240ms 指数阻尼 + 近中远三层景深 + 静息浮力微摆），零 Three.js 依赖 |
| `008` | `008-celestial-horizon-particles` | 深空天穹星尘弧光 | `motion` | GPT-6.3 Astra 发布弹窗视觉反推 | 原生 WebGL1（零 Three.js）60fps 星尘行星地平线弧 + 高斯径向粒子密度衰减 + 约 6% 暖香槟金点睛恒星 + 弧顶 4 向光学衍射十字星芒 + 极轻指针深空视差 |
| `009` | `009-ascii-phosphor` | 微光 ASCII 字符矩阵风 | `style` | `visual-style-ascii` 独立视觉母版 Skill | 独立于液态玻璃的纯 ASCII 字符密度光场 × 像素点阵主标 × 现代无衬线正文 × 等宽遥测标本预览（支持暗底/纸白/网格切换与字符密度调参）+ 完整 6 段式风格规则 + 精炼便携总 Prompt（关联 `skillName: visual-style-ascii`） |

---

## 8. 后续派发 Codex 的分阶段工作包规划

待你修订完本 PRD 并提供 ASCII 视觉参考图后，由 Antigravity 按顺序拆分派发给 Codex 单线程执行：

1. **WP-0（视觉锁定，Antigravity + yulia）**：已完成 4 份参考视觉/动效反推并写入第 4 章及 [docs/VISUAL-MOTION-SPEC.md](./docs/VISUAL-MOTION-SPEC.md)，**待 yulia 最终确认冻结**。
2. **WP-1（工程与双模引擎，Codex）**：初始化 `Vite + React + TS + Tailwind` 项目、实现 `vault/` 解析器、开发态本地读写/上传中间件、构建态静态清单脚本与核心单元测试。
3. **WP-2（暗色微光 ASCII UI、动效与核心功能，Codex）**：严格按第 4 章与 `docs/VISUAL-MOTION-SPEC.md` 实现暗色 Hero ASCII 光场、Eagle 瀑布流 + 终端列表双视图、卡片悬停离散光谱字符波扫、详情解剖页（活体 `iframe` 沙盒 + 三色底切换 + 遥测微条 + 智能一键复制）及本地快捷新建/编辑弹窗。
4. **WP-3（首批 6 条真实种子素材 + AI 归档指南，Codex）**：只读提取个人网站 4 个动效与 Codex 2 个视觉 Skill，逐条产出独立自运行 `demo.html`、`notes.md`、`prompt.md`、`meta.json`，并生成 `docs/AI-ARCHIVE-GUIDE.md`。
5. **WP-4（独立验收与 GitHub Pages 准备，Codex 执行构建测试 + Antigravity 逐项审查）**：全量 `npm test`、`tsc --noEmit`、`npm run build` 验收，验证开发态读写与静态产物的 `dist/` 一致性，配置 GitHub Pages Actions 模板（待你提供仓库地址并明确授权后再推送发布）。

---

## 9. yulia 最终拍板记录（WP-0 已全部冻结）

- [x] **暗色液态玻璃 / 毛玻璃卡片 + 背景模糊**（已冻结写入 v1.0 + `VISUAL-MOTION-SPEC.md` v1.2）
- [x] **悬停瞬态多色微粒波扫**（已冻结）
- [x] **站点正式名称**：`Visual Lab`（已冻结，已授权启动 Codex WP-1）
