# 产物污染排障：类型检查、`dist` 归属与恢复（本地模式）

命中「运行产物被覆盖」判据、或要确认 `dist/` 里到底是什么时读本文件。

## 一、`TS6305` 与 `dist` 归属

根 `tsconfig.json` 只做项目引用（`references` 指向服务端与前端两个工程），自身不定编译目标；`client/` 无自身 `tsconfig.json`，在其中跑的 `tsc` 会向上取到根配置、按「引用项目」模式检查，未构建的引用项目拿不到声明文件，于是报带 `dist/` 路径的 `TS6305`——只说明取错工程，不是要跑项目构建。无对应 script 时的等价入口：`npx tsc --noEmit --project tsconfig.node.json`（服务端）/ `--project tsconfig.app.json`（前端）。

`dist/` 由 `npm run dev:server`（`nest start --watch`，`nest-cli.json` 选 swc builder）转译后写到 `tsconfig.node.json` 的 `outDir`，即 `./dist`。`@shared/*` 与 `@server/*` 是 `paths` 别名，只在构建期由 swc 改写成相对路径，运行期没有别名解析器：两种别名对应两种报错 `Cannot find module '@shared/...'` / `'@server/...'`，底层错误码都是 `MODULE_NOT_FOUND`；`requireStack` 指向 `dist/server/main.js` 说明是加载产物失败，不是源码语句写错。

## 二、`dist/` 被 tsc 覆盖过的特征

用 `ls dist`、`ls dist/server`、`rg "require\('@shared" dist` 逐项核对：

- 与 swc 产物同名同路径出现 tsc 产物（`main.js` 旁多了 `main.d.ts`、`*.js.map`）；
- `dist/**/*.d.ts` 大面积出现（swc builder 只产出 JS）；
- `dist/` 里有 `tsconfig.node.tsbuildinfo`（有人用 `-b` / `--build` / incremental 跑过 tsc）；
- `dist/` 内 JS 残留 `require('@shared/...')`（swc 正常产物里是相对路径）。

`tsconfig*.tsbuildinfo` 只是类型检查缓存，不参与运行期加载，是线索不是删除对象。

## 三、完整恢复步骤

1. 确认判据已在常驻段命中：`logs/server.std.log` / `logs/dev.log` 里有 `Cannot find module` 且 `requireStack` 指向 `dist/server/main.js`，上面特征逐项对上。
2. 本次不涉及环境变量变更，重启范围可以只到 `dev:server`：单独重新启动 `dev:server`，或重启整个 `npm run dev`（终端 Ctrl+C 后重新执行）。本地启动进程没有托管重启，要自己执行；`nest start --watch` 起来后按 swc 全量重编并覆盖 `dist`。
3. 不清空 `dist`、也不手删其中文件：重编会覆盖同名产物；删掉只会让服务端在无产物窗口里继续报错并多一次冷编译，真正的防线是不再用 emit 型构建。
4. 等 `/dev/health` 回 `ready`（`curl -s localhost:$CLIENT_DEV_PORT/dev/health`，不带 `$CLIENT_BASE_PATH`），再打一个 `/api` 复测；仍报同一错误就回日志找根因，重启一次不解决就不再重启。
5. 之后类型检查只走 `npm run type:check*` 或 `--noEmit --project <具体工程>`。

## 四、误判边界

- 判据只用于排除「源码编译错误」这一路径；`logs/server.std.log` 首错指向 `server/`、`shared/`、`client/` 源码时仍按常驻段的排查步骤读日志改代码。
- 只命中一条（如只有日志症状、`dist/` 全是 swc 产物）时不要重启：更可能是源码引用了不存在的模块、大小写不匹配或依赖没装。
- `pending` / `backend_failed` 在产物污染下也会出现，但不改变判据顺序：先看 `dist/` 特征与 `requireStack`，再解释状态。
- 前端 `tsc --project tsconfig.app.json` 的产物不落 `dist/`，前端检查不引发本症状；`dist/` 变化一定来自服务端工程。
