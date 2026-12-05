
import ImageKit from '@imagekit/nodejs';

export interface VerifiedImageKitFile {
  fileId: string;
  url: string;
  filePath: string;
  mime: string;
  size: number;
  width: number | null;
  height: number | null;
}

type ImageKitClient = InstanceType<typeof ImageKit>;

let imageKitClient: ImageKitClient | null = null;

export function getImageKitClient(): ImageKitClient {
  if (imageKitClient) {
    return imageKitClient;
  }

  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;

  if (!privateKey) {
    throw new Error('IMAGEKIT_PRIVATE_KEY is not configured');
  }

  imageKitClient = new ImageKit({
    privateKey,
  });

  return imageKitClient;
}

export function getImageKitPublicKey(): string {
  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;

  if (!publicKey) {
    throw new Error('IMAGEKIT_PUBLIC_KEY is not configured');
  }

  return publicKey;
}

export function getImageKitUrlEndpoint(): string {
  const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT;

  if (!urlEndpoint) {
    throw new Error('IMAGEKIT_URL_ENDPOINT is not configured');
  }

  return urlEndpoint;
}

export function getImageKitAuthParams() {
  const expire = Math.floor(Date.now() / 1000) + 600;

  return getImageKitClient().helper.getAuthenticationParameters(
    undefined,
    expire,
  );
}



export async function verifyImageKitFile(
  fileId: string,
): Promise<VerifiedImageKitFile> {
  const file = await getImageKitClient().files.get(fileId);

  if (file.fileId !== fileId) {
    throw new Error('ImageKit file ID mismatch');
  }

  if (file.fileType !== 'image') {
    throw new Error('Uploaded file is not an image');
  }

  if (!file.mime?.startsWith('image/')) {
    throw new Error('Invalid image MIME type');
  }

  if (!file.url || !file.filePath) {
    throw new Error('ImageKit file URL or path is missing');
  }

  if (!file.size || file.size <= 0) {
    throw new Error('Invalid image file size');
  }

  return {
    fileId: file.fileId,
    url: file.url,
    filePath: file.filePath,
    mime: file.mime,
    size: file.size,
    width: file.width ?? null,
    height: file.height ?? null,
  };
}