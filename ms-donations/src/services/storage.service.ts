// src/services/storage.service.ts
import { randomUUID } from 'node:crypto';
import { getSupabaseClient, SUPABASE_EVIDENCE_BUCKET } from '../config/supabase.js';
import { AppError, BadRequestError } from '../utils/errors.js';

export interface UploadPhotoOptions {
  evidenceId: string;
  fileBase64: string;
  fileName?: string | null | undefined;
  contentType?: string | null | undefined;
}

export interface UploadedPhotoResult {
  url: string;
  path: string;
  bucket: string;
}

const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB max per photo

export class StorageService {
  constructor(private readonly bucketName: string = SUPABASE_EVIDENCE_BUCKET) {}

  /**
   * Parses a Base64 string or Data URI (e.g. "data:image/jpeg;base64,/9j/4AAQ...")
   * into a binary Buffer and resolved MIME type.
   */
  public parseBase64Image(
    rawBase64: string,
    explicitContentType?: string | null | undefined
  ): { buffer: Buffer; contentType: string; extension: string } {
    const trimmed = rawBase64.trim();
    let contentType = explicitContentType?.trim().toLowerCase() || 'image/jpeg';
    let base64Payload = trimmed;

    // Check if Data URI header is present: data:image/png;base64,iVBOR...
    const dataUriMatch = /^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/s.exec(trimmed);
    if (dataUriMatch) {
      contentType = (dataUriMatch[1] ?? contentType).toLowerCase();
      base64Payload = dataUriMatch[2] ?? '';
    }

    const extension = ALLOWED_IMAGE_MIME_TYPES[contentType];
    if (!extension) {
      throw new BadRequestError(
        `Unsupported image MIME type '${contentType}'. Allowed types: ${Object.keys(ALLOWED_IMAGE_MIME_TYPES).join(', ')}`
      );
    }

    const cleanBase64 = base64Payload.replace(/\s+/g, '');
    if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      throw new BadRequestError('Invalid Base64 image payload');
    }

    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.byteLength === 0) {
      throw new BadRequestError('Decoded image buffer cannot be empty');
    }

    if (buffer.byteLength > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestError(
        `Image exceeds maximum allowed size of ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB`
      );
    }

    return { buffer, contentType, extension };
  }

  /**
   * Uploads an evidence photo to Supabase Storage and returns its public URL.
   */
  public async uploadEvidencePhoto(options: UploadPhotoOptions): Promise<UploadedPhotoResult> {
    const { buffer, contentType, extension } = this.parseBase64Image(
      options.fileBase64,
      options.contentType
    );

    const safeFileName = options.fileName
      ? options.fileName
          .trim()
          .replace(/[^a-zA-Z0-9._-]/g, '_')
          .replace(/\.[^.]+$/, '')
      : 'photo';

    const storagePath = `evidences/${options.evidenceId}/${Date.now()}-${randomUUID().slice(0, 8)}-${safeFileName}.${extension}`;

    const supabase = getSupabaseClient();
    const { error: uploadError } = await supabase.storage
      .from(this.bucketName)
      .upload(storagePath, buffer, {
        contentType,
        upsert: false,
      });

    if (uploadError) {
      throw new AppError(
        `Failed to upload image to Supabase Storage: ${uploadError.message}`,
        502,
        'STORAGE_UPLOAD_ERROR'
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from(this.bucketName)
      .getPublicUrl(storagePath);

    if (!publicUrlData?.publicUrl) {
      throw new AppError(
        'Failed to retrieve public URL from Supabase Storage',
        502,
        'STORAGE_URL_ERROR'
      );
    }

    return {
      url: publicUrlData.publicUrl,
      path: storagePath,
      bucket: this.bucketName,
    };
  }

  /**
   * Attempts to remove a photo from Supabase Storage given its public URL.
   * Silently ignores external URLs or missing files so DB deletion is not blocked.
   */
  public async removePhotoByPublicUrl(publicUrl: string): Promise<void> {
    try {
      const marker = `/storage/v1/object/public/${this.bucketName}/`;
      const idx = publicUrl.indexOf(marker);
      if (idx === -1) {
        return;
      }

      const objectPath = decodeURIComponent(publicUrl.slice(idx + marker.length));
      if (!objectPath) {
        return;
      }

      const supabase = getSupabaseClient();
      await supabase.storage.from(this.bucketName).remove([objectPath]);
    } catch {
      // Non-fatal cleanup error: do not block database record deletion
    }
  }
}

export const storageService = new StorageService();
