/**
 * Safe storage for shop files.
 *
 * Every shop lives in the app's own data folder (not Documents), one folder
 * per shop:
 *
 *   <userData>/shops/<shop-folder>/shop.db
 *   <userData>/backups/<shop-folder>/...
 *   <userData>/trash/<shop-folder>__<time>/   (deleted shops, kept 30 days)
 *
 * Shop files are never written to or deleted outside this folder. Files the
 * owner brings from elsewhere are copied in, and the original is left alone.
 */
import BetterSQLite3 from 'better-sqlite3';
import { isEncryptedFile, moveShopKey } from '../backend/database/cipher';
import { app, shell } from 'electron';
import type { ConfigFile } from 'fyo/core/types';
import fs from 'fs-extra';
import path from 'path';
import config from 'utils/config';

const SHOP_DB_NAME = 'shop.db';
const TRASH_KEEP_DAYS = 30;
const SQLITE_SIDE_FILES = ['-wal', '-shm', '-journal'];

export function getDataRoot() {
  return app.getPath('userData');
}

export function getShopsRoot() {
  return path.join(getDataRoot(), 'shops');
}

export function getTrashRoot() {
  return path.join(getDataRoot(), 'trash');
}

export function isInsideShopsRoot(filePath: string) {
  const rel = path.relative(getShopsRoot(), path.resolve(filePath));
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

async function ensurePrivateDir(dir: string) {
  await fs.ensureDir(dir);
  if (process.platform !== 'win32') {
    // Only the computer user who owns the data can read it.
    await fs.chmod(dir, 0o700).catch(() => undefined);
  }
}

function slugify(name: string) {
  const slug = name
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '-')
    .slice(0, 40);

  return slug || 'shop';
}

function randomId() {
  return Math.random().toString(36).slice(2, 8);
}

/** Creates an empty folder for a new shop and returns its db path. */
export async function getNewShopPath(companyName: string) {
  await ensurePrivateDir(getDataRoot());
  await ensurePrivateDir(getShopsRoot());

  let folder = '';
  do {
    folder = path.join(getShopsRoot(), `${slugify(companyName)}-${randomId()}`);
  } while (await fs.pathExists(folder));

  await ensurePrivateDir(folder);
  await ensurePrivateDir(path.join(folder, 'attachments'));
  return path.join(folder, SHOP_DB_NAME);
}

/**
 * Copies a shop file into safe storage using SQLite's online backup (safe
 * even if the file has pending WAL changes), then checks the copy.
 */
export async function copyShopIntoStorage(srcPath: string, name: string) {
  const destPath = await getNewShopPath(name);

  // A password-locked file can't be read yet; copy its bytes as they are.
  // The password is asked for when the shop is opened.
  if (isEncryptedFile(srcPath)) {
    await fs.copy(srcPath, destPath);
    if (await fs.pathExists(`${srcPath}-wal`)) {
      await fs.copy(`${srcPath}-wal`, `${destPath}-wal`);
    }
    return destPath;
  }

  const src = new BetterSQLite3(srcPath, { fileMustExist: true });
  try {
    await src.backup(destPath);
  } finally {
    src.close();
  }

  const problem = checkShopFile(destPath, srcPath);
  if (problem) {
    await fs.remove(path.dirname(destPath));
    throw new Error(problem);
  }

  return destPath;
}

/** Returns a reason if the file is damaged or differs from `comparePath`. */
export function checkShopFile(dbPath: string, comparePath?: string) {
  const db = new BetterSQLite3(dbPath, { readonly: true, fileMustExist: true });
  try {
    const result = db.pragma('quick_check', { simple: true }) as string;
    if (result !== 'ok') {
      return `Integrity check failed: ${result}`;
    }

    if (!comparePath) {
      return null;
    }

    const counts = getRowCounts(db);
    const other = new BetterSQLite3(comparePath, {
      readonly: true,
      fileMustExist: true,
    });

    try {
      const otherCounts = getRowCounts(other);
      for (const [table, count] of Object.entries(otherCounts)) {
        if (counts[table] !== count) {
          return `Row count differs for ${table}`;
        }
      }
    } finally {
      other.close();
    }

    return null;
  } finally {
    db.close();
  }
}

function getRowCounts(db: BetterSQLite3.Database) {
  const tables = db
    .prepare(
      "select name from sqlite_master where type = 'table' and name not like 'sqlite_%'"
    )
    .all() as { name: string }[];

  const counts: Record<string, number> = {};
  for (const { name } of tables) {
    const row = db.prepare(`select count(*) as c from "${name}"`).get() as {
      c: number;
    };
    counts[name] = row.c;
  }

  return counts;
}

async function renameWithSideFiles(from: string, to: string) {
  await fs.rename(from, to);
  for (const suffix of SQLITE_SIDE_FILES) {
    if (await fs.pathExists(from + suffix)) {
      await fs.rename(from + suffix, to + suffix);
    }
  }
}

/**
 * Moves every known shop that still lives outside safe storage (for example
 * in Documents) into it. Originals are renamed, never deleted, so they stay
 * recoverable but no longer show up as a separate shop.
 *
 * Returns the number of shops moved.
 */
