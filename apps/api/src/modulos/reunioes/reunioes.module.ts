import { Module } from '@nestjs/common';
import { ReunioesConsulta } from './reunioes.consulta.js';
import { ReunioesController } from './reunioes.controller.js';
import { ResumoConsulta } from './resumo.consulta.js';

@Module({
  controllers: [ReunioesController],
  providers: [ReunioesConsulta, ResumoConsulta],
})
export class ReunioesModule {}
