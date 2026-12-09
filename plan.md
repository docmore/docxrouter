# docxrouter-land 文档解析工作台改版计划

> 参考页面：`https://vlmocr.top/models/bf14fd18-77d3-4050-9538-ae42507c30b4/samples/08ea598b-8235-4a1a-9ac3-75bc0c06fe09`
>
> 目标：把 `/parse` 从「营销式介绍 + 表单式解析」改成类似参考页的「文档列表 + 文档预览 + 解析结果」全屏工作台，并补齐上传、模型选择、模型参数配置和预览/结果双向联动。

---

## 1. 参考页分析

### 1.1 页面结构

参考页是一个占满视口的应用型页面，不是营销落地页：

```
┌──────────────────────────────────────────────────────────────────────┐
│ 返回模型广场 · 模型名/Logo · 试下我的文档       官网 · GitHub · HF · 魔搭 │
├──────────────┬───────────────────────────────────────────────────────┤
│ 示例文档      │ 文档预览                        解析预览               │
│ ┌──────────┐ │ ┌─────────────────────────────┐ ┌───────────────────┐ │
│ │ 缩略图    │ │ │ 页码 / 缩放 / 适配 / 全屏   │ │ 成功 · 1.8s · 对比 │ │
│ │ 标题/页数 │ │ ├─────────────────────────────┤ ├───────────────────┤ │
│ └──────────┘ │ │                             │ │ header  第1页 区块1 │ │
│ ┌──────────┐ │ │      文档图像 + 元素框       │ │ 2011年3月           │ │
│ │ 缩略图    │ │ │      编号 / 高亮 / 点击      │ ├───────────────────┤ │
│ └──────────┘ │ │                             │ │ text    第1页 区块4 │ │
│              │ │                             │ │ 低分子吡啶盐...      │ │
│ 分页         │ └─────────────────────────────┘ └───────────────────┘ │
│              │              ← 可拖拽调整左右宽度 →                    │
└──────────────┴───────────────────────────────────────────────────────┘
```

关键布局特征：

- 顶部应用栏约 56–64px：返回入口、当前模型切换、模型名称与 Logo、主操作按钮、外链。
- 左侧文档列表约 220–280px，可折叠到约 120px；列表项是缩略图 + 标题 + 页数/元信息，选中项有强调边框。
- 中间和右侧是可拖拽分栏，默认大致 48% / 52%，比例限制约 30%–70%。
- 中间是文档预览，顶部工具栏包含页码、上一页/下一页、缩小、缩放百分比、放大、适配宽度、全屏。
- 右侧是解析结果，顶部包含状态、耗时、Token、对比入口；主体是逐区块卡片。
- 页面整体没有营销 Hero、没有大面积说明文字，信息密度高、边框细、圆角小、留白克制。

### 1.2 预览与结果联动方式

参考页已经实现了完整的双向联动，建议直接借鉴其交互模型：

1. **预览 → 结果**
   - 文档图上的元素框带编号，点击元素框后设置 `activeBlockId`。
   - 右侧对应结果卡片滚动到可视区域并高亮。
   - 悬停元素框时只高亮对应卡片，不强制滚动。

2. **结果 → 预览**
   - 悬停结果卡片时，左侧对应元素框高亮。
   - 点击结果卡片时，左侧预览滚动到对应区域并高亮。
   - 如果区块没有 bbox，只提示「该区块没有坐标」，不滚动。

3. **滚动监听**
   - 预览区滚动时，根据视口中心最近的 bbox 更新当前区块高亮。
   - 结果区滚动时，根据视口顶部/中心最近的卡片更新当前区块高亮。
   - 滚动只更新高亮，不反向触发另一侧的自动滚动，避免两个滚动容器互相抢夺。
   - 代码中使用短时间锁（约 1.8s）和 `requestAnimationFrame` 节流，防止点击滚动后又被滚动监听改回去。

4. **可访问性**
   - 元素框、结果卡片都可通过键盘聚焦。
   - `Enter` / `Space` 触发与点击相同的联动。
   - 使用 `aria-label` 描述「第 N 个元素 / 类型」。

参考页使用的关键 DOM 约定值得复用：

- 预览区域：`data-region-id` / `data-block-id`。
- 结果卡片：`data-block-id`。
- 当前卡片：`workspace-result-card--active`。
- 当前元素框：`data-active="true"`。
- 结果卡片使用 `content-visibility: auto`，避免长结果一次性渲染过重。

### 1.3 参考页的视觉语言

- 浅色纸面背景、细边框、低饱和强调色。
- 结果卡片头部：左侧类型（如 `header`、`text`、`image`、`figure_title`），右侧「第 1 页 · 区块 N」和「成功」。
- 卡片正文保留 Markdown 排版；图片块显示裁切预览；表格块显示结构化表格。
- 元信息使用小号等宽字体，状态使用浅色 Badge。
- 当前区块用左侧强调色边框、浅色背景或强调文字表示，不使用强阴影。

---

## 2. 当前项目现状与差距

### 2.1 当前 `/parse` 的实现

当前页面主要文件：

- `src/app/parse/page.tsx`：营销式标题 + `SectionHead` + `ParseWorkbench`。
- `src/components/parse/parse-workbench.tsx`：左侧 4 栏「来源 / 模型 / 输出选项」，右侧 8 栏结果。
- `src/components/parse/source-picker.tsx`：上传图片或选择示例文档。
- `src/components/parse/model-picker.tsx`：模型列表，支持单选/对比。
- `src/components/parse/result-panel.tsx`：Markdown / 元素标注 / 表格 / 公式 / JSON 五个 Tab。
- `src/components/doc/document-stage.tsx`：上传图片或示例文档渲染，叠加 bbox，支持 hover 高亮。
- `src/app/api/parse/route.ts`：单图、单模型、`options` 三个布尔值。
- `src/lib/parse/router.ts`、`upstream.ts`、`demo.ts`：统一解析路由、上游适配、演示兜底。

