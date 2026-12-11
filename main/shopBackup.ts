/**
 * Automatic and manual backups of shop files, and restoring them.
 *
 *   <data>/backups/<shop>/daily/2026-12-11.kadai         last 7
 *   <data>/backups/<shop>/weekly/2026-12-06.kadai        last 4 (Sundays)
 *   <data>/backups/<shop>/monthly/2026-12.kadai          last 12
 *   <data>/backups/<shop>/before-change/<time>.kadai     last 10
 *   <data>/backups/<shop>/manual/<time>.kadai            all
 *
 * Each backup is a complete SQLite copy made with the online backup API, is
 * checked after it is written, and has a <file>.json next to it holding its
 * SHA-256 fingerprint. An optional "outside copy" folder (pendrive, Google
 * Drive folder) gets a copy of every daily and manual backup.
 */
import {
  changeFileKey,
  copyShopFile,
  copyShopFileSync,
  getShopKey,
  openShopFile,
} from '../backend/database/cipher';
import { app } from 'electron';
import { createHash } from 'crypto';
import fs from 'fs-extra';
import path from 'path';
import config from 'utils/config';
import { getShopsRoot, isInsideShopsRoot } from './shopStorage';

export type BackupKind =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'before-change'
  | 'manual';

const KEEP: Record<BackupKind, number> = {
  daily: 7,
  weekly: 4,
  monthly: 12,
  'before-change': 10,
  manual: Infinity,
};

const OUTSIDE_KEEP = 14;
const OUTSIDE_FOLDER_NAME = 'Kadai360 Backups';
const KINDS: BackupKind[] = [
  'manual',
  'daily',
  'weekly',
  'monthly',
  'before-change',
];

export interface BackupInfo {
  kind: BackupKind;
  file: string;
  createdAt: string;
  size: number;
  sha256?: string;
}

interface BackupMeta {
  createdAt: string;
  sha256: string;
  size: number;
  companyName?: string;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function localDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function localStamp(d = new Date()) {
  return `${localDate(d)}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(
    d.getSeconds()
  )}`;
}

/** Folder name that identifies a shop's backups. */
export function getShopFolderKey(dbPath: string) {
  if (isInsideShopsRoot(dbPath)) {
    return path.basename(path.dirname(dbPath));
  }

  return path.parse(dbPath).name.replace(/\.books$/, '');
}

export function getShopBackupRoot(dbPath: string) {
  return path.join(
    path.dirname(getShopsRoot()),
    'backups',
    getShopFolderKey(dbPath)
  );
}

async function sha256(filePath: string) {
  const hash = createHash('sha256');
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(filePath)
      .on('data', (chunk) => hash.update(chunk))
      .on('end', () => resolve())
      .on('error', reject);
  });
  return hash.digest('hex');
}

/**
 * Backups are single, self-contained files: switch the copy out of WAL mode
 * so no -wal / -shm side files are left next to it.
 */
function makeStandalone(filePath: string, password: string | null) {
  const db = openShopFile(filePath, { fileMustExist: true }, password);
  try {
    db.pragma('journal_mode = DELETE');
  } finally {
    db.close();
  }
}

function quickCheck(filePath: string, password: string | null) {
  try {
    const db = openShopFile(
      filePath,
      { readonly: true, fileMustExist: true },
      password
    );
    try {
      return db.pragma('quick_check', { simple: true }) === 'ok';
    } finally {
      db.close();
    }
  } catch {
    return false;
  }
}

async function writeMeta(file: string, companyName?: string) {
  const { size } = await fs.stat(file);
  const meta: BackupMeta = {
    createdAt: new Date().toISOString(),
    sha256: await sha256(file),
    size,
    companyName,
  };
  await fs.writeJson(`${file}.json`, meta);
  return meta;
}

function getCompanyName(dbPath: string) {
  return config.get('files', []).find((f) => f.dbPath === dbPath)?.companyName;
}

/** Makes a checked copy of `dbPath` at `dest`. Throws if the copy is bad. */
async function makeCopy(dbPath: string, dest: string) {
  await fs.ensureDir(path.dirname(dest));
  const tmp = `${dest}.part`;
  await fs.remove(tmp);

  // A locked shop stays locked in its copy (see backend/database/cipher.ts).
  const password = getShopKey(dbPath);
  await copyShopFile(dbPath, tmp);

  makeStandalone(tmp, password);
  if (!quickCheck(tmp, password)) {
    await fs.remove(tmp);
    throw new Error('The backup copy failed its check.');
  }

  await fs.move(tmp, dest, { overwrite: true });
  await writeMeta(dest, getCompanyName(dbPath));
}

/**
 * Attachment files never change (they are named by their content), so a
 * backup only needs to copy the ones it does not have yet. All backups of a
 * shop share one attachments store: <data>/backups/<shop>/attachments.
 */
async function syncFiles(src: string, dest: string) {
  if (!(await fs.pathExists(src))) {
    return;
  }

  for (const entry of await fs.readdir(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await syncFiles(from, to);
    } else if (!entry.name.endsWith('.part') && !(await fs.pathExists(to))) {
      await fs.ensureDir(dest);
      await fs.copy(from, to);
    }
  }
}

