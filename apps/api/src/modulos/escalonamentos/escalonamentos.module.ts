import { Module } from '@nestjs/common';
import { EscalonamentosConsulta } from './escalonamentos.consulta.js';
import { EscalonamentosController } from './escalonamentos.controller.js';

@Module({
  controllers: [EscalonamentosController],
  providers: [EscalonamentosConsulta],
})
export class EscalonamentosModule {}