已经具备、应尽量复用的能力：

- 模型注册表 `src/lib/models.ts`，包含 3 个模型和能力信息。
- 图片上传校验 `src/lib/parse/image.ts`、`src/lib/parse/limits.ts`。
- 示例文档与预置结果 `src/lib/examples.ts`、`src/lib/parse/example-result.ts`。
- bbox 叠加、示例文档坐标实测 `src/components/doc/document-stage.tsx`。
- Markdown、LaTeX、表格、JSON 渲染 `MarkdownView`、`LatexView`、`ResultPanel` 内部组件。
- 现有 `ParseOptions` 和统一返回结构 `UnifiedParseResult`。

### 2.2 主要差距

| 需求 | 当前状态 | 需要补齐 |
| --- | --- | --- |
| 全屏工作台 | 营销 Hero + 上下滚动页面 | 应用型全屏布局，隐藏站点页脚，工作台占满视口 |
| 文档列表 | 只有「示例文档」选择卡片 | 我的上传 + 示例文档，缩略图、状态、选中态、删除、折叠 |
| 上传 | 单图上传，藏在左侧面板 | 按钮 / 拖拽 / 粘贴上传，进入文档列表并自动选中 |
| 模型选择 | 左侧完整模型列表 | 顶部紧凑选择器 + 弹层，保留 live/demo 标记 |
| 模型参数 | 只有 3 个输出布尔值 | 参数抽屉，按模型持久化，支持提示词、表格格式、温度等 |
| 文档预览 | 只在「元素标注」Tab 中出现 | 独立预览面板，页码、缩放、适配、元素框交互 |
| 解析结果 | 聚合 Markdown + 多 Tab | 按元素/区块的卡片列表，支持状态、类型、图片块 |
| 预览/结果联动 | 只有悬停高亮，无滚动联动 | 双向点击滚动、悬停高亮、滚动监听、防抖/防循环 |
| API 参数 | `options` 三个布尔值 | 新增规范化 `params`，向后兼容旧请求 |

---

## 3. 改版目标

### 3.1 总目标

把 `/parse` 主体改造成类似参考页的全屏文档解析工作台：

1. 左侧「文档列表」管理上传文档和示例文档。
2. 中间「文档预览」显示文档图像、页码、缩放和元素框。
3. 右侧「解析结果」按区块展示结构化结果。
4. 顶部提供模型选择、模型参数配置、开始解析。
5. 预览元素框与结果区块双向联动。
6. 保持现有 demo/live 模式和示例文档能力不回归。

### 3.2 首版范围

- 文档单位：一份文档对应一张图片或一个示例页；数据结构预留 `pages` 字段，但首版不实现 PDF/多页解析。
- 模型：沿用现有 3 个模型，不新增上游。
- 参数：首版落地通用参数，模型特有参数用 schema 预留，不伪造未验证能力。
- 对比：保留现有对比能力作为次级入口；核心验收以单模型工作台为主。
- 持久化：参数和分栏比例写 `localStorage`；上传文档首版保存在会话内，刷新后清空。若要刷新保留，再追加 IndexedDB 阶段。

### 3.3 非目标

- 不实现用户登录、后端文档库、对象存储。
- 不实现 PDF 逐页渲染和多页合并。
- 不引入新的重型依赖或 UI 框架。
- 不修改模型能力数据，不夸大上游支持。
- 不为了视觉效果牺牲现有 API 的向后兼容。

---

## 4. 目标布局与组件拆分

### 4.1 桌面端布局

```
ParseWorkspace
├─ WorkspaceTopbar
│  ├─ 返回模型广场 / 文档解析
│  ├─ ModelSelect（当前模型 + 切换弹层）
│  ├─ ModelParamsButton（参数，带已修改标记）
│  ├─ RunButton（开始解析 / 重新解析）
│  └─ CompareButton（可选，次级）
└─ WorkspaceBody
   ├─ DocumentSidebar
   │  ├─ 文档列表标题 + 上传按钮 + 折叠按钮
   │  ├─ 我的文档
   │  └─ 示例文档
   └─ WorkspaceMain
      ├─ SplitPane
      │  ├─ DocumentPreviewPane
      │  │  ├─ PreviewToolbar（页码 / 缩放 / 适配 / 全屏）
      │  │  └─ DocumentStage（文档图 + bbox）
      │  └─ ParseResultPane
      │     ├─ ResultHeader（状态 / 耗时 / Token / 视图）
      │     └─ ResultBlockCard × N
      └─ 空状态 / 加载态 / 错误态
```

### 4.2 建议新增文件

```text
src/components/parse/workbench/
├─ parse-workspace.tsx          # 客户端工作台根组件，状态编排
├─ workspace-types.ts           # WorkspaceDocument / ParseSnapshot / 状态类型
├─ workspace-topbar.tsx         # 顶部应用栏
├─ model-select.tsx             # 模型选择弹层
├─ model-params-sheet.tsx       # 模型参数抽屉
├─ document-sidebar.tsx         # 文档列表
├─ document-list-item.tsx       # 单个文档项
├─ document-preview-pane.tsx    # 预览面板与工具栏
├─ parse-result-pane.tsx        # 结果面板
├─ result-block-card.tsx        # 单个结果区块
├─ result-block-content.tsx     # 文本/表格/公式/图片渲染
├─ split-pane.tsx               # 可拖拽分栏
└─ use-workspace-link.ts        # 双向联动与滚动监听
```

服务端与类型文件：

```text
src/lib/parse/params.ts         # ParseParams 默认值、校验、schema、options 映射
src/app/api/parse/route.ts      # 接收 params，保持旧 options 兼容
src/lib/parse/router.ts         # 传递 params
src/lib/parse/upstream.ts       # 将 params 映射到上游请求体
```

