import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  Req,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.types';
import { EmployeesService } from './employees.service';
import { JwtPayload } from '../auth/crypto';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { QueryEmployeesDto } from './dto/query-employees.dto';
import { Permissions } from '../auth/decorators/permissions.decorator';

@Controller('employees')
export class EmployeesController {
  constructor(private readonly service: EmployeesService) {}

  @Get()
  @Permissions('employees.view')
  findAll(@Req() req: AuthenticatedRequest, @Query() query: QueryEmployeesDto) {
    return this.service.findAll(req.user as JwtPayload, query);
  }

  @Get('stats')
  @Permissions('employees.view')
  getStats(@Req() req: AuthenticatedRequest) {
    return this.service.getStats(req.user as JwtPayload);
  }

  @Get('departments')
  @Permissions('employees.view')
  listDepartments(@Req() req: AuthenticatedRequest) {
    return this.service.listDepartments(req.user as JwtPayload);
  }

  @Get('branches')
  @Permissions('employees.view')
  listBranches(@Req() req: AuthenticatedRequest) {
    return this.service.listBranches(req.user as JwtPayload);
  }

  @Get('designations')
  @Permissions('employees.view')
  listDesignations(@Req() req: AuthenticatedRequest) {
    return this.service.listDesignations(req.user as JwtPayload);
  }

  @Get(':id')
  @Permissions('employees.view')
  findOne(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(req.user as JwtPayload, id);
  }

  @Post()
  @Permissions('employees.create')
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateEmployeeDto) {
    return this.service.create(req.user as JwtPayload, dto);
  }

  @Patch(':id')
  @Permissions('employees.update')
  update(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEmployeeDto) {
    return this.service.update(req.user as JwtPayload, id, dto);
  }

  @Patch(':id/status')
  @Permissions('employees.deactivate')
  updateStatus(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateStatusDto) {
    return this.service.updateStatus(req.user as JwtPayload, id, dto);
  }
}

