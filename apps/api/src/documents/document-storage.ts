import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import { UploadedFile } from '../common/uploaded-file';
import { PrismaService } from '../prisma/prisma.service';

const SIGNATURE = Buffer.from('HRMDOC01');
const MIME_EXTENSIONS: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

export type StoredDocument = { storageKey: string; originalFilename: string; mimeType: string; fileSize: number };

@Injectable()
export class DocumentStorage {
  constructor(private readonly prisma: PrismaService) {}

  private encryptionKey(): Buffer {
    const value = process.env.FILE_STORAGE_ENCRYPTION_KEY?.trim();
    if (!value || !/^[a-f0-9]{64}$/i.test(value)) {
      throw new InternalServerErrorException('Secure document storage is not configured');
    }
    return Buffer.from(value, 'hex');
  }

  private maxBytes(): number {
    const configured = Number(process.env.DOCUMENT_MAX_FILE_SIZE_MB ?? 5);
    const megabytes = Number.isInteger(configured) && configured >= 1 && configured <= 50 ? configured : 5;
    return megabytes * 1024 * 1024;
  }

  maxFileSizeBytes(): number { return this.maxBytes(); }

  private validateContent(buffer: Buffer, mimeType: string): void {
    const valid = mimeType === 'application/pdf'
      ? buffer.length >= 12 && buffer.subarray(0, 5).toString('ascii') === '%PDF-' && buffer.includes(Buffer.from('%%EOF'))
      : mimeType === 'image/jpeg'
        ? buffer.length > 4 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff && buffer[buffer.length - 2] === 0xff && buffer[buffer.length - 1] === 0xd9
        : mimeType === 'image/png'
          ? buffer.length >= 45 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) && buffer.toString('ascii', 12, 16) === 'IHDR' && buffer.toString('ascii', buffer.length - 8, buffer.length - 4) === 'IEND'
          : false;
    if (!valid) throw new BadRequestException('File content does not match a supported PDF, JPEG, or PNG format');
  }

  async save(file?: UploadedFile): Promise<StoredDocument> {
    if (!file?.buffer?.length) throw new BadRequestException('Select a document to upload');
    const extension = MIME_EXTENSIONS[file.mimetype];
    if (!extension) throw new BadRequestException('Only PDF, JPG, JPEG, and PNG files are supported');
    const suppliedExtension = /\.([a-z0-9]+)$/i.exec(file.originalname.replace(/\\/g, '/'))?.[1]?.toLowerCase();
    const matchingExtensions: Record<string, string[]> = { 'application/pdf': ['pdf'], 'image/jpeg': ['jpg', 'jpeg'], 'image/png': ['png'] };
    if (!suppliedExtension || !matchingExtensions[file.mimetype]?.includes(suppliedExtension)) throw new BadRequestException('File extension does not match the supported file content type');
    if (file.buffer.length > this.maxBytes()) throw new BadRequestException(`Document exceeds the ${Math.floor(this.maxBytes() / 1024 / 1024)} MB size limit`);
    this.validateContent(file.buffer, file.mimetype);

    const storageKey = `${randomUUID()}.enc`;
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const ciphertext = Buffer.concat([cipher.update(file.buffer), cipher.final()]);
    const payload = Buffer.concat([SIGNATURE, iv, cipher.getAuthTag(), ciphertext]);
    await this.prisma.storedFile.create({ data: { storageKey, content: new Uint8Array(payload) } });

    const suppliedName = basename(file.originalname.replace(/\\/g, '/')).replace(/[\u0000-\u001f\u007f]/g, '').trim();
    const safeName = (suppliedName || `employee-document${extension}`).slice(0, 180);
    return { storageKey, originalFilename: safeName, mimeType: file.mimetype, fileSize: file.buffer.length };
  }

  async read(storageKey: string): Promise<Buffer> {
    if (!/^[0-9a-f-]{36}\.enc$/i.test(storageKey)) throw new BadRequestException('Document not found');
    try {
      const file = await this.prisma.storedFile.findUnique({ where: { storageKey }, select: { content: true } });
      if (!file) throw new Error('Missing stored file');
      const payload = Buffer.from(file.content);
      if (payload.length < SIGNATURE.length + 28 || !payload.subarray(0, SIGNATURE.length).equals(SIGNATURE)) throw new Error('Invalid encrypted document');
      const ivStart = SIGNATURE.length;
      const tagStart = ivStart + 12;
      const cipherStart = tagStart + 16;
      const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), payload.subarray(ivStart, tagStart));
      decipher.setAuthTag(payload.subarray(tagStart, cipherStart));
      return Buffer.concat([decipher.update(payload.subarray(cipherStart)), decipher.final()]);
    } catch {
      throw new InternalServerErrorException('The private document could not be read');
    }
  }

  async remove(storageKey: string): Promise<void> {
    if (!/^[0-9a-f-]{36}\.enc$/i.test(storageKey)) return;
    try { await this.prisma.storedFile.deleteMany({ where: { storageKey } }); } catch { /* cleanup is best effort */ }
  }
}
