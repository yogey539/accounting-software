/**
 * Optional password lock for shop files.
 *
 * The SQLite driver is better-sqlite3-multiple-ciphers (installed under the
 * name better-sqlite3), which encrypts the whole file. A locked shop file
 * cannot be read on another computer without the password.
 *
 * Passwords are only kept in memory here, per shop file. Every place that
 * opens a shop file goes through `openShopFile` so the key is applied.
 *
 * Note: SQLite's backup API and serialize() write UNENCRYPTED copies, so a
 * locked shop is copied as raw (still encrypted) bytes instead.
 */
import BetterSQLite3 from 'better-sqlite3';
import fs from 'fs-extra';

const keys = new Map<string, string>();
const PLAIN_HEADER = 'SQLite format 3\0';

function toHex(password: string) {
  return Buffer.from(password, 'utf-8').toString('hex');
}

export function setShopKey(dbPath: string, password: string | null) {
  if (password) {
    keys.set(dbPath, password);
  } else {
    keys.delete(dbPath);
  }
}

export function getShopKey(dbPath: string) {
  return keys.get(dbPath) ?? null;
}

export function moveShopKey(from: string, to: string) {
  const key = keys.get(from);
  if (key) {
    keys.delete(from);
    keys.set(to, key);
  }
}

/** True when the file exists and is not a plain SQLite file. */
export function isEncryptedFile(filePath: string) {
  try {
    const fd = fs.openSync(filePath, 'r');
    try {
      const buf = Buffer.alloc(16);
      const read = fs.readSync(fd, buf, 0, 16, 0);
      if (read === 0) {
        return false; // empty file: new shop
      }
      return buf.toString('latin1', 0, read) !== PLAIN_HEADER;
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return false;
  }
}

/** Applies a password to a freshly opened connection (before any query). */
export function applyKey(db: BetterSQLite3.Database, password: string | null) {
  if (password) {
    db.pragma(`hexkey='${toHex(password)}'`);
  }
}

export function openShopFile(
  filePath: string,
  options: BetterSQLite3.Options = {},
  password: string | null = getShopKey(filePath)
) {
  const db = new BetterSQLite3(filePath, options);
  try {
    applyKey(db, password);
  } catch (err) {
    db.close();
    throw err;
  }
  return db;
}

/** Checks whether `password` opens the file. */
export function testKey(filePath: string, password: string | null) {
  try {
    const db = openShopFile(
      filePath,
      { readonly: true, fileMustExist: true },
      password
    );
    try {
      db.prepare('select count(*) from sqlite_master').get();
      return true;
    } finally {
      db.close();
    }
  } catch {
    return false;
  }
}

/**
 * Changes the password of a closed file: null removes the lock, and a
 * plain file gets locked. WAL mode is switched off while the key changes.
 */
export function changeFileKey(
  filePath: string,
  oldPassword: string | null,
  newPassword: string | null
) {
  const db = openShopFile(filePath, { fileMustExist: true }, oldPassword);
  try {
    const mode = db.pragma('journal_mode', { simple: true }) as string;
    if (mode === 'wal') {
      db.pragma('journal_mode = DELETE');
    }

    db.pragma(`hexrekey='${newPassword ? toHex(newPassword) : ''}'`);

    if (mode === 'wal') {
      db.pragma('journal_mode = WAL');
    }
  } finally {
    db.close();
  }
}

/**
 * Copies a shop file to `dest`. A plain file uses SQLite's online backup; a
 * locked file has its WAL folded in and is copied byte for byte, so the copy
 * stays locked with the same password.
 */
export async function copyShopFile(dbPath: string, dest: string) {
  const password = getShopKey(dbPath);
  if (!password && !isEncryptedFile(dbPath)) {
    const src = new BetterSQLite3(dbPath, { fileMustExist: true });
    try {
      await src.backup(dest);
    } finally {
      src.close();
    }
    return;
  }

  copyShopFileSync(dbPath, dest);
}

/** Synchronous copy, usable while the app is closing. */
export function copyShopFileSync(dbPath: string, dest: string) {
  const password = getShopKey(dbPath);
  if (!password && !isEncryptedFile(dbPath)) {
    const src = new BetterSQLite3(dbPath, { fileMustExist: true });
    try {
      fs.writeFileSync(dest, src.serialize());
    } finally {
      src.close();
    }
    return;
  }

  const db = openShopFile(dbPath, { fileMustExist: true }, password);
  try {
    db.pragma('wal_checkpoint(TRUNCATE)');
  } finally {
    db.close();
  }
  // Same tick as the checkpoint: no write can happen in between.
  fs.copyFileSync(dbPath, dest);
}
