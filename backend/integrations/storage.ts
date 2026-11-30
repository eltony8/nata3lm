import "server-only";
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Private object storage (S3 API). Objects are never public: callers get short-lived signed URLs
 * after a service has checked access (NFR-006: ≤ 10 minutes).
 */
export const SIGNED_URL_TTL_SECONDS = 600;

function config() {
  const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY, S3_SECRET_KEY } = process.env;
  if (!S3_BUCKET || !S3_ACCESS_KEY || !S3_SECRET_KEY) throw new Error("S3 storage is not configured");
  return {
    bucket: S3_BUCKET,
    client: new S3Client({
      region: S3_REGION ?? "us-east-1",
      endpoint: S3_ENDPOINT || undefined,
      forcePathStyle: Boolean(S3_ENDPOINT),
      credentials: { accessKeyId: S3_ACCESS_KEY, secretAccessKey: S3_SECRET_KEY },
    }),
  };
}

const globalForStorage = globalThis as unknown as {
  __storage?: ReturnType<typeof config>;
  __bucketReady?: Promise<void>;
};
function storage() {
  globalForStorage.__storage ??= config();
  return globalForStorage.__storage;
}

export async function ensureBucket() {
  const { client, bucket } = storage();
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await client.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

async function ensureBucketOnce() {
  globalForStorage.__bucketReady ??= ensureBucket().catch((err) => {
    globalForStorage.__bucketReady = undefined;
    throw err;
  });
  return globalForStorage.__bucketReady;
}

/** Signed URL the browser uses to PUT the file directly. Content type and length are fixed in the signature. */
export async function signUpload(key: string, contentType: string, size: number) {
  await ensureBucketOnce();
  const { client, bucket } = storage();
  return getSignedUrl(
    client,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType, ContentLength: size }),
    { expiresIn: SIGNED_URL_TTL_SECONDS },
  );
}

export async function signDownload(key: string, opts: { filename?: string; inline?: boolean } = {}) {
  const { client, bucket } = storage();
  const disposition = opts.filename
    ? `${opts.inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(opts.filename)}`
    : undefined;
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: bucket, Key: key, ResponseContentDisposition: disposition }),
    { expiresIn: SIGNED_URL_TTL_SECONDS },
  );
}

/** Size and type of an uploaded object, or null if it isn't there. */
export async function headObject(key: string): Promise<{ size: number; contentType: string | undefined } | null> {
  const { client, bucket } = storage();
  try {
    const res = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return { size: Number(res.ContentLength ?? 0), contentType: res.ContentType };
  } catch {
    return null;
  }
}

export async function getObjectBytes(key: string): Promise<Uint8Array> {
  const { client, bucket } = storage();
  const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!res.Body) throw new Error("Empty object");
  return res.Body.transformToByteArray();
}

export async function putObject(key: string, body: Uint8Array, contentType: string) {
  await ensureBucketOnce();
  const { client, bucket } = storage();
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
}
