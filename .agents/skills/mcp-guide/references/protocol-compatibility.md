# MCP 协议版本与兼容性

## 妙搭应用 MCP 支持哪个版本？

版本取决于该环境运行的应用。旧服务通过 `initialize` 握手，最高支持 `2025-11-25`。双协议服务保留原地址和旧握手，同时支持 `2026-07-28`。客户端自动协商时，先用 `server/discover` 探测。仅在确认对端不支持新版时回退旧握手。遇到鉴权失败、超时或服务故障，先排查对应原因。不要自动重试结果未知的写操作。 [官方版本兼容规则](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)

## 这个应用实际用哪个版本？

从所问环境已有授权的客户端读取记录。旧协议看 `initialize.result.protocolVersion`。新版用 `server/discover.result.supportedVersions` 确认服务能力，再核对业务请求的 `MCP-Protocol-Version` 头与 `params._meta["io.modelcontextprotocol/protocolVersion"]`。两者应一致。发现结果只说明服务端支持哪些版本。`serverInfo.version` 表示服务实现版本。缺少实际请求或握手记录时，说明协议版本尚未核实。 [握手字段](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)

应用更新后可继续使用当前页面。旧卡片提示失效时，重新获取工具和界面后再确认操作，保留修订校验。

用户要排查发布态连接失败时，按[接入指引](client-onboarding.md)核对应用的连接地址。

## 升级 MCP 是否需要重写 Schema？

保留应用原有的 Zod 导入、装饰器、校验、返回值和 UI。使用包含双版本适配的 SDK 时，Node.js 20 或 22 上已验证 Zod 3.25.76 和 4.5.4。不要为接入 MCP 强制迁移应用的 Zod，也不要把协议 SDK 内部的 Zod 4 覆盖成 3。不要在同一组 Schema 字段中混用两代 Zod。

排查时核对应用实际加载的包和锁文件。旧缓存、全局强制覆盖或其他版本需要先在独立副本验证。确认工具列表、调用和 UI 均正常后再升级。Zod 3 清单使用 draft-07，发现时不执行默认值函数。调用时原有默认值仍然生效。Zod 4 清单使用 2020-12。

## 跟标准有什么区别？

- 工具的发现、调用和结构化结果走标准 MCP。传输选用规范允许的 Streamable HTTP JSON 模式。客户端收到一次性 JSON 响应，服务不提供 SSE 进度或列表变更推送。 [传输规范](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)
- 渲染工具的交互界面需要客户端支持 MCP Apps 扩展。 [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview)
- 妙搭通过 MCP Prompt 提供应用 Skill，客户端用 `prompts/list` 和 `prompts/get` 发现和读取。官方 Skills over MCP 扩展使用独立的 `skills/list` 和 `skills/get` 方法。 [MCP Prompts](https://modelcontextprotocol.io/specification/2025-11-25/server/prompts) · [Skills over MCP](https://modelcontextprotocol.io/extensions/skills/overview)
