# 视觉与动效参考反推规格书（Dark Phosphor ASCII Archive）

- **版本**：`v2.1 冻结版（Visual Lab · 无缝半屏 Hero + 单一瀑布流 + 单色液态镜面悬停 + Hover 3行速览抽屉 + Mobbin 毛玻璃详情浮窗）`
- **分析方法**：融合 `visual-style`（便携式视觉设计系统提取）与 `motion-reference-breakdown`（参考动效拆解与目标项目转译）
- **生成日期**：2026-12-14
- **目标项目**：`/Users/lei/Desktop/素材空间`（默认暗色主题为主的视觉风格母版与动效标本馆）

---

## 参考素材盘点（直接观测证据）

| 编号 | 素材形态 | 视觉与内容概述 | 在本项目中的转译定位 |
| :--- | :--- | :--- | :--- |
| **Ref-1** | 图片（`ASCII AESTHETIC` 水母海报） | 极深暗底（近黑微靛）+ 等宽字符密度映射明暗的发光水母轮廓 + 克制冷白/紫蓝磷光 Bloom + 粗点阵标题 | **视觉情绪锚点**：证明暗色 ASCII 的高级感来自「字符明暗密度 + 柔和磷光溢出」，而非俗套纯绿黑客风 |
| **Ref-2** | 图片（`what's on your mind?` 水母搜索页） | 深海靛黑底 + 极淡全屏等间距字符/像素底纹 + 虚实漂浮的发光 ASCII 水母 + **极度克制的现代细无衬线标题与 1px 半透明细边搜索框** | **首页 Hero 与搜索区架构原型**：ASCII 只做氛围层与空间感，搜索输入条与文字正文保持轻盈现代暗色细线 UI |
| **Ref-3** | 视频 1（四季秋千 ASCII 风景 + 下方实时源码滚动，`00:00–00:13`，`00:05–00:12` 含 `2x` 播放条） | 上半为全彩点阵像素/字符微光画布（夏→秋→冬→夏），左下带等宽实时状态指标（如 `swing +2.1°`）；下半为暗色终端代码视窗（`exide.py · running · 30`）随画面同步滚动 | **详情解剖页氛围参考**：活体画布 + 等宽实时状态微标 + 暗色源码/参数面板的实验室呼吸感 |
| **Ref-4** | 视频 2（2×2 暗黑卡片阵列 `Syntara`，`00:00–00:04`，`00:01–00:04` 含 `2x` 播放条） | 深黑底（`#050506`）上的深炭黑微圆角卡片（`1px` 低对比细灰边）+ 左上现代标题/副标 + 右上低对比等宽编号 `001–004` + 中央自转单色 ASCII 3D 星环，激活时掠过一道**离散彩色像素/字符光谱波扫** | **核心卡片容器 & 主微交互原型**：静息 100% 克制单色零干扰（绝不抢素材风头），悬停/聚焦时释放极有记忆点的离散光谱字符波扫 |

---

## Part A：便携式视觉设计系统（`visual-style` 提取格式）

```yaml
name: "Dark Liquid-Glass ASCII Archive"
name_zh: "暗色液态玻璃 × 微光 ASCII 素材空间"
version: "1.1"
style_prompt_short: "Deep-space obsidian archive combining dark liquid-glass frosted cards with specular top highlights and backdrop blur, faint deep-sea ASCII grids, monochrome ASCII geometry at rest, and chromatic particle-sweep micro-interactions on hover."
style_prompt_full: "A dark-mode digital visual and motion archive combining obsidian-indigo void surfaces (#050608) and restrained deep-sea ambient radial glows with dark liquid-glass / frosted-glass cards (translucent dark surface, 12-18px backdrop-filter blur with subtle saturation boost, delicate 1px translucent hairline borders, and crisp specular top-edge specular highlights). Ultra-legible modern sans-serif titles pair with low-contrast monospace index numbers (001, 002). The hero canvas breathes with a faint deep-sea ASCII dot/character grid and 1-2 soft bioluminescent ASCII drift forms behind a floating liquid-glass command search bar. Asset cards keep high-definition media pristine and monochrome ASCII geometry quiet at rest; on hover or focus, specular border illumination and a brief chromatic ASCII multi-color particle-sweep (ice-blue, violet, cyan, amber, magenta discrete dots) activate and smoothly decay back to monochrome. Strictly avoid cliché Matrix green rain, heavy cyberpunk neon glow, animating backdrop-filter blur radius, or unreadable pixel fonts for Chinese body text."
```

