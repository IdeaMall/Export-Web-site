# 自定义飞书 ID 转换接口

当内置接口不满足需求（如需要批量转换），可注入 `AuthNPaasService` 编写自定义 Controller：

```typescript
import { Controller, Get, Post, Body, HttpCode } from '@nestjs/common';
import { AuthNPaasService } from '@lark-apaas/fullstack-nestjs-core';

// 生产环境建议加 class-validator 装饰器（如 @IsArray() @IsString({ each: true })
// @ArrayMaxSize(100)）并启用全局 ValidationPipe；本示例聚焦 AuthNPaas 用法，省略校验
class BatchConvertDto {
  userIds!: string[];
}

@Controller('api/feishu-id')
export class FeishuIdController {
  constructor(private readonly authnService: AuthNPaasService) {}

  @Get('current')
  async getCurrent() {
    const larkUserId = await this.authnService.getCurrentUserLarkUserId();
    return { larkUserId };
  }

  @Post('batch')
  @HttpCode(200)
  async batchConvert(@Body() dto: BatchConvertDto) {
    const larkUserIds = await this.authnService.getBatchLarkUserIds(dto.userIds);
    return { larkUserIds };
  }
}
```

> 其他方向同理，把 `getBatchLarkUserIds` 换成对应方法即可：employee_id → 妙搭 userId 用 `getBatchMiaodaUserIds`，LarkID → 妙搭 userId 用 `getBatchMiaodaUserIdsByLarkIds`，妙搭 userId → LarkID 用 `getBatchLarkIds`。

前端调用示例：

```typescript
// 获取当前用户飞书 ID
const { larkUserId } = await request<{ larkUserId: string | null }>({
  url: '/api/feishu-id/current',
  method: 'GET',
});

// 批量转换
const { larkUserIds } = await request<{ larkUserIds: (string | null)[] }>({
  url: '/api/feishu-id/batch',
  method: 'POST',
  data: { userIds: ['uid1', 'uid2', 'uid3'] },
});
```

---
