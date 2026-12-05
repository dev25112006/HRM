import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { DocumentStorage } from './document-storage';

describe('DocumentStorage', () => {
  let storage: DocumentStorage;
  const rows = new Map<string, Uint8Array>();
  const prisma: any = { storedFile: {
    create: jest.fn(async ({ data }: any) => { rows.set(data.storageKey, data.content); }),
    findUnique: jest.fn(async ({ where }: any) => rows.has(where.storageKey) ? { content: rows.get(where.storageKey) } : null),
    deleteMany: jest.fn(async ({ where }: any) => ({ count: Number(rows.delete(where.storageKey)) })),
  } };
  const previousKey = process.env.FILE_STORAGE_ENCRYPTION_KEY;
  const previousLimit = process.env.DOCUMENT_MAX_FILE_SIZE_MB;

  beforeEach(async () => {
    rows.clear();
    process.env.FILE_STORAGE_ENCRYPTION_KEY = 'a'.repeat(64);
    storage = new DocumentStorage(prisma);
  });

  afterEach(async () => {
    if (previousKey === undefined) delete process.env.FILE_STORAGE_ENCRYPTION_KEY;
    else process.env.FILE_STORAGE_ENCRYPTION_KEY = previousKey;
    if (previousLimit === undefined) delete process.env.DOCUMENT_MAX_FILE_SIZE_MB;
    else process.env.DOCUMENT_MAX_FILE_SIZE_MB = previousLimit;
  });

  it('stores encrypted bytes and reads the original document back', async () => {
    const document = Buffer.from('%PDF-1.7\n%%EOF');
    const stored = await storage.save({
      buffer: document,
      originalname: '..\\private\\passport.pdf',
      mimetype: 'application/pdf',
      size: document.length,
    });

    expect(stored.originalFilename).toBe('passport.pdf');
    expect(await storage.read(stored.storageKey)).toEqual(document);
    const encrypted = Buffer.from(rows.get(stored.storageKey)!);
    expect(encrypted.includes(document)).toBe(false);
  });

  it('rejects content that does not match its declared MIME type', async () => {
    await expect(storage.save({ buffer: Buffer.from('not a PDF'), originalname: 'bad.pdf', mimetype: 'application/pdf', size: 9 }))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a file extension that does not match the MIME type', async () => {
    const document = Buffer.from('%PDF-1.7\n%%EOF');
    await expect(storage.save({ buffer: document, originalname: 'document.png', mimetype: 'application/pdf', size: document.length }))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('enforces the configured per-file size limit', async () => {
    process.env.DOCUMENT_MAX_FILE_SIZE_MB = '1';
    const large = Buffer.alloc(1024 * 1024 + 1, 0);
    await expect(storage.save({ buffer: large, originalname: 'large.pdf', mimetype: 'application/pdf', size: large.length }))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('fails closed when encryption is not configured', async () => {
    delete process.env.FILE_STORAGE_ENCRYPTION_KEY;
    await expect(storage.save({ buffer: Buffer.from('%PDF-1.7\n%%EOF'), originalname: 'ok.pdf', mimetype: 'application/pdf', size: 13 }))
      .rejects.toBeInstanceOf(InternalServerErrorException);
  });
});