### A.1 色彩与液态玻璃语义 Token（暗色为主 · 毛玻璃层次 + 单色静息 + 多色波扫）

| 语义 Token | 推荐值 | 角色与使用约束 |
| :--- | :--- | :--- |
| `--bg-void` | `#050608` | 全局主底色（极深宇宙黑，对齐 Ref-4 与 Ref-1 深暗底） |
| `--bg-abyss` | `#081122` | 首页 Hero 顶部深海靛蓝微光底色（对齐 Ref-2） |
| `--bg-ambient-glow` | `radial-gradient` 极微弱静态冷蓝/青墨暗光晕（透明度 `0.10–0.16`） | 垫在瀑布流页面极底层的静态深海环境雾，专门给毛玻璃卡片提供柔和的折射层次（零 GPU 动画开销，不干扰看图） |
| `--glass-card` | `rgba(13, 16, 25, 0.62)` + `backdrop-filter: blur(12px) saturate(130%)` | 瀑布流卡片、索引面板主表面（暗色毛玻璃） |
| `--glass-chrome` | `rgba(14, 18, 30, 0.52)` + `backdrop-filter: blur(18px) saturate(145%)` | 顶栏导航、Hero 悬浮搜索条、详情工具条、全屏浮层与新建弹窗（强液态玻璃层次） |
| `--glass-specular` | `inset 0 1px 0 rgba(255, 255, 255, 0.14), inset 0 -1px 0 rgba(255, 255, 255, 0.03)` | 液态玻璃顶缘 1px 镜面折射高光与底缘微收边 |
| `--border-hairline` | `rgba(255, 255, 255, 0.10)` | 默认 1px 液态玻璃冷灰细边（对齐 Ref-2 搜索框与 Ref-4 卡片） |
| `--border-active` | `rgba(186, 214, 255, 0.34)` | Hover / Focus 折射边框提亮（克制冷银蓝，不刺眼） |
| `--ink-primary` | `#F2F3F7` | 主标题、核心正文（高对比柔白，不刺眼纯 `#FFF`） |
| `--ink-secondary` | `#9498A6` | 副标题、拆解正文、次级说明 |
| `--ink-muted` | `#5F6575` | 右上角索引编号（`001`）、来源角标、低对比 ASCII 底纹字符 |
| `--accent-phosphor` | `#8EB8FF` | 默认冷磷光主强调色（冰蓝白，用于选中态、筛选高亮与主复制反馈） |
| `--accent-live` | `#5CE1B8` | 极小面积 `[LIVE]` 活体状态点阵灯（与个人网站冷青微光自然呼应） |
| `--spectrum-sweep` | `["#7AA8FF", "#9B7BFF", "#5EEAD4", "#F6C177", "#F472B6"]` | **已锁定 · 仅限交互瞬态**：Hover / Focus 触发的离散多色微粒 ASCII 波扫色盘，绝不作为静态大色块使用 |

### A.2 字体与可读性分层
- **Display 站点标题**：轻盈现代几何无衬线（`Inter` / `Space Grotesk` / `-apple-system`，如 Ref-2 `what's on your mind?` 的清透感）+ 局部等宽 ASCII 标号/像素装饰符（可选极克制的 ASCII 副徽章，避免大面积难认的纯点阵长词）。
- **卡片主标题与中文拆解正文**：现代高清晰无衬线（`PingFang SC` / `Inter` / 系统无衬线），卡片标题 `15–16px / 500`，拆解正文 `14px / line-height 1.75`，**严格禁止中文正文使用点阵像素字**。
- **编号、状态与代码**：`JetBrains Mono` / `SFMono-Regular` / `ui-monospace`（用于 `001` 编号、`[LIVE]`、`SANDBOX // 60FPS`、技术栈微标与源码区）。

