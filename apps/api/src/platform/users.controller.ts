import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  Query,
  } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
  import { ParseUUIDPipe } from '@nestjs/common';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(RolesGuard)
@Roles('platform_admin')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async list(@Query() params: { page?: number; limit?: number }) {
    return this.usersService.findAll(params);
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  async create(@Body() body: {
    email: string;
    firstName: string;
    lastName: string;
    roleKey: string;
    organizationId?: string;
  }) {
    return this.usersService.create(body);
  }

  @Post(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { isActive?: boolean; roleKey?: string },
  ) {
    return this.usersService.update(id, body);
  }
}