import type { BaseDatabaseManager } from '@lark-apaas/fullstack-nestjs-core';
import type { BaseConnectionStatus } from '@shared/api.interface';

export class BaseDiagnosticsService {
  private readonly manager: Pick<BaseDatabaseManager, 'isUnbound' | 'isDatabaseConnected'>;

  constructor(manager: Pick<BaseDatabaseManager, 'isUnbound' | 'isDatabaseConnected'>) {
    this.manager = manager;
  }

  getConnectionStatus(): BaseConnectionStatus {
    if (this.manager.isUnbound()) {
      return { bound: false, connected: false };
    }

    return { bound: true, connected: this.manager.isDatabaseConnected() };
  }
}