### A.3 空间、液态玻璃形态与反模式红线
- **液态玻璃圆角与折射层次**：
  - 卡片与工作台面板采用 `12–16px` 柔和圆角 + 暗色毛玻璃表面（`--glass-card`）+ 顶部 `1px` 镜面折射高光线（`--glass-specular`）+ 极克制暗色景深投影，在深海微光背景上形成轻盈通透的玻璃漂浮层次。
  - 搜索栏、导航栏与浮层工具条使用更高模糊度与通透度的 `--glass-chrome`（`blur(18px)`），强化前景悬浮感。
  - **液态玻璃性能铁律**：**绝对禁止对 `backdrop-filter` 的 `blur()` 半径做 CSS 过渡动画**（极易导致瀑布流掉帧）；Hover 仅过渡 `border-color`、`background-color`、`box-shadow`（微小外光）与 `transform`。移动端（`< 768px`）卡片模糊度降级为 `blur(8px)` 或高不透明半透底以防滚动掉帧。
- **内容隔离铁律**：瀑布流卡片内的高清视觉图与详情页活体 `iframe` 保持 100% 原始画质，无 ASCII 滤镜覆盖；详情页仍保留 `[DARK]` / `[PAPER]` / `[GRID]` 三色预览底切换，以便预览浅纸感风格母版（如粗野主义、红白编辑风）。
- **反向约束（绝对禁止）**：
  - 禁止黑底绿字“黑客帝国代码雨”刻板印象；
  - 禁止高饱和彩色霓虹发光边框或廉价赛博朋克渐变；
  - 禁止把毛玻璃做成灰蒙蒙发白的脏糊效果（必须保持深黑通透基底 + 锐利 1px 折光顶边）；
  - 禁止在瀑布流卡片区域背后铺满高亮度动态漂浮粒子导致看图分心；
  - 禁止中文正文使用点阵像素字。

---

## Part B：参考动效拆解与目标项目转译（`motion-reference-breakdown` 规范）

### 1. 机制摘要
本次拆解综合 **Ref-4（核心卡片交互）** 与 **Ref-2 / Ref-3（空间光场与解剖终端氛围）**：
- **核心卡片机制（源自 Ref-4）**：静息时 ASCII 3D 几何字符仅以低对比纯黑白灰匀速缓慢自转，保持画廊整体零色彩干扰；被激活时沿几何表面扫过一道**离散光谱彩色像素/字符波（Chromatic ASCII Sweep）**，随后自然退回单色。
- **空间氛围机制（源自 Ref-2 & Ref-3）**：首页顶部 Hero 在极暗深海字符网格上叠加 1–2 组柔和磷光 ASCII 漂浮体与微弱指针呼吸响应，而详情解剖页借用 Ref-3 的等宽实时遥测状态条建立“活体实验室”质感。

### 2. 关键帧时间线

> **证据纪律声明**：Ref-3（`00:05–00:12`）与 Ref-4（`00:01–00:04`）录屏底部均显示**「2 倍速」播放条**，因此原始实机节奏约为视频体感的 **0.5 倍速（更从容舒缓）**。下表中时间码严格对应原视频位置；所有转译后的 `duration` / `easing` 均为 **「实现建议，需实测微调」**。

#### Ref-4（宇宙 ASCII 卡片阵列 `media_1797139150205_6a8b0026.mp4`）

| 视频位置 | 元素与状态 | 可见变化 | 输入或外部线索 | 判定 |
| :--- | :--- | :--- | :--- | :--- |
| `00:00` | 初始态：4 张深炭黑圆角卡（`001–004`） | 卡片外框极暗静止，4 组 ASCII 3D 星环/网格几何体呈纯灰白单色，以不同倾斜角缓慢自转 | 无光标操作，自动循环展示 | 观察 |
| `00:01` | 首次可见变化：卡片 `001` 激活峰值 | `001` 星环中下弧段出现高饱和离散彩色字符/点阵像素（蓝、青、黄、紫红混色闪耀），随弧面扫动；`002–004` 仍保持纯灰白单色 | 底部出现 `2 倍` 播放条（实际节奏约慢一倍） | 观察 |
| `00:02` | 焦点接力：`001` 复位，`002` 进入峰值 | `001` 迅速褪回纯灰白单色；`002` 球冠字符簇中部点亮离散蓝/青/红微粒光点，密度从中心向外衰减 | 自动巡检或模拟依次悬停效果 | 观察 / 推断（触发源为轮播或悬停） |
| `00:03` | 焦点接力：`003` 轻扫 → `004` 峰值 | `003` 单环左下侧闪过细长彩光带，紧接着 `004` 双轨交叉星环被大范围离散彩色字符波扫点亮，层次感最强 | `2 倍` 速连续播放 | 观察 |
| `00:04` | 落定与循环复位 | `004` 彩光衰减回归单色灰白，所有卡片重回低干扰单色自转态（`00:05` 为手机控制中心录屏结束） | 录屏终止 | 观察 |

