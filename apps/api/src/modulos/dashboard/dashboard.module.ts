import { Module } from '@nestjs/common';
import { DashboardConsulta } from './dashboard.consulta.js';
import { DashboardController } from './dashboard.controller.js';

@Module({
  controllers: [DashboardController],
  providers: [DashboardConsulta],
})
export class DashboardModule {}
