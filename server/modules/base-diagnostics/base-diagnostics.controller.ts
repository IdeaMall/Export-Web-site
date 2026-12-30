import { Controller, Get, Header, NotFoundException, Req } from '@nestjs/common';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';
import type { Request } from 'express';
import type { BaseConnectionStatus } from '@shared/api.interface';

import { BaseDiagnosticsService } from './base-diagnostics.service';

@Controller('api/base-diagnostics')
@NeedLogin()
export class BaseDiagnosticsController {
  constructor(private readonly diagnostics: BaseDiagnosticsService) {}

  @Get('connection')
  @Header('Cache-Control', 'no-store')
  getConnectionStatus(@Req() req: Request): BaseConnectionStatus {
    if (req.userContext.env !== 'preview') {
      throw new NotFoundException();
    }

    return this.diagnostics.getConnectionStatus();
  }
}