布局与样式：

```text
src/app/parse/page.tsx          # 去掉 SectionHead，渲染 ParseWorkspace
src/app/layout.tsx              # 允许 /parse 隐藏站点 Header/Footer
src/components/site-chrome.tsx  # 可选：按 pathname 切换站点 chrome
src/app/globals.css             # 工作台、元素框、结果卡片、滚动条样式
```

### 4.3 响应式策略

- `>= 1280px`：文档列表 + 预览 + 结果三栏；中间与右侧可拖拽。
- `1024–1279px`：文档列表可折叠；预览/结果默认 50/50，最小宽度不足时允许横向滚动。
- `768–1023px`：文档列表变成抽屉；预览/结果改为顶部 Tab 切换。
- `< 768px`：单栏 Tab「文档 / 预览 / 结果」；模型参数使用底部 Sheet；不显示拖拽分栏。
- 所有断点下避免页面级横向滚动，长内容只在各自面板内滚动。

---

## 5. 数据模型与状态设计

### 5.1 文档模型

```ts
type DocumentStatus = "idle" | "parsing" | "ready" | "error";

interface WorkspaceDocument {
  id: string;
  title: string;
  source:
    | { kind: "upload"; file: File; url: string }
    | { kind: "example"; slug: string };
  thumbnailUrl?: string;
  pageCount: number;
  width?: number;
  height?: number;
  sizeBytes?: number;
  status: DocumentStatus;
  error?: string;
  createdAt: number;
}
```

注意：

- 上传文档必须保存 `File` 与 `URL.createObjectURL()` 的 URL。
- 删除文档或组件卸载时 `URL.revokeObjectURL()`，避免内存泄漏。
- 示例文档通过 `EXAMPLES` 生成，不创建 object URL。

### 5.2 解析快照

```ts
interface ParseSnapshot {
  key: string;
  documentId: string;
  modelId: ModelId;
  params: ParseParams;
  status: "loading" | "done" | "error";
  result?: UnifiedParseResult;
  error?: string;
  startedAt: number;
  durationMs?: number;
}
```

缓存 key：

```ts
const snapshotKey = (docId: string, modelId: ModelId, params: ParseParams) =>
  `${docId}::${modelId}::${stableStringify(params)}`;
```

行为约定：

- 同一文档 + 同一模型 + 同一参数重复解析时，可复用已有快照（用户主动「重新解析」时忽略缓存）。
- 切换模型时，如果当前参数下有快照就展示，否则展示「尚未解析」空状态。
- 修改参数后，当前快照 key 不存在；如果同一文档/模型存在旧快照，显示旧结果并加「参数已修改，结果可能过期」提示。
- 对比模式使用同一文档的多个模型快照，不改变单模型主流程。

### 5.3 工作台状态

```ts
interface WorkspaceState {
  documents: WorkspaceDocument[];
  activeDocumentId: string | null;
  modelId: ModelId;
  paramsByModel: Record<ModelId, ParseParams>;
  snapshots: Record<string, ParseSnapshot>;
  splitRatio: number;
  activeBlockId: string | null;
  hoveredBlockId: string | null;
  sidebarCollapsed: boolean;
  mobileTab: "documents" | "preview" | "result";
}
```

派生状态：

- `activeDocument = documents.find(...)`。
- `currentSnapshot = snapshots[snapshotKey(...)]`。
- `previousSnapshot = 最近一次同文档同模型但参数不同的快照`。
- `isStale = !currentSnapshot && previousSnapshot`。
- `canParse = activeDocument && !isParsing`。

---

## 6. 分步实施计划

> 每一步都建议单独完成、单独验证，不要把所有改动堆在一个提交里。
> 每个提示词都可以直接交给编码代理执行；提示词中已包含边界和验收要求。

### Step 0：基线与约束确认

**目标**

- 确认当前代码可构建、可运行，记录改动前状态。
- 阅读 Next.js 16 的项目内文档，避免使用过时 API。
- 确认现有 `src/lib/parse/upstream.ts` 等未提交修改，不要覆盖无关改动。

**操作**

```bash
cd docxrouter-land
pnpm typecheck
pnpm lint
```

**提示词**

```text
你在 docxrouter-land 仓库中工作。先不要改业务代码。

任务：
1. 阅读仓库根目录 AGENTS.md，以及 node_modules/next/dist/docs/ 中与 App Router、Client Components、useSearchParams、layout 相关的文档。
2. 运行 pnpm typecheck 和 pnpm lint，记录当前基线结果。
3. 查看 src/app/parse/page.tsx、src/components/parse/parse-workbench.tsx、src/components/doc/document-stage.tsx、src/lib/parse/*，用 10 行以内总结当前数据流。
4. 用 git status 确认已有未提交修改，后续不要覆盖 src/lib/parse/upstream.ts 的现有改动。

输出：基线结果、关键文件清单、你准备采用的组件拆分方案。
```

**验收标准**

- [ ] 已阅读 AGENTS.md 和 Next 16 相关文档。
- [ ] `pnpm typecheck` 与 `pnpm lint` 的基线结果已记录。
- [ ] 已确认现有未提交修改，不会误删或覆盖。
- [ ] 能说清楚当前 `/parse` 的请求链路：页面 → `ParseWorkbench` → `/api/parse` → `parseDocument` → 上游/演示。

---

### Step 1：全屏工作台骨架与沉浸式布局

**目标**

- `/parse` 去掉营销 Hero，改成占满视口的应用型工作台。
- 建立 Topbar / DocumentSidebar / SplitPane / Preview / Result 五块骨架。
- 先放占位内容，不接真实解析逻辑。

**操作**

