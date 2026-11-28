import { BadRequestException } from '@nestjs/common';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { AttendanceEvidenceStorage } from './attendance-evidence.storage';

describe('AttendanceEvidenceStorage', () => {
  let storage: AttendanceEvidenceStorage;
  let root: string;
  let previousDirectory: string | undefined;
  let previousKey: string | undefined;

  beforeEach(async () => {
    previousDirectory = process.env.ATTENDANCE_STORAGE_DIR;
    previousKey = process.env.ATTENDANCE_STORAGE_ENCRYPTION_KEY;
    root = await mkdtemp(join(tmpdir(), 'hrm-attendance-storage-'));
    process.env.ATTENDANCE_STORAGE_DIR = root;
    process.env.ATTENDANCE_STORAGE_ENCRYPTION_KEY = 'b'.repeat(64);
    storage = new AttendanceEvidenceStorage();
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
    if (previousDirectory === undefined) delete process.env.ATTENDANCE_STORAGE_DIR;
    else process.env.ATTENDANCE_STORAGE_DIR = previousDirectory;
    if (previousKey === undefined) delete process.env.ATTENDANCE_STORAGE_ENCRYPTION_KEY;
    else process.env.ATTENDANCE_STORAGE_ENCRYPTION_KEY = previousKey;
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
    const encrypted = await readFile(join(root, name));

    expect(encrypted.subarray(0, 8).toString('ascii')).toBe('HRMATT01');
    expect(encrypted).not.toEqual(image);
    await expect(storage.read(name)).resolves.toEqual(image);
  });

  it('continues to read legacy plaintext evidence files', async () => {
    const image = Buffer.from([0xff, 0xd8, 0xff, 0x01, 0x02, 0xff, 0xd9]);
    const name = '00000000-0000-4000-8000-000000000001.jpg';
    await writeFile(join(root, name), image, { mode: 0o600 });
    await expect(storage.read(name)).resolves.toEqual(image);
  });

  it('rejects modified encrypted evidence instead of returning unauthenticated bytes', async () => {
    const image = Buffer.from([0xff, 0xd8, 0xff, 0x01, 0x02, 0xff, 0xd9]);
    const name = await storage.save({ buffer: image, size: image.length, mimetype: 'image/jpeg', originalname: 'camera.jpg' });
    const encrypted = await readFile(join(root, name));
    encrypted[encrypted.length - 1] = encrypted[encrypted.length - 1]! ^ 0x01;
    await writeFile(join(root, name), encrypted);

    await expect(storage.read(name)).rejects.toThrow('Private attendance evidence could not be read');
  });
});
