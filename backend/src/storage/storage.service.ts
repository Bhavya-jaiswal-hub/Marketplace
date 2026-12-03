import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { signAwsRequest } from '../common/aws-sigv4';

export interface UploadFileOptions {
  sellerId: string;
  submissionNumber: number;
  fileName: string;
  mimeType: string;
  fileBuffer: Buffer;
}

export interface StoredFileResult {
  fileKey: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

export interface IStorageService {
  validateFile(mimeType: string, fileSize: number): void;
  uploadVerificationDocument(options: UploadFileOptions): Promise<StoredFileResult>;
  getFileBuffer(fileKey: string): Promise<{ buffer: Buffer; mimeType?: string }>;
  generateSecureDownloadUrl(sellerId: string, documentId: string, expiresInMinutes?: number): string;
  verifyDownloadSignature(sellerId: string, documentId: string, expires: number, signature: string): boolean;
}

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

@Injectable()
export class StorageService implements IStorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly localStorageDir: string;
  private readonly appUrl: string;
  private readonly storageProvider: string;

  constructor(private readonly configService: ConfigService) {
    this.appUrl = this.configService.get<string>('APP_URL') || 'http://localhost:3000';
    this.storageProvider = (
      this.configService.get<string>('STORAGE_PROVIDER') ||
      process.env.STORAGE_PROVIDER ||
      'local'
    ).toLowerCase();
    const configDir = this.configService.get<string>('STORAGE_BASE_DIR') || process.env.STORAGE_BASE_DIR;
    this.localStorageDir = configDir ? path.resolve(configDir) : path.resolve(process.cwd(), 'storage_private');
    if (!fs.existsSync(this.localStorageDir)) {
      fs.mkdirSync(this.localStorageDir, { recursive: true });
    }
  }

  private getS3Config(): {
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
  } | null {
    if (this.storageProvider !== 's3') return null;
    const bucket = this.configService.get<string>('AWS_S3_BUCKET') || process.env.AWS_S3_BUCKET;
    const region = this.configService.get<string>('AWS_REGION') || process.env.AWS_REGION || 'ap-south-1';
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID') || process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey =
      this.configService.get<string>('AWS_SECRET_ACCESS_KEY') || process.env.AWS_SECRET_ACCESS_KEY;

    if (!bucket || !accessKeyId || !secretAccessKey) {
      this.logger.warn('STORAGE_PROVIDER=s3 set but S3 bucket/credentials missing; falling back to local storage.');
      return null;
    }
    return { bucket, region, accessKeyId, secretAccessKey };
  }

