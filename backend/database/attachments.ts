/**
 * Attachments (photos, PDFs, logos) are kept as files next to the shop:
 *
 *   <shop folder>/attachments/3f/3fa9c2....jpg
 *
 * Each file is named after the SHA-256 of its content, so the same file is
 * stored once and a damaged file can be detected. The database only keeps
 * a short link to it: kadai-file://attachment/3f/3fa9c2....jpg
 */
import { createHash } from 'crypto';
import fs from 'fs-extra';
import path from 'path';
import { FieldTypeEnum, SchemaMap } from 'schemas/types';
import type DatabaseCore from './core';

export const ATTACHMENT_SCHEME = 'kadai-file';
export const ATTACHMENT_URL_PREFIX = `${ATTACHMENT_SCHEME}://attachment/`;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
};

export const ALLOWED_ATTACHMENT_TYPES = Object.keys(EXTENSIONS);

export class AttachmentError extends Error {
  code: 'too-big' | 'wrong-type' | 'no-shop';
  constructor(code: AttachmentError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

/** Attachments folder for a shop in safe storage, else null. */
export function getAttachmentsDir(dbPath?: string) {
  if (!dbPath || dbPath === ':memory:') {
    return null;
  }

  const shopFolder = path.dirname(dbPath);
  if (path.basename(path.dirname(shopFolder)) !== 'shops') {
    return null;
  }

  return path.join(shopFolder, 'attachments');
}

export function isAttachmentURL(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(ATTACHMENT_URL_PREFIX);
}

/** File path for a kadai-file:// link, guarded against "../" tricks. */
export function resolveAttachmentPath(dbPath: string, url: string) {
  const dir = getAttachmentsDir(dbPath);
  if (!dir || !isAttachmentURL(url)) {
    return null;
  }

  const rel = decodeURIComponent(
    url.slice(ATTACHMENT_URL_PREFIX.length).split(/[?#]/)[0]
  );
  const full = path.resolve(dir, rel);
  if (!full.startsWith(path.resolve(dir) + path.sep)) {
    return null;
  }

  return full;
}

export async function saveAttachmentBytes(
  dbPath: string | undefined,
  bytes: Uint8Array,
  type: string
) {
  const dir = getAttachmentsDir(dbPath);
  if (!dir) {
    throw new AttachmentError('no-shop', 'No shop is open.');
  }

  const ext = EXTENSIONS[type];
  if (!ext) {
    throw new AttachmentError('wrong-type', `File type ${type} not allowed.`);
  }

  if (bytes.byteLength > MAX_ATTACHMENT_BYTES) {
    throw new AttachmentError('too-big', 'File is bigger than 5 MB.');
  }

  const hash = createHash('sha256').update(bytes).digest('hex');
  const rel = `${hash.slice(0, 2)}/${hash}.${ext}`;
  const full = path.join(dir, rel);

  if (!(await fs.pathExists(full))) {
    await fs.ensureDir(path.dirname(full));
    const tmp = `${full}.part`;
    await fs.writeFile(tmp, bytes);
    await fs.move(tmp, full, { overwrite: true });
  }

  return ATTACHMENT_URL_PREFIX + rel;
}

function parseDataURL(value: string) {
  const match = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(value);
  if (!match) {
    return null;
  }

  const [, type, isBase64, data] = match;
  const bytes = isBase64
    ? Buffer.from(data, 'base64')
    : Buffer.from(decodeURIComponent(data), 'utf-8');
  return { type, bytes };
}

/**
 * Turns a stored value that still holds file data (a data: URL, or an
 * Attachment JSON with a data: URL inside) into one that links to a file.
 * Returns null when nothing needs to change.
 */
async function moveValue(dbPath: string, value: unknown) {
  if (typeof value !== 'string') {
    return null;
  }

  if (value.startsWith('data:')) {
    const parsed = parseDataURL(value);
    if (!parsed || !EXTENSIONS[parsed.type]) {
      return null;
    }
    // Old files bigger than the limit are still moved out of the database.
    return await saveUnchecked(dbPath, parsed.bytes, parsed.type);
  }

  if (value.startsWith('{') && value.includes('"data:')) {
    try {
      const attachment = JSON.parse(value) as { data?: string; type?: string };
      if (!attachment.data?.startsWith('data:')) {
        return null;
      }

      const parsed = parseDataURL(attachment.data);
      if (!parsed || !EXTENSIONS[parsed.type]) {
        return null;
      }

      attachment.data = await saveUnchecked(dbPath, parsed.bytes, parsed.type);
      return JSON.stringify(attachment);
    } catch {
      return null;
    }
  }

  return null;
}

async function saveUnchecked(dbPath: string, bytes: Buffer, type: string) {
  const dir = getAttachmentsDir(dbPath)!;
  const hash = createHash('sha256').update(bytes).digest('hex');
  const rel = `${hash.slice(0, 2)}/${hash}.${EXTENSIONS[type]}`;
  const full = path.join(dir, rel);
  if (!(await fs.pathExists(full))) {
    await fs.ensureDir(path.dirname(full));
    await fs.writeFile(full, bytes);
  }
  return ATTACHMENT_URL_PREFIX + rel;
}

/**
 * One-time move of attachments stored inside the database out to files.
 * Safe to run on every open: rows already moved are skipped.
 */
export async function moveInlineAttachments(
  db: DatabaseCore,
  schemaMap: SchemaMap,
  dryRun = false
) {
  const dbPath = db.dbPath;
  if (!getAttachmentsDir(dbPath) || !db.knex) {
    return 0;
  }

  const knex = db.knex;
  let moved = 0;

  for (const schema of Object.values(schemaMap)) {
    if (!schema || schema.isAbstract) {
      continue;
    }

    const fields = schema.fields.filter(
      (f) =>
        f.fieldtype === FieldTypeEnum.AttachImage ||
        f.fieldtype === FieldTypeEnum.Attachment
    );
    if (!fields.length) {
      continue;
    }

    for (const field of fields) {
      if (schema.isSingle) {
        const rows = (await knex('SingleValue')
          .select('name', 'value')
          .where({ parent: schema.name, fieldname: field.fieldname })
          .andWhere('value', 'like', '%data:%')) as {
          name: string;
          value: string;
        }[];

        for (const row of rows) {
          if (dryRun) {
            moved += 1;
            continue;
          }

          const value = await moveValue(dbPath, row.value);
          if (value) {
            await knex('SingleValue')
              .where({ name: row.name })
              .update({ value });
            moved += 1;
          }
        }
        continue;
      }

      let rows: Record<string, string>[] = [];
      try {
        rows = (await knex(schema.name)
          .select('name', field.fieldname)
          .where(field.fieldname, 'like', '%data:%')) as Record<
          string,
          string
        >[];
      } catch {
        continue; // table or column not created yet
      }

      for (const row of rows) {
        if (dryRun) {
          moved += 1;
          continue;
        }

        const value = await moveValue(dbPath, row[field.fieldname]);
        if (value) {
          await knex(schema.name)
            .where({ name: row.name })
            .update({ [field.fieldname]: value });
          moved += 1;
        }
      }
    }
  }

  return moved;
}
