# Schema 规则

生成 paramsSchema 和 formValue 前必读。

生成 paramsSchema 和 formValue 前必读本章节。

### 变量三层映射

```
调用方传值              paramsSchema 定义变量       formValue 消费变量                         Plugin form.schema 接收
(resume_text="...")  →  (定义: resume_text)     →  ("prompt": "...{{input.resume_text}}...")  →  (prompt 字段)
(article="...")      →  (定义: article)         →  ("content": "{{input.article}}")           →  (content 字段)
```

**关键区分**：

- formValue 的 **key** = Plugin form.schema 的字段名（如 `prompt`、`content`、`fileUrl`）
- formValue 的 **value** 中通过 `{{input.xxx}}` 引用 paramsSchema 定义的变量
- 变量名（paramsSchema）与 form 字段名（form.schema）分属不同层，通常名称不同

### paramsSchema 生成规则

#### 支持的参数类型（仅 4 种）

**文本**：

```json
{ "type": "string", "description": "文本参数描述" }
```

**数组**：

```json
{ "type": "array", "description": "描述", "items": { "type": "string", "description": "元素描述" } }
```

**图片**：

```json
{ "type": "array", "format": "plugin-image-url", "description": "描述", "items": { "type": "string" } }
```

**文件**：

```json
{ "type": "array", "format": "plugin-file-url", "description": "描述", "items": { "type": "string" } }
```

#### 约束

- 只允许 string 和 array 两种 type
- 每个参数**必须**有 type 和 description
- array 类型**必须**有 items 字段
- format 只允许 `plugin-image-url` 或 `plugin-file-url`
- 若 form.schema 字段描述写"不允许使用参数"，则不生成对应 paramsSchema

### formValue 生成规则

- **key 必须**对应 form.schema 中定义的字段
- **value** 可以是常量，或 `{{input.xxx}}` 引用 paramsSchema 参数
- **类型一致性**：
  - form.schema type=string → `"字段名": "{{input.param}}"` 或常量字符串
  - form.schema type=array + paramsSchema type=array → **透传**：`"字段名": "{{input.param}}"`（禁止再包数组）
  - form.schema type=array + paramsSchema type=string → **包装**：`"字段名": ["{{input.param}}"]`
- **禁止双层包装**：paramsSchema 已经是 array 时，`["{{input.param}}"]` 会导致 `[url]` → `[[url]]`
- 无法明确赋值的字段留空字符串 `""`
- **业务枚举参数**：用户指定单一固定值 → 常量；用户列举多个值 → 生成 paramsSchema 参数
- 若 form.schema 字段描述写"固定填默认值 xxx" → 直接填固定值

### 插件字段映射表

#### 文本类

| 插件 | 内容入口字段 | 映射方式 | 其他常用字段 |
|------|------------|---------|------------|
| ai-text-generate | `prompt` | 用户输入嵌入 prompt 字符串 | `modelID`、`modelParams`（固定值） |
| ai-text-summary | `content` | 直接赋值 | `requirement`（摘要要求） |
| ai-translate | `content` | 直接赋值 | `targetLanguage`（单一语言写常量，多语言生成参数） |
| ai-categorization | `textToBeCategorized` | 直接赋值 | `categories`（分类列表，array 类型） |
| ai-text-to-json | `prompt` | 文本嵌入 prompt | `jsonStructure`（固定结构定义）、`modelID`、`modelParams` |
| ai-search-summary | `prompt` | 用户查询嵌入 prompt | `modelID`、`modelParams`（固定值） |

#### 图片类

| 插件 | 内容入口字段 | 映射方式 | 其他常用字段 |
|------|------------|---------|------------|
| ai-text-to-image | `prompt` | 图片描述嵌入 prompt | `ratio`（宽高比）、`style`（风格） |
| ai-image-to-image | `prompt` + `images` | 指令嵌入 prompt，图片传 images（透传） | `strength`（编辑强度） |
| ai-image-understanding | `prompt` + `images` | 指令嵌入 prompt，图片传 images（透传） | `modelID`、`modelParams` |
| ai-image-to-json | `prompt` + `images` | 文本嵌入 prompt，图片传 images | `jsonStructure`、`modelID`、`modelParams` |
| ai-image-compare | `prompt` + `images` | 对比指令嵌入 prompt，两张图片传 images | — |
| ai-image-matting | `images` | 图片直接传入（透传） | — |
| ai-background-replace | `images` + `prompt` | 原图传 images，新背景描述嵌入 prompt | — |

#### 文档/语音/其他

| 插件 | 内容入口字段 | 映射方式 | 其他常用字段 |
|------|------------|---------|------------|
| ai-doc-parser | `fileUrl` | file 类型：array → 透传，string → 包装 `["{{input.xxx}}"]` | — |
| ai-speech-to-text | `fileUrl` | 同 ai-doc-parser | — |
| ai-speech-synthesis | `text` | 直接赋值 | `voice`（语音角色，通常常量） |
| web-crawler | `url` | 直接赋值 | — |

### AI Prompt 编写规则

当插件涉及 AI 能力时，formValue 的 prompt 字段**应包含完整的高质量提示词**，而非简单透传。

#### 禁止的做法

```json
// ❌ 直接透传
"prompt": "{{input.prompt}}"
// ❌ 过于简单
"prompt": "根据关键词生成文案：{{input.keywords}}"
```

#### Prompt 编写要素

1. **角色设定**：明确 AI 扮演的角色
2. **任务描述**：清晰说明要完成的具体任务
3. **输入说明**：标明用户输入将被插入的位置
4. **输出要求**：明确格式、结构、长度等
5. **风格约束**：指定语气、风格、受众

#### 各场景 Prompt 模板

**文本生成类**：

```json
"prompt": "你是一位资深的[平台名]内容创作专家。\n\n请根据以下关键词生成一篇文案：\n关键词：{{input.keywords}}\n\n内容要求：\n1. 标题（15-25字）\n2. 正文（300-500字）\n3. 结尾设置互动问题"
```

**图片理解类**：

```json
"prompt": "你是一位专业的图像分析专家。\n\n请对提供的图片进行深度分析：\n1. 基础信息：图片类型、主体内容\n2. 细节描述：颜色、构图、关键元素\n3. 语义理解：含义、情感、用途\n\n{{input.additional_requirements}}"
```

**文生图类**：

```json
"prompt": "请生成一张高质量图片：\n\n主题内容：{{input.subject}}\n\n画面要求：风格、构图、光线、色调\n质量要求：画面清晰、主体突出"
```

### 模板语法限制

- **仅允许** `{{input.参数名}}` 一种语法
- **严禁** `{{#if}}`、`{{#each}}`、`{{#unless}}`、`{{/if}}`、`{{/each}}`、`{{else}}`

### 一致性铁律

1. **定义的变量必须被引用** — paramsSchema 中定义了 `xxx`，formValue 中至少有一处 `{{input.xxx}}`
2. **引用的变量必须被定义** — formValue 中出现 `{{input.xxx}}`，paramsSchema.properties 中必须有 `xxx`
3. **paramsSchema 允许为空** — 当 formValue 所有字段都是常量时可以是 `{}`
4. **不一致 → 后端 actions 为空 → 插件无法调用** — 常见致命错误

### ID 生成规则

1. 基于插件实例的名称和描述，设计有业务语义的 ID
2. 格式：小写字母 + 数字 + 短横线（如 `task-text-summary`）
3. 长度不超过 128 字符
4. 必须在当前项目内唯一

---