export async function moveExistingShopsIntoStorage() {
  const files = config.get('files', []);
  const lastSelected = config.get('lastSelectedFilePath', null);
  let moved = 0;
  let changed = false;

  for (const file of files) {
    if (!file.dbPath || file.dbPath === ':memory:') {
      continue;
    }

    if (isInsideShopsRoot(file.dbPath)) {
      continue;
    }

    if (!(await fs.pathExists(file.dbPath))) {
      continue;
    }

    try {
      const oldPath = file.dbPath;
      const newPath = await copyShopIntoStorage(
        oldPath,
        file.companyName || 'shop'
      );

      const parsed = path.parse(oldPath);
      let movedPath = path.join(
        parsed.dir,
        `${parsed.name}.moved-to-Kadai360${parsed.ext || '.db'}`
      );
      if (await fs.pathExists(movedPath)) {
        movedPath = movedPath.replace(
          /\.moved-to-Kadai360/,
          `.moved-to-Kadai360-${Date.now()}`
        );
      }
      await renameWithSideFiles(oldPath, movedPath);

      file.dbPath = newPath;
      if (lastSelected === oldPath) {
        config.set('lastSelectedFilePath', newPath);
      }

      moved += 1;
      changed = true;
    } catch (error) {
      // Leave this shop where it is; it keeps working from the old place.
      console.error('Could not move shop into safe storage', file, error);
    }
  }

  if (changed) {
    config.set('files', files);
    config.set('shopsMovedCount', (config.get('shopsMovedCount') ?? 0) + moved);
  }

  return moved;
}

const DELETED_INFO = 'deleted.json';

interface DeletedInfo {
  companyName: string;
  id: string;
  openCount: number;
  deletedAt: string;
}

export interface DeletedShop extends DeletedInfo {
  folder: string;
  daysLeft: number;
}

/**
 * Soft delete: the shop disappears from the list but its whole folder is
 * kept in <data>/trash for 30 days and can be restored. After 30 days it is
 * moved to the computer's own Trash / Recycle Bin (not erased).
 *
 * Shops outside safe storage are only removed from the list; their file is
 * never touched.
 */
export async function moveShopToTrash(dbPath: string) {
  const all = config.get('files', []);
  const entry = all.find((f) => f.dbPath === dbPath);
  config.set(
    'files',
    all.filter((f) => f.dbPath !== dbPath)
  );
  if (config.get('lastSelectedFilePath', null) === dbPath) {
    config.set('lastSelectedFilePath', null);
  }

  if (!isInsideShopsRoot(dbPath)) {
    return;
  }

  const folder = path.dirname(dbPath);
  await ensurePrivateDir(getTrashRoot());
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = path.join(getTrashRoot(), `${path.basename(folder)}__${stamp}`);
  await fs.move(folder, dest);

  const info: DeletedInfo = {
    companyName: entry?.companyName ?? path.basename(folder),
    id: entry?.id ?? '',
    openCount: entry?.openCount ?? 0,
    deletedAt: new Date().toISOString(),
  };
  await fs.writeJson(path.join(dest, DELETED_INFO), info);

  await emptyOldTrash();
}

async function readDeletedInfo(full: string): Promise<DeletedInfo> {
  try {
    return (await fs.readJson(path.join(full, DELETED_INFO))) as DeletedInfo;
  } catch {
    const { mtime } = await fs.stat(full);
    return {
      companyName: path.basename(full).split('__')[0],
      id: '',
      openCount: 0,
      deletedAt: mtime.toISOString(),
    };
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Shops deleted in the last 30 days, newest first. */
export async function getDeletedShops(): Promise<DeletedShop[]> {
  const root = getTrashRoot();
  if (!(await fs.pathExists(root))) {
    return [];
  }

  const list: DeletedShop[] = [];
  for (const name of await fs.readdir(root)) {
    const full = path.join(root, name);
    if (!(await fs.stat(full)).isDirectory()) {
      continue;
    }

    const info = await readDeletedInfo(full);
    const age = Date.now() - Date.parse(info.deletedAt);
    list.push({
      ...info,
      folder: name,
      daysLeft: Math.max(0, Math.ceil(TRASH_KEEP_DAYS - age / DAY_MS)),
    });
  }

  return list.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

/** Brings a soft-deleted shop back into the shop list. */
export async function restoreDeletedShop(folderName: string) {
  const full = path.join(getTrashRoot(), path.basename(folderName));
  const info = await readDeletedInfo(full);
  const shopName = path.basename(folderName).split('__')[0];

  let dest = path.join(getShopsRoot(), shopName);
  if (await fs.pathExists(dest)) {
    dest = `${dest}-${randomId()}`;
  }

  await fs.remove(path.join(full, DELETED_INFO));
  await ensurePrivateDir(getShopsRoot());
  await fs.move(full, dest);

  const dbPath = path.join(dest, SHOP_DB_NAME);
  moveShopKey(path.join(full, SHOP_DB_NAME), dbPath);
  const files = config.get('files', []);
  files.push({
    id: info.id || randomId(),
    companyName: info.companyName,
    dbPath,
    openCount: info.openCount,
  });
  config.set('files', files);
  return dbPath;
}

/** After 30 days, deleted shops go to the computer's Trash / Recycle Bin. */
export async function emptyOldTrash() {
  const root = getTrashRoot();
  if (!(await fs.pathExists(root))) {
    return;
  }

  for (const name of await fs.readdir(root)) {
    const full = path.join(root, name);
    const info = await readDeletedInfo(full);
    if (Date.now() - Date.parse(info.deletedAt) < TRASH_KEEP_DAYS * DAY_MS) {
      continue;
    }

    try {
      await shell.trashItem(full);
    } catch {
      // Leave it in place rather than erase it if the system Trash fails.
    }
  }
}

/** Returns and clears the "shops were moved" notice count. */
export function takeShopsMovedNotice() {
  const count = config.get('shopsMovedCount') ?? 0;
  if (count) {
    config.delete('shopsMovedCount');
  }
  return count;
}