#### Ref-3（四季秋千 ASCII + 源码分屏 `media_1797139143532_4a535c1e.mp4`）

| 视频位置 | 元素与状态 | 可见变化 | 输入或外部线索 | 判定 |
| :--- | :--- | :--- | :--- | :--- |
| `00:00–00:04` | 初始态（夏绿）：点阵画布 + 下方代码区 | 上半点阵树冠与湖面随微风柔和明暗闪烁，秋千小幅摆动；左下角 `swing +2.1°` 等宽指标实时微变；下方代码区随 `fish()` / `canopy()` / `butterfly()` 平滑滚屏 | `1x` 原速播放，标明 `running · 30`（约 30fps） | 观察 |
| `00:05–00:08` | 季节转折（秋红橙 + 落叶） | 色相从翠绿平滑插值过渡为焦糖红橙，点阵微光 Bloom 增强，上方出现下落字符/像素落叶；下方同步切至 `seasons()` / `falling()` 代码段 | 底部进入 `2 倍` 速播放 | 观察 |
| `00:08–00:11` | 视觉极值（冬雪冷灰蓝） | 树叶清空露出深色枝干，斜向飘雪像素叠加湖面冷灰反光；下方滚动至 `snowfall()` / `snow()` | `2 倍` 速播放 | 观察 |
| `00:12–00:13` | 周期复位（回归夏绿） | 色彩重新回暖过渡至初夏树冠与湖光，形成无缝闭环 | 恢复正常播放结束 | 观察 |

---

### 3. 目标项目适配设计（保留、改写与交互状态机）

#### 3.1 保留项（直接落地到「素材空间」）
1. **首页顶部 Hero：深海微暗 ASCII 光场 + 极简现代命令搜索条（借鉴 Ref-2 + Ref-1）**
   - 仅限首页顶部 Hero 区域（高度克制在约 `260–320px`，避免把瀑布流挤出首屏），底层绘制极低对比的等宽字符点阵背景与 1–2 个缓慢呼吸漂浮的发光 ASCII 柔光团（水母/星云形态，采用冷蓝白微磷光），鼠标移过 Hero 时给予极轻柔的字符亮度涟漪反馈。
   - 搜索框借鉴 Ref-2：1px 半透明细边、极暗半透明底色、右侧配等宽快捷键微标（如 `/` 聚焦、`ESC` 清空），干净得像一件精密仪器。
2. **首页瀑布流与索引卡片：深炭黑细框容器 + 单色 ASCII 静息 + Hover 光谱波扫（借鉴 Ref-4）**
   - 卡片表面采用 `#0B0C10` + `1px` 极细暗边框 + `12px` 圆角；右上角放置低对比等宽编号 `001`，左下角放置来源/技术栈微标。
   - **两种视觉载体自然融合**：
     - **有封面图/活体预览的素材卡**：主体清晰展示高清封面或轻量预览，绝不加 ASCII 遮罩干扰原图；Hover 时触发卡片外框冷银蓝微亮 + **卡片顶栏微字符状态带（ASCII Ticker/Bar）掠过一道离散光谱波扫**。
     - **纯规则/无图或风格母版默认封面卡**（以及空状态占位）：内置一颗**轻量单色 ASCII 3D 旋转几何体（星环 / 球面 / 网格）**，静息为纯灰白，Hover 时完整触发 Ref-4 同款 **离散光谱字符波扫（Chromatic ASCII Sweep）**！
