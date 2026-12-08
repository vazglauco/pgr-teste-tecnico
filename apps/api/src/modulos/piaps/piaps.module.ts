import { Module } from '@nestjs/common';
import { PiapsConsulta } from './piaps.consulta.js';
import { PiapsController } from './piaps.controller.js';

@Module({
  controllers: [PiapsController],
  providers: [PiapsConsulta],
})
export class PiapsModule {}
