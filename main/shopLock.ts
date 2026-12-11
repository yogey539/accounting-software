/**
 * Password lock for shops: turning it on/off, changing it, unlocking a shop
 * when it opens, and optionally remembering the password on this computer.
 *
 * A remembered password is encrypted with the operating system's keychain
 * (Electron safeStorage), so it only works for this computer user. A copied
 * shop file still needs the password.
 */
import { safeStorage } from 'electron';
import path from 'path';
import config from 'utils/config';
import {
  changeFileKey,
  getShopKey,
  isEncryptedFile,
  setShopKey,
  testKey,
} from '../backend/database/cipher';
import databaseManager from '../backend/database/manager';
import { backupShop, getAllBackupFiles, refreshBackupMeta } from './shopBackup';

type Remembered = Record<string, string>;

function rememberKey(dbPath: string) {
  return path.basename(path.dirname(dbPath));
}

function getRemembered(dbPath: string): string | null {
  const all = (config.get('shopPasswords') ?? {}) as Remembered;
  const stored = all[rememberKey(dbPath)];
  if (!stored || !safeStorage.isEncryptionAvailable()) {
    return null;
  }

  try {
    return safeStorage.decryptString(Buffer.from(stored, 'base64'));
  } catch {
    return null;
  }
}

function setRemembered(dbPath: string, password: string | null) {
  const all = { ...((config.get('shopPasswords') ?? {}) as Remembered) };
  const key = rememberKey(dbPath);
  if (password && safeStorage.isEncryptionAvailable()) {
    all[key] = safeStorage.encryptString(password).toString('base64');
  } else {
    delete all[key];
  }
  config.set('shopPasswords', all);
}

export interface LockState {
  locked: boolean; // password lock is on for this shop
  needsPassword: boolean; // must ask the password before opening
  remembered: boolean;
}

export function getLockState(dbPath: string): LockState {
  if (!dbPath || dbPath === ':memory:' || !isEncryptedFile(dbPath)) {
    return { locked: false, needsPassword: false, remembered: false };
  }

  const known = getShopKey(dbPath);
  if (known && testKey(dbPath, known)) {
    return {
      locked: true,
      needsPassword: false,
      remembered: !!getRemembered(dbPath),
    };
  }

  const remembered = getRemembered(dbPath);
  if (remembered && testKey(dbPath, remembered)) {
    setShopKey(dbPath, remembered);
    return { locked: true, needsPassword: false, remembered: true };
  }

  return { locked: true, needsPassword: true, remembered: false };
}

export function unlockShop(
  dbPath: string,
  password: string,
  remember: boolean
) {
  if (!testKey(dbPath, password)) {
    return false;
  }

  setShopKey(dbPath, password);
  setRemembered(dbPath, remember ? password : null);
  return true;
}

/**
 * Turns the lock on (current = null), changes it, or turns it off
 * (next = null). Saves a "before a change" backup first, and re-locks all
 * existing backups with the new password so no old copy stays readable.
 *
 * The caller reloads the window afterwards to reopen the shop.
 */
export async function setShopPassword(
  dbPath: string,
  current: string | null,
  next: string | null,
  remember: boolean
) {
  const isLocked = isEncryptedFile(dbPath);
  if (isLocked && (!current || !testKey(dbPath, current))) {
    return { ok: false, reason: 'wrong-password' as const, skipped: 0 };
  }

  const oldPassword = isLocked ? current : null;
  setShopKey(dbPath, oldPassword);
  await backupShop(dbPath, 'before-change');

  if (databaseManager.db?.dbPath === dbPath) {
    await databaseManager.db.close();
    delete databaseManager.db;
  }

  changeFileKey(dbPath, oldPassword, next);
  setShopKey(dbPath, next);
  setRemembered(dbPath, next && remember ? next : null);

  let skipped = 0;
  for (const file of await getAllBackupFiles(dbPath)) {
    let fileKey: string | null | undefined;
    if (oldPassword && testKey(file, oldPassword)) {
      fileKey = oldPassword;
    } else if (testKey(file, null)) {
      fileKey = null;
    } else if (next && testKey(file, next)) {
      continue; // already right
    }

    if (fileKey === undefined) {
      skipped += 1; // made with some older password
      continue;
    }

    try {
      changeFileKey(file, fileKey, next);
      await refreshBackupMeta(file);
    } catch {
      skipped += 1;
    }
  }

  return { ok: true, reason: null, skipped };
}