3. **详情解剖页：暗色实验室遥测状态条（借鉴 Ref-3）**
   - 左侧活体 `iframe` 画框底部/顶部嵌入极简等宽遥测微条（例如 `SPECIMEN // 001 · LIVE SANDBOX · BG: DARK`），右侧源码与笔记区采用深色半透明终端层次，与活体画布形成有机一体感。

#### 3.2 改写项（为「素材空间」真实任务让路）
- **改写 1（拒绝全屏粒子干扰看图）**：Ref-2 是纯聊天入口页，全屏都是水母背景；但素材空间下方是大面积高清 Eagle 瀑布流，因此 Hero ASCII 光场必须在顶部底部做自然渐变消融至纯 `#050608`，**瀑布流区域背后绝对干净**。
- **改写 2（拒绝 2×2 均分硬套瀑布流）**：Ref-4 仅展示 4 张等大卡片；素材空间需承接数量不断增长且比例各异的视觉参考图与动效，因此沿用已确认的 **Eagle 瀑布流（`MASONRY`）+ 紧凑终端档案表（`INDEX`）双视图**，只继承 Ref-4 的卡片材质、排版留白、编号体系与光谱波扫微交互。
- **改写 3（不把 Ref-3 复杂风景搬进主站）**：Ref-3 的四季演算仅提取其「画布 + 实时状态微标 + 等宽代码」的空间气质，不在主站首页运行重型全彩像素风景。

#### 3.3 交互状态机与打断规则（必填）

```text
[Idle 静息态]
  ├─ 卡片边框：1px rgba(255,255,255,0.08)
  ├─ 字符微件/无图几何体：纯单色灰白，低速平稳自转（~24fps，实现建议）
  └─ 事件：pointerenter / focus-visible ──▶ 进入 [Sweep 激活波扫态]

[Sweep 激活波扫态]
  ├─ 边框平滑提亮至 rgba(186,214,255,0.28)（220ms cubic-bezier(0.22, 1, 0.36, 1)，实现建议，需实测微调）
  ├─ 光谱波扫相位 sweepProgress: 0 → 1（约 680ms ease-out，实现建议，需实测微调），沿左→右或弧面点亮离散彩色字符并伴随柔和衰减尾迹
  ├─ 规则 A（悬停停留）：波扫完成后保持边框微亮与柔和冷蓝强调态（不无限高频闪烁彩虹，避免刺眼）
  ├─ 规则 B（中途移出 pointerleave / blur）：不生硬瞬断，保留当前相位继续完成余辉衰减（~260ms 线性归零回单色），边框平滑回落
  └─ 规则 C（快速连划/重入）：先取消旧的衰减/重入计时器，若距离上次波扫结束超过 250ms 则重新发起一次干净波扫，否则平滑续接不抖动

[Mobile / Touch 触屏降级]
  ├─ 无 Hover 态：卡片默认保持干净的深炭黑单色高质感呈现，点击直接进入详情页（不做假 hover 滞留）
  └─ 按下反馈（:active）：提供干脆的 120ms 边框提亮与微缩放（0.99），确保触控反馈明确
```

---

### 4. 技术路线与性能底线

| 动效模块 | 推荐技术路线 | 性能与节能底线 |
| :--- | :--- | :--- |
| 卡片边框提亮、按钮状态、Tab 切换、弹窗进出场 | **纯 CSS Transition / Keyframes**（仅动画 `transform`、`opacity`、`border-color`） | 零主线程 JS 开销，无布局重排 |
| 首页 Hero 深海 ASCII 呼吸光场 | **单张轻量 Canvas 2D**（内部网格限制在约 `90 × 32` 字符单元，帧率封顶 `24–30fps`） | `IntersectionObserver` 滚出视口即停绘；`document.hidden` 停绘；移动端密度减半；**绝不使用额外 WebGL 上下文，把 GPU 留给详情页动效沙盒** |
| 卡片 ASCII 3D 星环 / 顶栏字符光谱波扫 | **轻量 Canvas 2D / 轻量等宽文本波扫**（仅可视区内活跃，同时运行波扫的卡片上限 ≤ 2） | 不引入 Three.js 到主站壳层，保持首屏包体极轻 |
| 详情页素材活体预览（`demo.html`） | 隔离 `<iframe sandbox="allow-scripts">` 独立运行原生 WebGL / Canvas / CSS | 与主站渲染彻底解耦，退出详情页立即销毁释放资源 |
| `prefers-reduced-motion: reduce` 降级 | 全站响应媒体查询 | 冻结 Hero 字符光场为单帧静态图；取消字符波扫动画，仅保留清晰的边框高亮与文字颜色变化 |