function syncFilesSync(src: string, dest: string) {
  if (!fs.existsSync(src)) {
    return;
  }

  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      syncFilesSync(from, to);
    } else if (!entry.name.endsWith('.part') && !fs.existsSync(to)) {
      fs.ensureDirSync(dest);
      fs.copySync(from, to);
    }
  }
}

function shopAttachments(dbPath: string) {
  return path.join(path.dirname(dbPath), 'attachments');
}

async function prune(folder: string, keep: number) {
  if (!Number.isFinite(keep) || !(await fs.pathExists(folder))) {
    return;
  }

  const files = (await fs.readdir(folder))
    .filter((f) => f.endsWith('.kadai') || f.endsWith('.db'))
    .sort()
    .reverse();

  for (const file of files.slice(keep)) {
    await fs.remove(path.join(folder, file));
    await fs.remove(path.join(folder, `${file}.json`));
  }
}

async function copyOutside(dbPath: string, file: string, kind: BackupKind) {
  const folder = config.get('backupCopyFolder');
  if (!folder) {
    return false;
  }

  try {
    if (!(await fs.pathExists(folder))) {
      return false; // pendrive not plugged in, etc.
    }

    const dest = path.join(
      folder,
      OUTSIDE_FOLDER_NAME,
      getShopFolderKey(dbPath)
    );
    await fs.ensureDir(dest);
    const name = `${kind}_${path.basename(file)}`;
    await fs.copy(file, path.join(dest, name));
    await fs.copy(`${file}.json`, path.join(dest, `${name}.json`));
    await syncFiles(
      path.join(path.dirname(path.dirname(file)), 'attachments'),
      path.join(dest, 'attachments')
    );
    await prune(dest, OUTSIDE_KEEP);

    config.set('lastOutsideCopyAt', new Date().toISOString());
    return true;
  } catch {
    return false;
  }
}

export async function backupShop(dbPath: string, kind: BackupKind) {
  const root = getShopBackupRoot(dbPath);
  const now = new Date();
  let name = `${localStamp(now)}.kadai`;
  if (kind === 'daily') {
    name = `${localDate(now)}.kadai`;
  } else if (kind === 'monthly') {
    name = `${localDate(now).slice(0, 7)}.kadai`;
  }

  const file = path.join(root, kind, name);
  await makeCopy(dbPath, file);
  if (isInsideShopsRoot(dbPath)) {
    await syncFiles(shopAttachments(dbPath), path.join(root, 'attachments'));
  }
  await prune(path.join(root, kind), KEEP[kind]);

  let copiedOutside = false;
  if (kind === 'daily' || kind === 'manual') {
    copiedOutside = await copyOutside(dbPath, file, kind);
  }

  return { file, copiedOutside };
}

/** Every backup file of a shop, outside copies included when reachable. */
export async function getAllBackupFiles(dbPath: string) {
  const roots = [getShopBackupRoot(dbPath)];
  const outside = config.get('backupCopyFolder');
  if (outside) {
    roots.push(
      path.join(outside, OUTSIDE_FOLDER_NAME, getShopFolderKey(dbPath))
    );
  }

  const files: string[] = [];
  for (const root of roots) {
    if (!(await fs.pathExists(root))) {
      continue;
    }

    for (const kind of KINDS) {
      const folder = path.join(root, kind);
      if (!(await fs.pathExists(folder))) {
        continue;
      }
      for (const name of await fs.readdir(folder)) {
        if (name.endsWith('.kadai') || name.endsWith('.db')) {
          files.push(path.join(folder, name));
        }
      }
    }

    // Outside copies are kept flat: <kind>_<name>.kadai
    for (const name of await fs.readdir(root)) {
      if (name.endsWith('.kadai') || name.endsWith('.db')) {
        files.push(path.join(root, name));
      }
    }
  }

  return files;
}

/** Rewrites a backup's fingerprint after its bytes changed. */
export async function refreshBackupMeta(file: string) {
  let meta: Partial<BackupMeta> = {};
  try {
    meta = (await fs.readJson(`${file}.json`)) as BackupMeta;
  } catch {}

  const { size } = await fs.stat(file);
  await fs.writeJson(`${file}.json`, {
    ...meta,
    createdAt: meta.createdAt ?? new Date().toISOString(),
    size,
    sha256: await sha256(file),
  });
}

/**
 * Runs when a shop is opened and when the app closes: refreshes today's
 * daily backup, and keeps the Sunday (weekly) and first-of-month (monthly)
 * copies.
 */