  private async putS3Object(
    fileKey: string,
    buffer: Buffer,
    contentType: string,
    s3: { bucket: string; region: string; accessKeyId: string; secretAccessKey: string },
  ): Promise<void> {
    const encodedKey = fileKey.split('/').map(encodeURIComponent).join('/');
    const url = `https://${s3.bucket}.s3.${s3.region}.amazonaws.com/${encodedKey}`;
    const headers = signAwsRequest({
      method: 'PUT',
      url,
      region: s3.region,
      service: 's3',
      accessKeyId: s3.accessKeyId,
      secretAccessKey: s3.secretAccessKey,
      headers: {
        'content-type': contentType,
        'content-length': String(buffer.length),
      },
      body: buffer,
    });

    const res = await fetch(url, { method: 'PUT', headers, body: new Uint8Array(buffer) });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`S3 PUT failed (${res.status}): ${errText}`);
    }
  }

  private async getS3Object(
    fileKey: string,
    s3: { bucket: string; region: string; accessKeyId: string; secretAccessKey: string },
  ): Promise<{ buffer: Buffer; mimeType?: string }> {
    const encodedKey = fileKey.split('/').map(encodeURIComponent).join('/');
    const url = `https://${s3.bucket}.s3.${s3.region}.amazonaws.com/${encodedKey}`;
    const headers = signAwsRequest({
      method: 'GET',
      url,
      region: s3.region,
      service: 's3',
      accessKeyId: s3.accessKeyId,
      secretAccessKey: s3.secretAccessKey,
    });

    const res = await fetch(url, { method: 'GET', headers });
    if (!res.ok) {
      throw new BadRequestException(`Document file not found in S3 for key: ${fileKey}`);
    }
    const arrayBuf = await res.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuf),
      mimeType: res.headers.get('content-type') || undefined,
    };
  }

  validateFile(mimeType: string, fileSize: number): void {
    if (!ALLOWED_MIME_TYPES.includes(mimeType.toLowerCase())) {
      throw new BadRequestException(
        `Invalid file format: ${mimeType}. Allowed formats: PDF, JPEG, PNG, WEBP.`,
      );
    }
    if (fileSize > MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException(
        `File size exceeds limit of 10MB (received ${(fileSize / (1024 * 1024)).toFixed(2)}MB).`,
      );
    }
  }

  async uploadRawBuffer(
    fileKey: string,
    buffer: Buffer,
    contentType = 'application/octet-stream',
  ): Promise<string> {
    const normalizedKey = fileKey.replace(/^\/+/, '');
    if (normalizedKey.includes('..')) {
      throw new BadRequestException('Invalid file key');
    }

    const s3 = this.getS3Config();
    if (s3) {
      await this.putS3Object(normalizedKey, buffer, contentType, s3);
      this.logger.log(`Stored file in S3 at key: ${normalizedKey}`);
      return normalizedKey;
    }

    const resolvedBase = path.resolve(this.localStorageDir);
    const filePath = path.resolve(resolvedBase, normalizedKey);
    if (!filePath.startsWith(resolvedBase + path.sep)) {
      throw new BadRequestException('Invalid file key');
    }
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    await fs.promises.writeFile(filePath, buffer);
    return normalizedKey;
  }

  async uploadVerificationDocument(options: UploadFileOptions): Promise<StoredFileResult> {
    this.validateFile(options.mimeType, options.fileBuffer.length);

    const sanitizedFileName = options.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const randomUuid = crypto.randomUUID();
    const fileKey = `sellers/${options.sellerId}/verifications/${options.submissionNumber}/${randomUuid}-${sanitizedFileName}`;

    await this.uploadRawBuffer(fileKey, options.fileBuffer, options.mimeType);

    this.logger.log(`Stored verification document securely at key: ${fileKey}`);

    return {
      fileKey,
      fileName: options.fileName,
      mimeType: options.mimeType,
      fileSize: options.fileBuffer.length,
    };
  }

  async getFileBuffer(fileKey: string): Promise<{ buffer: Buffer; mimeType?: string }> {
    const normalizedKey = fileKey.replace(/^\/+/, '');
    if (normalizedKey.includes('..')) {
      throw new BadRequestException('Invalid file key');
    }

    const s3 = this.getS3Config();
    if (s3) {
      return this.getS3Object(normalizedKey, s3);
    }

    const resolvedBase = path.resolve(this.localStorageDir);
    const filePath = path.resolve(resolvedBase, normalizedKey);
    if (!filePath.startsWith(resolvedBase + path.sep)) {
      throw new BadRequestException('Invalid file key');
    }
    if (!fs.existsSync(filePath)) {
      throw new BadRequestException(`Document file not found for key: ${fileKey}`);
    }
    const buffer = await fs.promises.readFile(filePath);
    return { buffer };
  }

  private getSigningSecret(): string {
    const secret =
      this.configService.get<string>('STORAGE_SIGNING_SECRET') ||
      this.configService.get<string>('JWT_ACCESS_SECRET');
    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_ACCESS_SECRET or STORAGE_SIGNING_SECRET must be set in production');
      }
      return 'storage-dev-secret';
    }
    return secret;
  }

  generateSecureDownloadUrl(sellerId: string, documentId: string, expiresInMinutes = 15): string {
    const expiresAt = Date.now() + expiresInMinutes * 60 * 1000;
    const secret = this.getSigningSecret();
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${sellerId}:${documentId}:${expiresAt}`)
      .digest('hex');

    return `${this.appUrl}/api/v1/admin/sellers/${sellerId}/documents/${documentId}/download?expires=${expiresAt}&signature=${signature}`;
  }

  verifyDownloadSignature(sellerId: string, documentId: string, expires: number, signature: string): boolean {
    if (!signature || Date.now() > expires) {
      return false;
    }
    const secret = this.getSigningSecret();
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${sellerId}:${documentId}:${expires}`)
      .digest('hex');
    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }
}