---

### 5. 待验证项与双栏验收清单

#### 5.1 已冻结前提（WP-2 v2.1 实机走查最终定稿）
- **已冻结**：
  1. **Hero 无缝衔接与半屏呼吸感**：移除 `.mast` 不透明纯黑硬底色与硬截断遮罩，对像素矩阵 Canvas 施加底部透明羽化蒙版（`mask-image` 渐隐至 `0`）无缝融进全页统一暗场背景；Hero 扩至半屏（`48–52vh`），水母缩小 30–35% 并升级为大跨度慢速有机漂浮轨迹，鼠标光晕衰减半径缩小约一半。
  2. **单一极简瀑布流**：彻底移除书架视图与右上角视图切换胶囊，全站聚焦纯净 Eagle 式瀑布流。
  3. **单色液态镜面悬停（去彩珠边框）**：彻底删除外圈彩色点阵跑马灯与彩虹光晕；全卡统一采用克制暗色液态玻璃微抬（`-3px`）+ 冷银冰白折射边提亮 + 极轻单色冷月白镜面斜向反光。
  4. **卡片 Hover 底部物理向下延展（不遮挡封面、无重影、仅顺推同列）**：采用显式多列瀑布流（4/3/2/1 独立纵列），卡片唯一标题下方通过平滑 `grid-template-rows: 0fr → 1fr` 向下物理长出扩展区（100% 不遮挡视觉封面，不引发跨列跳列重排），展示限高 **3 行截断（`line-clamp: 3`）** 的提示词摘要 + `lucide-react` 图标按钮组（`复制` + 仅限 `hasLiveDemo` 显示的 `试玩 Play` + `详情`；纯静态视觉图彻底隐藏 `Play`）。
  5. **Mobbin 式原页毛玻璃详情浮窗 + 右栏规整化**：点击卡片封面或 `详情` 在原页之上居中浮起双栏液态玻璃浮窗，底层瀑布流加暗色毛玻璃模糊遮罩（零跳页、保滚动位），支持右上角 `×`/点遮罩/`ESC` 秒关与 `←`/`→` 键盘连刷，并静默同步 Hash 分享链接；左栏图标工具条统一正圆尺寸与基线对齐；右栏**移除色值行**、主复制按钮**吸底固定（Sticky Footer CTA）**。

#### 5.2 获准实现后的双栏验收
- **AI / Codex 侧静态与工程验收**：
  - 核对全站 CSS 变量与 Token 绑定（无散落硬编码亮白背景或俗套黑客绿）；
  - 核对状态机完整覆盖 `pointerenter` / `pointerleave` / 快速重入 / `focus-visible` / `document.hidden` / `IntersectionObserver` 停绘与 `prefers-reduced-motion` 静态降级；
  - `tsc --noEmit`、`npm test`、`npm run build` 全绿通过。
- **交付给 yulia 的浏览器/真机验收清单（实现后核对）**：
  1. **首屏第一眼观感**：深黑底色、极淡深海 ASCII 光场与极简搜索栏是否高级克制，且第一屏能自然露出下方素材瀑布流？
  2. **卡片静息 vs 悬停手感**：静息态卡片是否足够安静、不和高清封面/动效抢戏；鼠标划过时边框提亮与 ASCII 离散光谱波扫是否干脆丝滑、中途快速划走是否无卡顿闪烁？
  3. **中文阅读与代码可读性**：进入详情页阅读中文拆解思路、参数表与 Prompt 时是否清晰舒适无视觉疲劳？
  4. **双视图与暗/浅底切换**：在 `MASONRY` 瀑布流与 `INDEX` 紧凑列表间切换是否流畅；在详情页把粗野主义/红白编辑风样本切到 `[PAPER]` 浅底预览时对比是否舒适？
  5. **性能与移动端**：长时间停留在首页或连续切换多个活体动效时风扇/掉帧是否平稳，手机窄屏排版是否清爽可复制？
