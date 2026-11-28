import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller';
import { DocumentStorage } from './document-storage';
import { DocumentsService } from './documents.service';

@Module({ controllers: [DocumentsController], providers: [DocumentsService, DocumentStorage] })
export class DocumentsModule {}