- 修改 `src/app/parse/page.tsx`：保留 metadata，移除 `SectionHead`，渲染 `ParseWorkspace`。
- 新增 `parse-workspace.tsx`、`workspace-topbar.tsx`、`split-pane.tsx`。
- 修改 `src/app/layout.tsx`：在 `/parse` 隐藏站点 Header/Footer。推荐新增客户端 `SiteChrome`，通过 `usePathname()` 判断；不要为此大规模移动路由目录。
- 在 `globals.css` 增加工作台容器、分栏手柄、滚动条、结果卡片基础样式。

**提示词**

```text
在 docxrouter-land 中实现 /parse 的全屏工作台骨架。

要求：
1. 修改 src/app/parse/page.tsx，移除 SectionHead 营销区，保留 metadata 和 searchParams 解析，渲染新的 ParseWorkspace。
2. 新增 src/components/parse/workbench/parse-workspace.tsx，桌面端布局为：
   顶部 Topbar（高度 56–64px）
   下方 grid：左侧 280px 文档列表 + 右侧主区域
   右侧主区域：顶部工具条 + SplitPane（预览 / 结果）
3. 新增 SplitPane：
   - 默认 0.5，范围 0.3–0.7。
   - 鼠标/触控拖拽调整，键盘 ArrowLeft/ArrowRight 调整。
   - 双击重置 0.5。
   - 比例写 localStorage。
   - 窄屏（<1024px）不启用拖拽，改为 Tab。
4. 修改根布局，使 /parse 不显示 SiteHeader 和 SiteFooter；其他页面保持原样。优先新增 SiteChrome 客户端组件按 pathname 判断，不做路由目录大迁移。
5. 这一步只搭骨架，使用占位空状态，不接真实数据。
6. 遵循现有 Tailwind 主题 token（paper/ink/rule/seal 等），不新增颜色体系。

验收：
- 1440×900 下页面无整页纵向滚动，工作台占满视口。
- 左右分栏可拖拽，刷新后比例保留。
- 其他页面 Header/Footer 不受影响。
- pnpm typecheck 通过。
```

**验收标准**

- [ ] `/parse` 不再出现营销 Hero 和 `SectionHead`。
- [ ] 页面在 1440×900 下占满视口，没有页面级纵向滚动。
- [ ] 左、中、右三块区域边界清晰，窄屏自动切换为 Tab。
- [ ] 分栏拖拽范围 30%–70%，比例可持久化。
- [ ] 非 `/parse` 页面仍显示站点 Header/Footer。
- [ ] `pnpm typecheck` 通过。

---

### Step 2：文档列表与上传

**目标**

- 左侧变成真正的文档列表：上传文档 + 示例文档。
- 支持按钮上传、拖拽上传、粘贴上传。
- 选中文档驱动预览和结果区域。

**操作**

- 新增 `workspace-types.ts`、`document-sidebar.tsx`、`document-list-item.tsx`。
- 复用 `EXAMPLES`、`isAcceptedImageType`、`MAX_UPLOAD_BYTES`、`formatBytes`。
- 上传后创建 `WorkspaceDocument`，插入列表顶部并自动选中。
- 示例文档默认全部列出；支持按「全部 / 上传 / 示例」筛选。
- 列表项显示缩略图、标题、页数/大小、状态点。
- 上传文档支持删除；删除时 revoke object URL。
- 侧栏支持折叠，折叠后只显示缩略图。
- 解析 `?example=slug` 初始参数；没有参数时默认选中第一个示例。

**提示词**

```text
实现 /parse 的文档列表与上传。

要求：
1. 新增 document-sidebar.tsx 和 document-list-item.tsx。
2. 文档来源分两类：
   - 上传：PNG/JPEG/WebP/GIF，≤4MB，复用 isAcceptedImageType / MAX_UPLOAD_BYTES。
   - 示例：来自 src/lib/examples.ts 的 EXAMPLES。
3. 上传入口：
   - 「上传文档」按钮。
   - 整个工作台支持拖拽文件。
   - window paste 事件支持粘贴截图。
   - 失败用 sonner toast 或行内错误提示，不静默失败。
4. 上传成功：
   - 创建 WorkspaceDocument，生成 object URL。
   - 插入列表顶部并自动选中。
   - 预览区立即显示图片。
5. 文档项：
   - 缩略图、标题、页数/大小、状态（未解析/解析中/成功/失败）。
   - 选中项有强调边框和浅色背景。
   - 上传文档 hover 显示删除按钮；删除时 revokeObjectURL。
   - 键盘 Enter/Space 可选中。
6. 侧栏可折叠，折叠状态写 localStorage；折叠后保留缩略图和 tooltip。
7. 初始化时读取 ?example=slug；没有则选中第一个示例。
8. 不实现刷新后保留上传文件；在 UI 中明确这是会话内文档列表。

验收：
- 按钮、拖拽、粘贴三种上传方式都可用。
- 非法类型/超限文件有明确错误。
- 上传后列表出现新文档并自动选中，预览显示。
- 切换文档时预览和结果区域跟随切换。
- 删除上传文档后 object URL 被释放，列表和预览同步更新。
- 折叠/展开状态刷新后保留。
- pnpm typecheck 通过。
```

**验收标准**

- [ ] 按钮上传、拖拽上传、粘贴上传都能创建文档。
- [ ] 非图片或超过 4MB 时有明确错误提示。
- [ ] 上传文档出现在列表顶部并自动选中。
- [ ] 示例文档可选择，`?example=slug` 能正确初始化。
- [ ] 文档项显示缩略图、标题、页数/大小和状态。
- [ ] 上传文档可删除，object URL 被释放。
- [ ] 侧栏折叠状态持久化。
- [ ] 切换文档时预览区和结果区同步切换。

---

### Step 3：模型选择与模型参数配置

**目标**

