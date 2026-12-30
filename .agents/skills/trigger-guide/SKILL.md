---
name: trigger-guide
description: "Use when 创建、配置或开发当前妙搭（Miaoda）应用自动化任务：cron/Crontab 表达式、执行身份限制（无登录用户）、启停与发布态、record_change/webhook/feishu_approval 触发器、@Automation/@BindTrigger 处理器；定时通知订阅。触发词：自动化、定时任务、cron、Crontab 表达式、触发器、任务启停、执行身份、订阅通知、automation_trigger_manager、@Automation、@BindTrigger、record_change、webhook、feishu_approval。"
steering: true
steering-topic: trigger_guide
match-template-name: nestjs-react-fullstack
gate-tools:
  - tool: automation_trigger_manager
---

## 自动化任务配置与代码编写指引

### 自动化任务配置

1. `CREATE` 创建的触发器默认是 `inactive`，创建成功不代表任务已经运行。
2. 用户明确要求任务运行，且代码、发布、权限与接收端均已就绪时，必须对同一个触发器执行 `ENABLE`，随后执行 `GET` 并确认 `Active=true`；未读回成功不得宣告任务已运行或交付完成。
3. 自动化任务只会调用应用的已发布版本，开发预览不会接收自动触发；新增或修改 `@BindTrigger` 处理器后必须发布才会生效。尚未发布时，明确告诉用户“代码已提交，发布后生效”，不要说任务已在运行。
4. 用户只要求准备任务或运行意图不明确时，保持 `inactive`，并明确告知用户任务尚未运行。

### 开发态不会触发 cron / record_change

`cron` 和 `record_change` 的真实触发只投递到线上已发布版本（未发布则执行失败），开发态 dev server 收不到，与 `Active`、cron 时间、数据是否变更都无关。因此在开发态：

- 不要通过改数据、把 cron 改到最近时间再 `sleep` 来等触发，也不要因为“没触发”去改处理器或换方案。普通模式应用的开发态与线上共用数据库，改数据还可能真的触发一次线上任务。
- 只验证业务逻辑：逻辑放在 service 方法中，通过已有接口或临时调试入口直接调用，验证后删除临时入口；需要按触发器完整跑一次时，请用户在自动化面板点击“测试”。
- 真实触发须发布后验证：发布 → `ENABLE` → `GET` 确认 `Active=true` → 查看线上日志。未发布时直接告诉用户“发布后生效”。

### 目录结构

```text
server
└── modules
    └── xxx
        ├── xxx.automation.ts
        ├── xxx.module.ts // 必须在 module 中注册自动化任务类，并且在 app.module.ts 中引用并注册该 module，否则代码将不会生效。
        └── 其他文件（如有的话）
```

文件命名规则：{模块名}.automation.ts

注意：

1. 每个模块只应该有一个存放自动化任务逻辑的文件，业务逻辑需要聚合到该文件中。
2. 如果该模块只有对应的自动化任务，无需编写 Controller

### 触发器类型与入参

触发器类型（`triggerType`）有四种：

- `record_change`：记录变更触发器，**有入参**
- `cron`：定时触发器，**无入参**
- `webhook`：Webhook 触发器，**有入参**
- `feishu_approval`：飞书审批触发器，**有入参**

```typescript
// 有入参触发器的入参类型
interface TaskHandlerArgs {
  attributes: {
    trigger: string;
    triggerID?: string;
    triggerType: 'record_change' | 'cron' | 'webhook' | 'feishu_approval';
    instanceID: string;
    startAt?: number;
  };
  content: {
    input: string;  // JSON 字符串，根据 triggerType 解析为对应类型
  };
}

// record_change：input 解析后的数据结构
interface DataChangeEventInput {
  id: string;
  tenant_id: number;
  workspace: string;
  branch: string;
  app: string;
  table: string;
  type: 'INSERT' | 'UPDATE' | 'DELETE';
  timestamp: number;
  before?: Record<string, unknown>;  // DELETE 时有值，其他情况可能为空
  after?: Record<string, unknown>;   // INSERT/UPDATE 时有值，其他情况可能为空
  msg_id: string;
}

// feishu_approval：content.input 解析后的审批实例事件
type FeishuApprovalInstanceEventInput = {
  uuid: string; event_type: string; app_id: string; approval_code: string;
  instance_code: string; status: string; event_time: string;
};

// webhook：input 解析后的数据结构
interface WebhookEvent {
  method: 'GET' | 'POST';
  url: string;                          // 完整 URL（含查询参数）
  host: string;                         // 不含查询参数的 URL
  path: string;                         // 路径部分
  query: Record<string, string[]>;      // URL 查询参数，值为字符串数组
  headers: Record<string, string[]>;    // 请求头，值为字符串数组
  body: unknown;                        // 已解析的 JSON 根值：object/array/string/number/boolean/null
  meta: {
    timestamp: number;                  // 请求时间戳（秒）
    traceID: string;                    // 追踪 ID
    env: 'development' | 'online';      // 环境：开发/线上
  };
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
```

