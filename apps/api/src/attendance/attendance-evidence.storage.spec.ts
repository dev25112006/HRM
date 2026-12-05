import { BadRequestException } from '@nestjs/common';
import { AttendanceEvidenceStorage } from './attendance-evidence.storage';

describe('AttendanceEvidenceStorage', () => {
  let storage: AttendanceEvidenceStorage;
  const rows = new Map<string, Uint8Array>();
  const prisma: any = { storedFile: {
    create: jest.fn(async ({ data }: any) => { rows.set(data.storageKey, data.content); }),
    findUnique: jest.fn(async ({ where }: any) => rows.has(where.storageKey) ? { content: rows.get(where.storageKey) } : null),
    deleteMany: jest.fn(async ({ where }: any) => ({ count: Number(rows.delete(where.storageKey)) })),
  } };
  let previousKey: string | undefined;

  beforeEach(async () => {
    rows.clear();
    previousKey = process.env.FILE_STORAGE_ENCRYPTION_KEY;
    process.env.FILE_STORAGE_ENCRYPTION_KEY = 'b'.repeat(64);
    storage = new AttendanceEvidenceStorage(prisma);
  });

  afterEach(async () => {
    if (previousKey === undefined) delete process.env.FILE_STORAGE_ENCRYPTION_KEY;
    else process.env.FILE_STORAGE_ENCRYPTION_KEY = previousKey;
  });

  it('rejects a missing image', async () => {
    await expect(storage.save()).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects MIME spoofing and malformed image bytes', async () => {
    await expect(storage.save({ buffer: Buffer.from('not an image'), size: 12, mimetype: 'image/jpeg', originalname: 'photo.jpg' })).rejects.toThrow('valid JPEG, PNG, or WebP');
  });

  it('rejects files larger than five megabytes', async () => {
    await expect(storage.save({ buffer: Buffer.alloc(1), size: 5 * 1024 * 1024 + 1, mimetype: 'image/jpeg', originalname: 'photo.jpg' })).rejects.toThrow('5 MB or smaller');
  });

  it('encrypts evidence at rest and decrypts it when read', async () => {
    const image = Buffer.from([0xff, 0xd8, 0xff, 0x01, 0x02, 0xff, 0xd9]);
    const name = await storage.save({ buffer: image, size: image.length, mimetype: 'image/jpeg', originalname: 'camera.jpg' });
    const encrypted = Buffer.from(rows.get(name)!);

    expect(encrypted.subarray(0, 8).toString('ascii')).toBe('HRMATT01');
    expect(encrypted).not.toEqual(image);
    await expect(storage.read(name)).resolves.toEqual(image);
  });

  it('rejects modified encrypted evidence instead of returning unauthenticated bytes', async () => {
    const image = Buffer.from([0xff, 0xd8, 0xff, 0x01, 0x02, 0xff, 0xd9]);
    const name = await storage.save({ buffer: image, size: image.length, mimetype: 'image/jpeg', originalname: 'camera.jpg' });
    const encrypted = Buffer.from(rows.get(name)!);
    encrypted[encrypted.length - 1] = encrypted[encrypted.length - 1]! ^ 0x01;
    rows.set(name, encrypted);

    await expect(storage.read(name)).rejects.toThrow('Private attendance evidence could not be read');
  });
});