- 顶部提供紧凑模型选择器。
- 新增模型参数抽屉，按模型保存参数。
- 参数变化后，旧结果显示「可能过期」提示，重新解析使用新参数。

**操作**

- 新增 `model-select.tsx`、`model-params-sheet.tsx`。
- 新增 `src/lib/parse/params.ts`，定义 `ParseParams`、默认值、校验、`toParseOptions()`。
- 参数至少包含：
  - `elements`：返回元素坐标。
  - `formulas`：公式转 LaTeX。
  - `tables`：表格结构化。
  - `tableFormat`：`html` / `markdown`。
  - `prompt`：自定义提示词，追加到默认提示词后，限制 2000 字。
  - `temperature`：0–1，默认 0。
  - `maxOutputTokens`：256–8192，默认 4096。
- 参数按模型存 `localStorage`，key 例如 `docxrouter.parse.params.v1`。
- 参数按钮显示「已修改」数量或圆点。
- 提供「恢复默认」和「应用」。
- 模型选择器显示 live/demo 标记、厂商、能力摘要。

**提示词**

```text
实现 /parse 的模型选择与参数配置。

要求：
1. 新增 ModelSelect：
   - 顶部按钮显示当前模型名、厂商、live/demo Badge。
   - 点击打开弹层，列出 MODELS。
   - 支持键盘 ArrowUp/ArrowDown/Enter/Escape。
   - 选中后只切换模型，不自动发起解析。
2. 新增 ModelParamsSheet：
   - 从右侧打开，或窄屏从底部打开。
   - 字段：元素坐标、公式 LaTeX、表格结构化、表格格式、自定义提示词、temperature、maxOutputTokens。
   - 每项有标签、说明和默认值。
   - 恢复默认、应用、取消。
3. 新增 src/lib/parse/params.ts：
   - ParseParams 类型。
   - DEFAULT_PARSE_PARAMS。
   - normalizeParseParams(value): 校验/裁剪，非法值回退默认。
   - toParseOptions(params): 映射为现有 ParseOptions。
   - stable stringify 或 hash 辅助函数，用于快照 key。
4. 参数按模型持久化到 localStorage。
5. 参数修改后：
   - 如果当前文档/模型存在旧快照，展示旧结果并加「参数已修改，结果可能过期」提示。
   - 重新解析必须使用新参数。
6. 不要在 UI 中伪造模型特有参数；首版只展示已能传到上游的通用参数。

验收：
- 三个模型可切换，live/demo 标记正确。
- 参数修改后刷新页面仍保留。
- 参数按钮能看出是否有修改。
- 恢复默认可用。
- 修改参数后旧结果有 stale 提示。
- 重新解析时 Network 请求包含新参数。
- pnpm typecheck 通过。
```

**验收标准**

- [ ] 顶部模型选择器可在 3 个模型间切换。
- [ ] 每个模型显示 live/demo 状态与能力摘要。
- [ ] 参数抽屉可编辑至少 7 个通用参数。
- [ ] 参数按模型持久化，刷新后保留。
- [ ] 参数修改后按钮有提示，旧结果标记为可能过期。
- [ ] 「恢复默认」和「应用」行为正确。
- [ ] 重新解析请求携带最新参数。
- [ ] `pnpm typecheck` 通过。

---

### Step 4：文档预览面板

**目标**

- 中间成为独立预览面板，复用 `DocumentStage`。
- 支持页码、缩放、适配宽度、全屏、元素框显示/隐藏。
- 元素框支持 hover、click、键盘聚焦。

**操作**

- 新增 `document-preview-pane.tsx`。
- 扩展 `DocumentStage`：
  - 增加 `onElementHover`、`onElementActivate` 回调。
  - 元素框增加 `data-block-id`、`data-active`、`aria-label`、`tabIndex`。
  - 支持 `activeId` 与 `hoveredId` 分离。
- 预览工具栏：
  - 页码输入 / 总页数（首版单页时显示 1/1 并禁用翻页）。
  - 缩小 / 百分比 / 放大，范围 30%–300%。
  - 适配宽度按钮。
  - 全屏预览（新标签打开图片或示例页）。
  - 显示/隐藏元素框。
- 空状态：未选择文档时提示「从左侧选择或上传文档」。
- 加载态：解析中在预览上显示轻量浮层，不阻塞滚动。

**提示词**

```text
实现 /parse 的文档预览面板。

要求：
1. 新增 DocumentPreviewPane，复用 src/components/doc/document-stage.tsx。
2. 扩展 DocumentStage：
   - props 增加 activeId、hoveredId、onElementHover、onElementActivate。
   - 元素框增加 data-block-id、data-active、aria-label、tabIndex=0。
   - 支持 Enter/Space 触发 onElementActivate。
   - 保留示例文档 bbox 实测逻辑和 onBoxesChange。
3. 预览工具栏：
   - 页码输入 + 总页数；首版单页显示 1/1，翻页按钮禁用。
   - 缩放 30%–300%，显示百分比，支持按钮和 Ctrl+滚轮。
   - 适配宽度。
   - 全屏/新标签打开。
   - 显示/隐藏元素框。
4. 页面图片或示例文档在滚动容器内居中，长文档在预览面板内部滚动，不产生页面级滚动。
5. 选中元素框时有明确高亮；hover 有次级高亮。
6. 没有 bbox 的结果不显示元素框，并在工具栏显示「该结果无坐标」提示。
7. 未选择文档、加载中、解析失败分别有空状态/加载态/错误态。

验收：
- 上传图片和示例文档都能正确渲染。
- 缩放、适配宽度、元素框开关可用。
- 元素框可点击、可键盘聚焦，active/hover 样式区分明显。
- 预览面板内部滚动，页面不整体滚动。
- pnpm typecheck 通过。
```

**验收标准**

