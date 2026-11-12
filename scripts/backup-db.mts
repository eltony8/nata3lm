/**
 * Off-site database backup (S11). Ghaymah's managed Postgres keeps its own daily backups; this adds
 * a weekly copy in our own bucket so a provider problem can't lose everything.
 *
 *   pnpm db:backup                → pg_dump (custom format) → s3://$S3_BUCKET/backups/db-<timestamp>.dump
 *   pnpm db:backup --keep 12      → also deletes all but the newest 12 backups
 *
 * Needs `pg_dump` (same major as the server, 17) on PATH, DATABASE_URL and the S3_* variables.
 * Restore: `pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" db-<timestamp>.dump`.
 */
import { spawn } from "node:child_process";
import { createReadStream, statSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DeleteObjectsCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Production sets env vars directly.
}

const env = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
};

const keepArg = process.argv.indexOf("--keep");
const keep = keepArg > 0 ? Number(process.argv[keepArg + 1]) : null;
if (keep !== null && (!Number.isInteger(keep) || keep < 1)) throw new Error("--keep needs a positive number");

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const file = join(tmpdir(), `nata3lm-db-${stamp}.dump`);

await new Promise<void>((resolve, reject) => {
  // The URL goes in an env var, not argv, so the password never shows in the process list.
  const child = spawn("pg_dump", ["--format=custom", "--no-owner", "--file", file], {
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, PGDATABASE: env("DATABASE_URL") },
  });
  child.on("error", reject);
  child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`pg_dump exited with ${code}`))));
});

const s3 = new S3Client({
  endpoint: env("S3_ENDPOINT"),
  region: process.env.S3_REGION ?? "us-east-1",
  forcePathStyle: true,
  credentials: { accessKeyId: env("S3_ACCESS_KEY"), secretAccessKey: env("S3_SECRET_KEY") },
});
const bucket = env("S3_BUCKET");
const key = `backups/db-${stamp}.dump`;
const size = statSync(file).size;

try {
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: createReadStream(file),
      ContentLength: size,
      ContentType: "application/octet-stream",
    }),
  );
  console.info(`[backup] uploaded s3://${bucket}/${key} (${(size / 1024 / 1024).toFixed(1)} MB)`);
} finally {
  unlinkSync(file);
}

if (keep) {
  const listed = await s3.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: "backups/db-" }));
  const old = (listed.Contents ?? [])
    .filter((o) => o.Key)
    .sort((a, b) => (a.Key! < b.Key! ? 1 : -1))
    .slice(keep);
  if (old.length) {
    await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: old.map((o) => ({ Key: o.Key! })) } }));
    console.info(`[backup] removed ${old.length} old backup(s)`);
  }
}
