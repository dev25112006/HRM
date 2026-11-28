import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { UploadedFile } from '../common/uploaded-file';

const MAX_BYTES = 5 * 1024 * 1024;
function validImage(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') return buffer.length > 4 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff && buffer[buffer.length - 2] === 0xff && buffer[buffer.length - 1] === 0xd9;
  if (mimeType === 'image/png') return buffer.length >= 45 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) && buffer.toString('ascii', 12, 16) === 'IHDR' && buffer.toString('ascii', buffer.length - 8, buffer.length - 4) === 'IEND';
  if (mimeType === 'image/webp') return buffer.length >= 16 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP' && buffer.readUInt32LE(4) + 8 === buffer.length;
  return false;
}

@Injectable()
export class AttendanceEvidenceStorage {
  private readonly root = resolve(process.env.ATTENDANCE_STORAGE_DIR || resolve(__dirname, '..', '..', 'private', 'attendance'));

  async save(file?: UploadedFile): Promise<string> {
    if (!file?.buffer?.length) throw new BadRequestException('A camera image is required');
    if (file.size > MAX_BYTES) throw new BadRequestException('Attendance image must be 5 MB or smaller');
    if (!validImage(file.buffer, file.mimetype)) throw new BadRequestException('Upload a valid JPEG, PNG, or WebP image');
    const extension = file.mimetype === 'image/jpeg' ? '.jpg' : file.mimetype === 'image/png' ? '.png' : '.webp';
    const name = `${randomUUID()}${extension}`;
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    await writeFile(resolve(this.root, name), file.buffer, { flag: 'wx', mode: 0o600 });
    return name;
  }

  async read(name: string): Promise<Buffer> {
    if (!/^[0-9a-f-]+\.(jpg|png|webp)$/i.test(name) || extname(name) !== `.${name.split('.').pop()}`) throw new NotFoundException();
    try { return await readFile(resolve(this.root, name)); } catch { throw new NotFoundException('Attendance evidence not found'); }
  }

  async remove(name: string): Promise<void> {
    try { await unlink(resolve(this.root, name)); } catch { /* best-effort cleanup */ }
  }
}
