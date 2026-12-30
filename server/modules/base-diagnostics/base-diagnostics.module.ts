import { Module } from '@nestjs/common';
import { BaseDatabaseManager } from '@lark-apaas/fullstack-nestjs-core';

import { BaseDiagnosticsController } from './base-diagnostics.controller';
import { BaseDiagnosticsService } from './base-diagnostics.service';

@Module({
  controllers: [BaseDiagnosticsController],
  providers: [
    {
      provide: BaseDiagnosticsService,
      inject: [BaseDatabaseManager],
      useFactory: (manager: BaseDatabaseManager) => new BaseDiagnosticsService(manager),
    },
  ],
})
export class BaseDiagnosticsModule {}
