import { Body, Controller, Post, Req } from '@nestjs/common';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { AuthenticatedRequest } from '../auth/auth.types';
import { EmployeeAiChatDto } from './employee-ai.dto';
import { EmployeeAiService } from './employee-ai.service';

@Controller('ai')
export class EmployeeAiController {
  constructor(private readonly service: EmployeeAiService) {}

  @Post('chat')
  @Permissions('ai.chat')
  chat(@Req() req: AuthenticatedRequest, @Body() input: EmployeeAiChatDto) {
    return this.service.chat(req.user!, input);
  }
}