- [ ] 上传图片和示例文档都能预览。
- [ ] 页码显示 1/1，翻页按钮在单页时禁用。
- [ ] 缩放范围 30%–300%，百分比实时显示。
- [ ] 适配宽度与全屏入口可用。
- [ ] 元素框可显示/隐藏。
- [ ] 元素框 hover、click、键盘操作均可用。
- [ ] 预览面板内部滚动，无页面级横向/纵向溢出。
- [ ] `pnpm typecheck` 通过。

---

### Step 5：解析结果面板

**目标**

- 右侧从「多 Tab 聚合结果」改成「逐区块卡片」。
- 每个区块展示类型、页码/区块号、状态和内容。
- 支持 Markdown、表格、公式、图片块、JSON 兜底。

**操作**

- 新增 `parse-result-pane.tsx`、`result-block-card.tsx`、`result-block-content.tsx`。
- 区块来源：
  - 优先使用 `result.elements`，按 `order` 排序。
  - `elements` 为空时，用 `result.markdown` 生成一个兜底区块。
- 卡片头部：
  - 左侧类型：`ELEMENT_LABELS[element.type]` 或原始类型。
  - 右侧：`第 1 页 · 区块 N` + 状态「成功」。
- 内容渲染：
  - 文本/标题/页眉页脚：MarkdownView 或保留换行的文本。
  - 公式/化学式：LatexView + 原始 LaTeX。
  - 表格：复用现有 DataTable。
  - 图片/图表：上传文档用 CSS background 裁切 bbox 预览；示例文档显示类型占位。
  - 其他：文本或 JSON。
- 顶部显示全局状态、耗时、Token、元素数。
- 提供「区块 / Markdown / JSON」视图切换；默认「区块」。
- 卡片支持 hover / click / 键盘聚焦；点击时触发联动。
- 长列表使用 `content-visibility: auto`，不引入虚拟列表依赖。

**提示词**

```text
实现 /parse 的解析结果面板。

要求：
1. 新增 ParseResultPane、ResultBlockCard、ResultBlockContent。
2. 默认按 result.elements 生成区块卡片，按 order 排序。
3. 如果 elements 为空但 markdown 非空，生成一个「全文」兜底区块。
4. 卡片头部：
   - 类型标签：优先 ELEMENT_LABELS，未知类型显示原始 type。
   - 右侧：第 1 页 · 区块 N、状态「成功」。
5. 内容渲染：
   - text/title/header/footer/caption/list：MarkdownView 或保留换行文本。
   - formula/chemical：LatexView + 原始 LaTeX。
   - table：复用现有 DataTable；没有结构化 data 时提示查看全文。
   - figure/chart：上传文档用 CSS background 裁切 bbox；示例文档显示类型占位。
   - 其它：文本或 JSON。
6. 顶部显示状态、耗时、Token、元素数。
7. 提供「区块 / Markdown / JSON」视图切换，默认区块。
8. 卡片 hover/click/键盘聚焦状态要可区分；点击回调由父组件注入。
9. 长列表使用 content-visibility: auto。
10. 不要使用 dangerouslySetInnerHTML 渲染模型返回的 HTML。

验收：
- 成功结果以区块卡片展示，类型、页码/区块号、状态齐全。
- 表格、公式、文本、图片块都有对应渲染。
- 无结果、加载中、失败都有明确状态。
- Markdown/JSON 视图仍可查看。
- pnpm typecheck 通过。
```

**验收标准**

- [ ] 结果以区块卡片展示，而不是只有一个聚合 Markdown。
- [ ] 每张卡片显示类型、`第 1 页 · 区块 N`、状态。
- [ ] 文本、表格、公式、图片块都能正确渲染。
- [ ] `elements` 为空时有全文兜底区块。
- [ ] 加载中、无结果、失败状态明确。
- [ ] 区块 / Markdown / JSON 三种视图可切换。
- [ ] 不使用 `dangerouslySetInnerHTML` 渲染模型 HTML。
- [ ] `pnpm typecheck` 通过。

---

### Step 6：预览与结果双向联动

**目标**

- 点击预览元素框 → 结果卡片滚动并高亮。
- 点击结果卡片 → 预览滚动到对应 bbox 并高亮。
- hover 只高亮，不滚动。
- 滚动监听只更新高亮，不反向滚动。

**操作**

- 新增 `use-workspace-link.ts`。
- 状态：
  - `activeBlockId`：当前联动区块。
  - `hoveredBlockId`：当前 hover 区块。
- 方法：
  - `activateFromPreview(id)`：设置 active，滚动结果卡片到可视区。
  - `activateFromResult(id)`：设置 active，滚动预览 bbox 到可视区。
  - `hoverPreview(id)` / `hoverResult(id)`：只更新 hovered。
  - `handlePreviewScroll()`：找预览容器中心最近的 bbox，更新 active。
  - `handleResultScroll()`：找结果容器顶部/中心最近的卡片，更新 active。
- 防循环：
  - 点击滚动后设置 `suppressUntil = Date.now() + 800`。
  - 滚动监听在 `suppressUntil` 内直接返回。
  - 使用 `requestAnimationFrame` 节流。
  - 滚动只更新 active，不调用另一侧的滚动方法。
- 没有 bbox 时：
  - 结果卡片可点击，但预览不滚动，只显示 toast 或行内提示。

**提示词**

