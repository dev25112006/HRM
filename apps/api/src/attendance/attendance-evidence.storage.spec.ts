import { BadRequestException } from '@nestjs/common';
import { AttendanceEvidenceStorage } from './attendance-evidence.storage';

describe('AttendanceEvidenceStorage', () => {
  const storage = new AttendanceEvidenceStorage();

  it('rejects a missing image', async () => {
    await expect(storage.save()).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects MIME spoofing and malformed image bytes', async () => {
    await expect(storage.save({ buffer: Buffer.from('not an image'), size: 12, mimetype: 'image/jpeg', originalname: 'photo.jpg' })).rejects.toThrow('valid JPEG, PNG, or WebP');
  });

  it('rejects files larger than five megabytes', async () => {
    await expect(storage.save({ buffer: Buffer.alloc(1), size: 5 * 1024 * 1024 + 1, mimetype: 'image/jpeg', originalname: 'photo.jpg' })).rejects.toThrow('5 MB or smaller');
  });
});
