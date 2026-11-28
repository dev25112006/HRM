import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { AuthenticatedRequest } from '../auth/auth.types';
import { UploadedFile as UploadedBinaryFile } from '../common/uploaded-file';
import { CreateDocumentTypeDto, EmployeeDocumentQueryDto, ReviewDocumentDto, UpdateDocumentTypeDto, UpsertDocumentRequirementDto, UploadDocumentDto } from './documents.dto';
import { DocumentsService } from './documents.service';

// Multer's upper cap is static because module decorators run before dotenv is
// loaded; DocumentStorage enforces the configured per-environment limit.
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get('me')
  @Permissions('documents.self')
  ownProfile(@Req() req: AuthenticatedRequest) { return this.documents.getOwnProfile(req.user!); }

  @Get('types')
  @Permissions('documents.self')
  types(@Req() req: AuthenticatedRequest) { return this.documents.listTypes(req.user!); }

  @Get('types/manage')
  @Permissions('documents.view')
  manageTypes(@Req() req: AuthenticatedRequest) { return this.documents.typesForManagement(req.user!); }

  @Post('me/types/:typeId')
  @Permissions('documents.self')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  uploadOwn(@Req() req: AuthenticatedRequest, @Param('typeId', ParseUUIDPipe) typeId: string, @Body() input: UploadDocumentDto, @UploadedFile() file?: UploadedBinaryFile) {
    return this.documents.upload(req.user!, file, input, typeId);
  }

  @Get('employees')
  @Permissions('documents.view')
  employees(@Req() req: AuthenticatedRequest, @Query() query: EmployeeDocumentQueryDto) { return this.documents.listEmployees(req.user!, query); }

  @Get('employees/:employeeId')
  @Permissions('documents.view')
  employee(@Req() req: AuthenticatedRequest, @Param('employeeId', ParseUUIDPipe) employeeId: string) { return this.documents.getEmployeeProfile(req.user!, employeeId); }

  @Post('employees/:employeeId/types/:typeId')
  @Permissions('documents.upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  uploadForEmployee(@Req() req: AuthenticatedRequest, @Param('employeeId', ParseUUIDPipe) employeeId: string, @Param('typeId', ParseUUIDPipe) typeId: string, @Body() input: UploadDocumentDto, @UploadedFile() file?: UploadedBinaryFile) {
    return this.documents.upload(req.user!, file, input, typeId, employeeId);
  }

  @Get('history/:documentId')
  history(@Req() req: AuthenticatedRequest, @Param('documentId', ParseUUIDPipe) documentId: string) { return this.documents.history(req.user!, documentId); }

  @Get('files/:versionId')
  async file(@Req() req: AuthenticatedRequest, @Param('versionId', ParseUUIDPipe) versionId: string, @Query('download') download: string | undefined, @Res({ passthrough: true }) response: Response) {
    if (download !== undefined && download !== 'true' && download !== 'false') throw new BadRequestException('download must be true or false');
    const result = await this.documents.file(req.user!, versionId);
    response.setHeader('Content-Type', result.mimeType);
    response.setHeader('Content-Disposition', `${download === 'true' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(result.filename)}`);
    response.setHeader('Cache-Control', 'private, no-store, max-age=0');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline';");
    return new StreamableFile(result.data);
  }

  @Post('versions/:versionId/review')
  @Permissions('documents.review')
  review(@Req() req: AuthenticatedRequest, @Param('versionId', ParseUUIDPipe) versionId: string, @Body() input: ReviewDocumentDto) { return this.documents.review(req.user!, versionId, input); }

  @Get('requirements')
  @Permissions('documents.view')
  requirements(@Req() req: AuthenticatedRequest) { return this.documents.requirements(req.user!); }

  @Post('types')
  @Permissions('documents.requirements.manage')
  createType(@Req() req: AuthenticatedRequest, @Body() input: CreateDocumentTypeDto) { return this.documents.createType(req.user!, input); }

  @Patch('types/:id')
  @Permissions('documents.requirements.manage')
  updateType(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() input: UpdateDocumentTypeDto) { return this.documents.updateType(req.user!, id, input); }

  @Post('requirements')
  @Permissions('documents.requirements.manage')
  upsertRequirement(@Req() req: AuthenticatedRequest, @Body() input: UpsertDocumentRequirementDto) { return this.documents.upsertRequirement(req.user!, input); }

  @Get('reports')
  @Permissions('documents.view')
  report(@Req() req: AuthenticatedRequest) { return this.documents.report(req.user!); }
}