```text
实现文档预览与解析结果的双向联动。

要求：
1. 新增 src/components/parse/workbench/use-workspace-link.ts。
2. 状态：
   - activeBlockId：当前区块。
   - hoveredBlockId：当前 hover。
3. 点击预览元素框：
   - 设置 activeBlockId。
   - 在结果容器中查找 [data-block-id="..."]，scrollIntoView({block:"center", behavior:"smooth"})。
4. 点击结果卡片：
   - 设置 activeBlockId。
   - 在预览容器中查找 [data-block-id="..."] / [data-region-id="..."]。
   - 计算 bbox 在滚动容器中的位置，滚动到居中；不要只调用元素自身的 scrollIntoView。
5. hover：
   - 只更新 hoveredBlockId，不滚动。
   - 预览框和结果卡片都显示 hover 高亮。
6. 滚动监听：
   - 预览滚动：用容器中心点找最近 bbox，更新 active。
   - 结果滚动：用容器顶部/中心找最近卡片，更新 active。
   - 只更新 active，不触发另一侧滚动。
   - 用 requestAnimationFrame 节流。
7. 防循环：
   - 点击触发的滚动设置 suppressUntil（800ms 左右）。
   - suppressUntil 内滚动监听直接返回。
8. 无 bbox 的区块：不滚动预览，显示「该区块没有坐标」提示。
9. 键盘 Enter/Space 与点击行为一致。

验收：
- 点击预览框，结果卡片滚动并高亮。
- 点击结果卡片，预览滚动到对应区域并高亮。
- hover 只高亮，不滚动。
- 两侧滚动时 active 高亮跟随，但不会互相抢滚动。
- 连续快速点击不抖动、不循环。
- pnpm typecheck 通过。
```

**验收标准**

- [ ] 点击预览 bbox，右侧对应卡片滚动到可视区并高亮。
- [ ] 点击结果卡片，左侧预览滚动到对应 bbox 并高亮。
- [ ] hover 预览框/结果卡片只高亮，不滚动。
- [ ] 预览滚动时结果 active 高亮跟随。
- [ ] 结果滚动时预览 active 高亮跟随。
- [ ] 连续快速点击无抖动、无循环滚动。
- [ ] 无 bbox 区块有明确提示。
- [ ] 键盘操作与鼠标一致。

---

### Step 7：API 参数贯通与服务端校验

**目标**

- `/api/parse` 接收新的 `ParseParams`，同时兼容旧 `options`。
- 服务端统一校验、裁剪参数。
- 上游适配器将参数映射到请求体。
- 返回值回显实际使用的参数，便于前端确认。

**操作**

- `src/app/api/parse/route.ts`：
  - multipart 增加 `params` 字段（JSON 字符串）。
  - JSON 请求增加 `params`。
  - 旧 `options` 仍然可用；`params` 优先。
- `src/lib/parse/params.ts`：
  - `normalizeParseParams`。
  - `toParseOptions`。
  - `toUpstreamOptions`。
- `src/lib/parse/router.ts`：
  - `ParseRequest` 增加 `params`。
  - 示例结果和演示结果也回显 `params`。
- `src/lib/parse/upstream.ts`：
  - `buildUserPrompt` 支持追加自定义提示词。
  - `options` / `ocr_options` 增加 `table_format`。
  - 如上游支持，增加 `temperature`、`max_tokens`；不支持时保持默认字段，避免破坏现有上游。
- `UnifiedParseResult` 增加可选 `params: ParseParams`。

**请求示例**

```json
{
  "model": "paddleocr-vl",
  "example": "academic-attention",
  "params": {
    "elements": true,
    "formulas": true,
    "tables": true,
    "tableFormat": "html",
    "prompt": "请优先保持阅读顺序，表格输出 HTML。",
    "temperature": 0,
    "maxOutputTokens": 4096
  }
}
```

**提示词**

```text
把新的 ParseParams 贯通到 /api/parse 和服务端解析链路，同时保持向后兼容。

要求：
1. src/lib/parse/params.ts 提供：
   - ParseParams 类型。
   - DEFAULT_PARSE_PARAMS。
   - normalizeParseParams(value): 对非法值回退默认，temperature 0–1，maxOutputTokens 256–8192，prompt ≤2000 字。
   - toParseOptions(params): 映射 elements/formulas/tables。
   - toUpstreamOptions(params): 生成上游 options/ocr_options。
2. /api/parse：
   - multipart 支持 params 字段（JSON 字符串）。
   - application/json 支持 params。
   - 如果 params 缺失，回退到旧 options。
   - 返回 400 时错误结构保持不变。
3. router.ts：
   - ParseRequest 增加 params。
   - 示例/演示/实时三条路径都回显 params。
4. upstream.ts：
   - buildUserPrompt 支持追加自定义 prompt，不要让自定义 prompt 覆盖默认安全说明。
   - options/ocr_options 使用 params 映射。
   - temperature/max_tokens 仅在提供时发送，避免影响旧上游。
5. UnifiedParseResult 增加可选 params 字段。
6. 旧请求（只有 options）必须继续工作。

验收：
- 旧请求返回结构不破坏。
- 新请求的 params 出现在上游请求体和返回值中。
- 非法参数被裁剪而不是 500。
- pnpm typecheck 通过。
```

**验收标准**

- [ ] 旧 `options` 请求仍可解析。
- [ ] 新 `params` 请求可解析，并在响应中回显。
- [ ] 非法 `temperature`、`maxOutputTokens`、超长 prompt 被安全裁剪。
- [ ] 上游请求体包含 `table_format`、bbox、提示词等映射字段。
- [ ] 示例与演示路径不因新参数报错。
- [ ] `pnpm typecheck` 通过。

---

### Step 8：响应式、可访问性、性能与收尾

**目标**

- 补齐移动端、键盘操作、ARIA、性能细节。
- 更新 README 与页面说明。
- 跑完整验证命令。

**操作**

- 移动端 Tab 切换「文档 / 预览 / 结果」。
- 参数抽屉在窄屏使用底部 Sheet。
- 所有交互元素有 `focus-visible` 样式。
- 元素框/结果卡片有 `aria-label`。
- 状态变化使用 `aria-live="polite"`。
- 长列表 `content-visibility: auto`。
- 检查 object URL 清理、事件监听清理、ResizeObserver 清理。
- 更新 `README.md` 中 `/parse` 描述和 `/api/parse` 参数说明。

