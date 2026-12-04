import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { HttpError } from '../utils/errors.js';

export const MAX_SCENARIO_IMAGE_BYTES = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp'
};

export interface StoredAsset {
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface AssetStorage {
  saveScenarioImage(buffer: Buffer, mimeType: string): Promise<StoredAsset>;
}

function hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

export class LocalAssetStorage implements AssetStorage {
  constructor(private readonly uploadDir: string) {
    fs.mkdirSync(this.uploadDir, { recursive: true });
  }

  async saveScenarioImage(buffer: Buffer, mimeType: string): Promise<StoredAsset> {
    const ext = ALLOWED_IMAGE_MIMES[mimeType];
    if (!ext || !hasValidMagicBytes(buffer, mimeType)) {
      throw new HttpError(
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        'Formato de imagem não suportado. Envie um arquivo PNG, JPG ou WEBP válido.'
      );
    }
    if (buffer.length > MAX_SCENARIO_IMAGE_BYTES) {
      throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'A imagem excede o limite máximo de 5 MB.');
    }

    const fileName = `${crypto.randomUUID()}${ext}`;
    const fullPath = path.join(this.uploadDir, fileName);
    fs.writeFileSync(fullPath, buffer);

    return {
      url: `/uploads/${fileName}`,
      mimeType,
      sizeBytes: buffer.length
    };
  }
}