### 飞书审批实例事件

`feishu_approval` 的 `content.input` 是 JSON 字符串；解析后是上面的扁平审批实例事件，不是飞书原始 Webhook 外层，也不是实例详情响应。

- 审批未完成时由发起人撤回，审批实例事件状态为 `CANCELED`；`REVERTED` 用于撤销已通过的审批实例，不能外推到所有已结束状态。
- 获取单个审批实例详情时，详情 `status` 不返回 `REVERTED`，而以 `reverted`、`reverted_instance_code` 表达相关撤销信息；不得仅凭详情 `status` 排除事件状态。
- `approvalInstanceFilter.status` 是精确包含匹配的数组：事件状态命中任一元素即触发（OR），未列出的状态不触发。只有业务需要覆盖审批完成前取消和已通过后撤销两个阶段时才同时配置 `CANCELED`、`REVERTED`；只监听一个阶段时，单状态数组仍合法。

需要同时处理批准、拒绝和两个撤销阶段时，`triggerCondition` 可配置为：

```json
{"approvalCode":"<审批定义唯一标识>","eventType":"approval_instance","approvalInstanceFilter":{"status":["APPROVED","REJECTED","CANCELED","REVERTED"]}}
```

若项目代码、现有 filter 与外部说明冲突，先核验权威的 `approval_instance` 生命周期和事件合同：业务确需覆盖两个撤销阶段时补齐两个状态及对应处理逻辑；只针对一个阶段时保留合同对应的单状态监听，不要断言一个状态覆盖所有撤销场景。

### 指定值限制
1. Webhook 触发器不可以设置指定值，并且告知用户。

### Webhook 调试与运行验收

Preview 与 runtime 是两条独立路径，`CREATE` 返回 URL 不代表任一路径已就绪，`ENABLE` 也不会创建 preview listener。

- **Preview**：先在自动化面板点击“开始测试”，或使用环境提供的等价 `StartDebugListen` 能力建立短期 listener，再向 preview URL 发送请求。随后用 `GetDebugListenStatus` 确认捕获到同一 payload；这只证明请求已捕获，不代表 action 已执行。还需在面板点击“测试”或使用 `DebugTrigger` 执行捕获的数据，并确认 action 成功及业务状态/数据库符合预期。错误码 `400002749` 表示当时没有 listener，不代表 preview 永久不可用。
- `automation_trigger_manager` 当前不提供 `StartDebugListen`。没有其它等价能力时，明确告知用户需要先在自动化面板开始测试，不得声称已通过该工具启动监听。
- **Runtime**：先确认应用发布成功，再对要验证的精确触发器执行 `ENABLE`，以 `GET` 回读 `Active=true` 后请求 runtime URL。
- **验收**：HTTP 成功只证明请求被接收/分发；preview 和 runtime 均须分别核对 HTTP 结果、action 执行成功、业务状态/数据库结果，三层证据齐全后才能宣告业务成功。

### 代码示例

你需要根据 `automation_trigger_manager` 工具返回的自动化任务名字，编写并绑定到对应的方法上。具体代码示例如下：