**提示词**

```text
完成 /parse 工作台的响应式、可访问性、性能和文档收尾。

要求：
1. 响应式：
   - ≥1280：三栏 + 可拖拽。
   - 1024–1279：侧栏可折叠，预览/结果 50/50。
   - 768–1023：侧栏抽屉，预览/结果 Tab。
   - <768：单栏 Tab「文档 / 预览 / 结果」，参数用底部 Sheet。
2. 可访问性：
   - 所有按钮、元素框、结果卡片可键盘访问。
   - 有可见 focus ring。
   - 元素框 aria-label 包含序号和类型。
   - 状态更新区域 aria-live="polite"。
3. 性能：
   - 结果卡片 content-visibility: auto。
   - 滚动监听 requestAnimationFrame 节流。
   - 清理 object URL、事件监听、ResizeObserver。
4. 检查没有页面级横向滚动，长内容只在面板内滚动。
5. 更新 README：
   - /parse 新布局说明。
   - /api/parse 新 params 字段与向后兼容说明。
6. 运行 pnpm typecheck、pnpm lint、pnpm build，修复由本次改动引入的问题。
7. 不修复与本次改版无关的既有问题。

验收：
- 四个断点布局正常。
- 键盘可完成上传、选择文档、选择模型、改参数、解析、联动。
- 无 object URL 泄漏。
- 三个命令通过。
```

**验收标准**

- [ ] 1440 / 1280 / 1024 / 768 / 375 宽度下布局可用。
- [ ] 键盘可完成核心流程。
- [ ] 元素框和结果卡片有清晰 focus ring。
- [ ] 状态更新有 `aria-live`。
- [ ] 无 object URL/事件监听/ResizeObserver 泄漏。
- [ ] README 已更新。
- [ ] `pnpm typecheck`、`pnpm lint`、`pnpm build` 通过。

---

## 7. 全局验收清单

### 7.1 功能

- [ ] `/parse` 首屏就是工作台，不是营销页。
- [ ] 左侧文档列表同时支持上传文档和示例文档。
- [ ] 上传支持按钮、拖拽、粘贴，校验类型和 4MB 限制。
- [ ] 选中文档后，预览和结果同步切换。
- [ ] 顶部可切换 3 个模型，显示 live/demo。
- [ ] 模型参数可编辑、持久化、恢复默认、标记已修改。
- [ ] 点击「开始解析」使用当前文档 + 当前模型 + 当前参数。
- [ ] 解析中、成功、失败、无结果状态明确。
- [ ] 右侧以区块卡片展示结果，支持文本、表格、公式、图片、JSON。
- [ ] 预览元素框与结果卡片双向联动。
- [ ] 滚动时 active 高亮跟随，但不会互相抢夺滚动。
- [ ] 无 bbox 区块不滚动预览，有提示。
- [ ] 旧 API 请求仍兼容。

### 7.2 视觉

- [ ] 整体信息密度、边框、圆角、字号接近参考页。
- [ ] 没有大面积营销文案和大字号标题占据首屏。
- [ ] 左侧列表、预览工具栏、结果卡片层级清晰。
- [ ] 选中态、hover 态、active 态可区分。
- [ ] 1280/1440 宽度无横向滚动。
- [ ] 移动端单栏 Tab 可用。

### 7.3 技术

- [ ] 未引入新的运行时依赖。
- [ ] 未使用 `dangerouslySetInnerHTML` 渲染模型 HTML。
- [ ] object URL 正确释放。
- [ ] 滚动监听、ResizeObserver、事件监听正确清理。
- [ ] `pnpm typecheck` 通过。
- [ ] `pnpm lint` 通过。
- [ ] `pnpm build` 通过。
- [ ] 已阅读并遵循 Next.js 16 项目内文档。

### 7.4 可访问性

- [ ] 所有交互控件可 Tab 到达。
- [ ] focus ring 可见。
- [ ] 元素框/结果卡片有可理解的 `aria-label`。
- [ ] 状态变化通过 `aria-live` 播报。
- [ ] 颜色对比度满足基本可读性。

---

## 8. 风险与决策

| 风险/决策 | 建议 |
| --- | --- |
| 全屏布局与现有站点 Header/Footer 冲突 | 优先新增 `SiteChrome` 按 pathname 隐藏；不要为此大规模迁移路由目录 |
| 多页 PDF/多图文档 | 首版不实现；`WorkspaceDocument` 预留 `pageCount`，后续扩展 `pages[]` |
| 模型参数上游不支持 | 只暴露能映射到上游的通用参数；UI 文案不要承诺未验证能力 |
| 图片块裁切 | 上传文档用 CSS background + bbox 裁切，避免 canvas 依赖；示例文档显示类型占位 |
| 长结果列表性能 | 使用 `content-visibility: auto` 和滚动节流，不引入虚拟列表库 |
| 联动滚动抖动 | 点击滚动设置短时间锁；滚动监听只更新高亮，不反向滚动 |
| 现有对比模式 | 保留为顶部次级入口或 P2；不要留下不可用的「对比」按钮 |
| 上传文件刷新丢失 | 首版明确「会话内文档」；如需持久化，后续加 IndexedDB |

---

## 9. 推荐执行顺序

1. Step 0：基线确认。
2. Step 1：全屏骨架。
3. Step 2：文档列表与上传。
4. Step 3：模型选择与参数。
5. Step 4：预览面板。
6. Step 5：结果面板。
7. Step 6：双向联动。
8. Step 7：API 参数贯通。
9. Step 8：响应式、可访问性、性能、文档。

每一步完成后先跑 `pnpm typecheck`，Step 6/7 完成后跑 `pnpm lint`，最后统一跑 `pnpm build`。