export async function runAutoBackup(dbPath: string) {
  if (!dbPath || dbPath === ':memory:' || !(await fs.pathExists(dbPath))) {
    return null;
  }

  const { file } = await backupShop(dbPath, 'daily');
  const root = getShopBackupRoot(dbPath);
  const now = new Date();

  const monthly = path.join(
    root,
    'monthly',
    `${localDate(now).slice(0, 7)}.kadai`
  );
  if (!(await fs.pathExists(monthly))) {
    await fs.ensureDir(path.dirname(monthly));
    await fs.copy(file, monthly);
    await fs.copy(`${file}.json`, `${monthly}.json`);
    await prune(path.dirname(monthly), KEEP.monthly);
  }

  if (now.getDay() === 0) {
    const weekly = path.join(root, 'weekly', `${localDate(now)}.kadai`);
    await fs.ensureDir(path.dirname(weekly));
    await fs.copy(file, weekly, { overwrite: true });
    await fs.copy(`${file}.json`, `${weekly}.json`, { overwrite: true });
    await prune(path.dirname(weekly), KEEP.weekly);
  }

  return file;
}

/**
 * Same as the daily backup, but synchronous so it can run while the app is
 * closing.
 */
export function runAutoBackupSync(dbPath: string) {
  try {
    if (!dbPath || dbPath === ':memory:' || !fs.existsSync(dbPath)) {
      return;
    }

    const file = path.join(
      getShopBackupRoot(dbPath),
      'daily',
      `${localDate()}.kadai`
    );
    fs.ensureDirSync(path.dirname(file));

    const password = getShopKey(dbPath);
    const tmp = `${file}.part`;
    copyShopFileSync(dbPath, tmp);
    makeStandalone(tmp, password);
    if (!quickCheck(tmp, password)) {
      fs.removeSync(tmp);
      return;
    }

    fs.moveSync(tmp, file, { overwrite: true });
    const saved = fs.readFileSync(file);
    const meta: BackupMeta = {
      createdAt: new Date().toISOString(),
      sha256: createHash('sha256').update(saved).digest('hex'),
      size: saved.length,
      companyName: getCompanyName(dbPath),
    };
    fs.writeJsonSync(`${file}.json`, meta);
    if (isInsideShopsRoot(dbPath)) {
      syncFilesSync(
        shopAttachments(dbPath),
        path.join(getShopBackupRoot(dbPath), 'attachments')
      );
    }
  } catch {
    // Never block closing the app on a backup problem.
  }
}

export async function listBackups(dbPath: string): Promise<BackupInfo[]> {
  const root = getShopBackupRoot(dbPath);
  const list: BackupInfo[] = [];

  for (const kind of KINDS) {
    const folder = path.join(root, kind);
    if (!(await fs.pathExists(folder))) {
      continue;
    }

    for (const name of await fs.readdir(folder)) {
      if (!name.endsWith('.kadai') && !name.endsWith('.db')) {
        continue;
      }

      const file = path.join(folder, name);
      let meta: Partial<BackupMeta> = {};
      try {
        meta = (await fs.readJson(`${file}.json`)) as BackupMeta;
      } catch {
        const stat = await fs.stat(file);
        meta = { createdAt: stat.mtime.toISOString(), size: stat.size };
      }

      list.push({
        kind,
        file,
        createdAt: meta.createdAt ?? new Date(0).toISOString(),
        size: meta.size ?? 0,
        sha256: meta.sha256,
      });
    }
  }

  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Replaces the shop with a backup. The current data is saved first as a
 * "before-change" backup, so a restore can itself be undone.
 * The caller must close the shop's database connection before this runs.
 */
export async function restoreBackup(dbPath: string, backupFile: string) {
  const root = getShopBackupRoot(dbPath);
  const rel = path.relative(root, path.resolve(backupFile));
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('This backup does not belong to this shop.');
  }

  try {
    const meta = (await fs.readJson(`${backupFile}.json`)) as BackupMeta;
    if (meta.sha256 && meta.sha256 !== (await sha256(backupFile))) {
      throw new Error('This backup is damaged.');
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'This backup is damaged.') {
      throw err;
    }
  }

  // Backups follow the shop's password. One made before the lock was turned
  // on may still be unlocked; it is locked again after it is restored.
  const password = getShopKey(dbPath);
  let backupPassword = password;
  if (!quickCheck(backupFile, backupPassword)) {
    backupPassword = null;
    if (!password || !quickCheck(backupFile, null)) {
      throw new Error('This backup is damaged.');
    }
  }

  await backupShop(dbPath, 'before-change');

  const tmp = `${dbPath}.restoring`;
  await fs.copy(backupFile, tmp, { overwrite: true });
  for (const suffix of ['-wal', '-shm', '-journal']) {
    await fs.remove(dbPath + suffix);
  }
  await fs.move(tmp, dbPath, { overwrite: true });
  if (password && !backupPassword) {
    changeFileKey(dbPath, null, password);
  }

  // Bring back any attachment files the restored copy links to.
  await syncFiles(path.join(root, 'attachments'), shopAttachments(dbPath));
}

export function getBackupSettings() {
  return {
    copyFolder: config.get('backupCopyFolder') ?? '',
    lastOutsideCopyAt: config.get('lastOutsideCopyAt') ?? '',
  };
}

export function setBackupCopyFolder(folder: string) {
  if (folder) {
    config.set('backupCopyFolder', folder);
  } else {
    config.delete('backupCopyFolder');
  }
}

export function getAppDataFolder() {
  return app.getPath('userData');
}
