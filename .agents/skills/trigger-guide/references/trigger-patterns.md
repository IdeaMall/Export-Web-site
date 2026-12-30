# 触发器实现方案

平台能力限制下几种常见需求的推荐实现方式。需要时再读。

以下是一些常见需求的推荐实现路径，帮助你在平台能力限制下找到合理的技术方案。

#### 场景一：用户需要管理页面控制定时任务的启停

平台侧不支持通过 API 动态启停触发器。推荐方案：**平台定时触发器始终保持开启，在任务执行时查询数据库中的开关状态，决定是否真正执行业务逻辑。**

实现步骤：

1. 在数据库中建一张配置表（或复用已有配置表），存储任务开关状态
2. 前端管理页面提供开关操作，修改数据库中的状态
3. 定时任务触发时，先查询开关状态，关闭则直接跳过

```typescript
@Automation()
export class ReportAutomationService {
  private readonly logger = new Logger(ReportAutomationService.name);

  constructor(private readonly configService: ConfigService) {}

  @BindTrigger('dailyReportTrigger')
  async generateDailyReport() {
    // 1. 先查询任务开关状态
    const config = await this.configService.getTaskConfig('dailyReport');
    if (!config?.enabled) {
      this.logger.log('每日报告任务已被管理员关闭，跳过执行');
      return;
    }

    // 2. 开关开启，执行实际业务逻辑
    this.logger.log('开始生成每日报告');
    // do logic
  }
}
```

#### 场景二：定时任务需要将结果通知给特定用户

自动化任务执行时无法获取当前用户上下文。推荐方案：**在数据库中预存需要通知的用户 ID，任务执行时从数据库查询目标用户，再调用飞书插件发送通知。**

```typescript
@Automation()
export class NotifyAutomationService {
  private readonly logger = new Logger(NotifyAutomationService.name);

  constructor(
    private readonly userConfigService: UserConfigService,
  ) {}

  @BindTrigger('weeklyDigestTrigger')
  async sendWeeklyDigest() {
    // 1. 从数据库查询订阅了周报的用户列表
    const subscribers = await this.userConfigService.getSubscribers('weeklyDigest');
    if (!subscribers.length) {
      this.logger.log('无订阅用户，跳过发送');
      return;
    }

    // 2. 生成周报内容
    const reportContent = await this.buildWeeklyReport();

    // 3. 逐个发送通知
    for (const user of subscribers) {
      // 调用插件发送飞书消息
      this.logger.log(`已发送周报给用户: ${user.userId}`);
    }
  }
}
```

#### 场景三：记录变更触发器需要做防抖/去重

高频数据变更场景下，同一条记录可能短时间内触发多次。推荐方案：**利用数据库记录最近一次处理时间戳，对比 event 时间戳进行去重。**

```typescript
@BindTrigger('orderStatusChange')
async handleOrderChange(event: TaskHandlerArgs) {
  const eventData: DataChangeEventInput = JSON.parse(event.content.input);
  const record = eventData.after;
  if (!record) return;

  const orderId = record.id as string;

  // 查询上次处理时间，跳过短时间内的重复事件
  const lastProcessed = await this.orderService.getLastProcessedTime(orderId);
  if (lastProcessed && eventData.timestamp - lastProcessed < 5000) {
    this.logger.log(`订单 ${orderId} 短时间内重复触发，跳过`);
    return;
  }

  // 记录本次处理时间并执行业务逻辑
  await this.orderService.updateLastProcessedTime(orderId, eventData.timestamp);
  this.logger.log(`处理订单状态变更: ${orderId}`);
  // do logic
}
```

#### 场景四：用户需要自定义定时任务的触发时间

平台侧的 cron 表达式在触发器创建后无法由用户动态修改。推荐方案：**平台设置一个固定的高频定时器（如每 30 分钟执行一次），在任务执行时从数据库读取用户配置的触发时间，判断当前是否命中再决定是否执行。**

实现步骤：

1. 平台侧创建一个每 30 分钟执行的 cron 触发器（最小粒度）
2. 数据库中存储用户配置的期望执行时间（如 `"09:00"`、`"每周一 14:00"` 等）
3. 前端管理页面提供时间配置界面，用户可随时修改
4. 每次触发时，读取配置并判断当前时间是否匹配，不匹配则跳过

```typescript
@Automation()
export class ScheduleAutomationService {
  private readonly logger = new Logger(ScheduleAutomationService.name);

  constructor(private readonly scheduleConfigService: ScheduleConfigService) {}

  @BindTrigger('fixedIntervalTrigger') // 平台侧固定每 30 分钟触发
  async checkAndExecuteTasks() {
    // 1. 查询所有用户配置的定时任务
    const tasks = await this.scheduleConfigService.getAllActiveTasks();

    const now = new Date();
    for (const task of tasks) {
      // 2. 判断当前时间是否命中用户配置的执行时间
      if (!this.isTimeMatched(now, task.scheduledTime)) {
        continue;
      }

      // 3. 命中则执行对应业务逻辑
      this.logger.log(`执行任务: ${task.name}, 配置时间: ${task.scheduledTime}`);
      await this.executeTask(task);
    }
  }

  private isTimeMatched(now: Date, scheduledTime: string): boolean {
    // 将当前时间取到半小时精度，与用户配置的时间比较
    // 例如 scheduledTime = "09:00"，当前 08:46~09:15 之间的某次触发即命中
    const [hour, minute] = scheduledTime.split(':').map(Number);
    return now.getHours() === hour && now.getMinutes() === minute;
  }
}
```

> 注意：由于平台最小调度间隔为 30 分钟，用户可配置的时间精度也应限制为 30 分钟的整数倍（如 `09:00`、`09:30`），前端做好校验提示。