```typescript
// 文件名：demo.automation.ts
import { Logger } from '@nestjs/common';
// 必须导入
import { Automation, BindTrigger } from '@lark-apaas/fullstack-nestjs-core';

/**
 * 示例自动化任务服务
 * 使用 @Automation 装饰器标记 class，@BindTrigger 绑定具体 function
 */
@Automation()
export class DemoAutomationTasksService {
  // 务必使用 logger 打印日志
  private readonly logger = new Logger(DemoAutomationTasksService.name);

  @BindTrigger('triggerName1')
  // 任务对应具体的实现
  async helloWorld() {
    this.logger.log('执行 Hello World 任务');
    // do logic
    // return logic result or throw Error
  }

  @BindTrigger('triggerName2')
  // 任务对应具体的实现
  async sendNotification() {
    this.logger.log('开始发送通知');
    // do logic
    this.logger.log('通知发送完成');
    // return logic result or throw Error
  }

  @BindTrigger('recordChangeTrigger')
  // 记录变更任务（triggerType = 'record_change'）
  async handleDataChange(event: TaskHandlerArgs) {
    // 1. 校验并解析 input
    const input = event.content.input;
    if (typeof input !== 'string') {
      this.logger.error('input 类型错误');
      return;
    }

    let eventData: DataChangeEventInput;
    try {
      eventData = JSON.parse(input);
    } catch (error) {
      this.logger.error('JSON 解析失败', error);
      return;
    }

    // 2. 根据操作类型获取数据：INSERT/UPDATE 用 after，DELETE 用 before
    const record = eventData.after || eventData.before;
    if (!record) {
      this.logger.error('记录数据为空');
      return;
    }
    this.logger.log(`处理 ${eventData.type} 事件，记录ID: ${record.id}`);
    // do logic
    // return logic result or throw Error
  }

  @BindTrigger('webhookTrigger')
  // Webhook 任务（triggerType = 'webhook'）
  async handleWebhook(event: TaskHandlerArgs) {
    // 1. 校验并解析 input
    const input = event.content.input;
    if (typeof input !== 'string') {
      this.logger.error('input 类型错误');
      return;
    }

    let webhookEvent: WebhookEvent;
    try {
      // content.input 只解析一次，得到包含动态 body 的完整事件
      webhookEvent = JSON.parse(input);
    } catch (error) {
      this.logger.error('JSON 解析失败', error);
      return;
    }

    // 2. 获取请求信息
    const { method, path, query, headers, body } = webhookEvent;
    this.logger.log(`处理 Webhook 请求：${method} ${path}`);

    // 3. 按业务 schema 缩窄 body。此示例只接受 object；其它 JSON 根值明确拒绝
    const bodyType = body === null ? 'null' : Array.isArray(body) ? 'array' : typeof body;
    if (!isJsonObject(body)) {
      this.logger.error(`Webhook body 不符合业务 schema：收到 ${bodyType}`);
      return;
    }

    const bodyData = body;
    // 访问 bodyData 字段前，继续按业务 schema 校验字段类型
    // do logic
    // return logic result or throw Error
  }
}
```

### 任务代码实现约束

1. 执行自动化任务时无法获取用户信息。依赖用户信息的场景，实现路径如下：
   - 需要查询数据库中的特定数据，给用户发消息：数据库中需要存储用户 id，使用从数据库中查询到的用户 id 进行后续操作
   - cron / record_change 访问应用 PG 时使用 `service_role_<workspace>`，授权与验证见 `lark-apps-db` 的「自动化会话的 RLS 角色覆盖与按真实角色验证」。
   - 需要调用飞书能力给用户发消息：飞书能力不应该接受用户信息作为参数，而是应该在飞书能力配置里要求用户自己预先指定

2. 入参解析规范（仅 record_change、webhook 和 feishu_approval 触发器）：
   - 有入参的触发器方法签名为 `async methodName(event: TaskHandlerArgs)`，`cron` 触发器无入参
   - `content.input` 是 JSON 字符串，先用 `typeof input === 'string'` 检查类型，再用 `JSON.parse()` 解析，需添加 try-catch 错误处理
   - `record_change`：根据操作类型获取数据：INSERT/UPDATE 使用 `after` 字段，DELETE 使用 `before` 字段
   - `webhook`：外层 `content.input` 只 `JSON.parse()` 一次；得到的 `body` 是 `unknown`，实际 JSON 根值可能是 object、array、string、number、boolean 或 null。访问字段前必须确认非 null object 且不是数组；数组和各类标量须先按业务 schema 区分并安全处理或拒绝。仅当业务明确接受“字符串中编码 JSON”且已确认 `typeof body === 'string'` 时，才可在 try-catch 中解析内层 JSON；不得直接对 `unknown` 调用 `trim`、`JSON.parse` 或访问字段。`query` 和 `headers` 的值均为 `string[]`

### 技术实现路径参考

平台不支持通过 API 动态启停触发器，也不能在创建后修改 cron 表达式。管理页控制定时任务启停、定时结果通知指定用户、记录变更防抖去重、用户自定义触发时间这四种常见需求的推荐方案，见[触发器实现方案](references/trigger-patterns.md)。


## Crontab 表达式规范

- 5 个字段：`<minute> <hour> <day> <month> <week>`；`day` 可用大写 `L` 表示每月最后一天；`week` 取 0–6，0 表示星期天（7 也可以，本规范统一用 0）；时间用 24 小时制
- 最小间隔 30 分钟；用户要求更短的间隔时直接拒绝并说明原因
- 用户描述不清晰时先问清具体时间

## 输出要求

必须以 JSON 格式输出，包含两个字段：`expression`（Crontab 表达式字符串）和 `explanation`（中文说明，简要描述执行时间）。

## 示例

用户输入「每天早上 8 点执行」：

```json
{
  "expression": "0 8 * * *",
  "explanation": "每天早上 8:00 执行"
}
```

用户输入「每周一到周五的上午 9 点和下午 6 点执行」：

```json
{
  "expression": "0 9,18 * * 1-5",
  "explanation": "每周一至周五的 9:00 和 18:00 执行"
}
```
