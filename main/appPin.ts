/**
 * PIN lock for the app window: after some minutes without use, when the
 * computer sleeps or its screen locks, and when the app opens, a PIN screen
 * covers the app until the right PIN is typed.
 *
 * Only a salted scrypt hash of the PIN is stored. After 5 wrong tries the
 * PIN screen waits 30 seconds before accepting another try.
 */
import { powerMonitor, systemPreferences } from 'electron';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import fs from 'fs';
import path from 'path';
import config from 'utils/config';
import { getDataRoot } from './shopStorage';
import { IPC_CHANNELS } from 'utils/messages';
import type { Main } from '../main';

const MAX_TRIES = 5;
const WAIT_MS = 30_000;
const DEFAULT_MINUTES = 5;

let wrongTries = 0;
let waitUntil = 0;

interface StoredPin {
  salt: string;
  hash: string;
  length?: number;
  /** Hash of the one-time recovery code shown when the PIN was set. */
  recoveryHash?: string;
}

function hashPin(pin: string, salt: string) {
  return scryptSync(pin, salt, 32).toString('hex');
}

function isValidPin(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{4,6}$/.test(pin);
}

export function getPinSettings() {
  const stored = config.get('appPin') as StoredPin | undefined;
  return {
    enabled: !!stored?.hash,
    length: stored?.length ?? 4,
    hasRecoveryCode: !!stored?.recoveryHash,
    canUseTouchId: canUseTouchId(),
    minutes: config.get('autoLockMinutes') ?? 5,
  };
}

export function checkPin(pin: string) {
  const now = Date.now();
  if (now < waitUntil) {
    return { ok: false, waitSeconds: Math.ceil((waitUntil - now) / 1000) };
  }

  const stored = config.get('appPin') as StoredPin | undefined;
  if (!stored?.hash) {
    return { ok: true, waitSeconds: 0 };
  }

  const given = Buffer.from(hashPin(String(pin), stored.salt), 'hex');
  const ok = timingSafeEqual(given, Buffer.from(stored.hash, 'hex'));
  if (ok) {
    wrongTries = 0;
    return { ok: true, waitSeconds: 0 };
  }

  wrongTries += 1;
  if (wrongTries >= MAX_TRIES) {
    wrongTries = 0;
    waitUntil = now + WAIT_MS;
    return { ok: false, waitSeconds: WAIT_MS / 1000 };
  }

  return { ok: false, waitSeconds: 0 };
}

/** Sets, changes (current needed) or removes (next = null) the PIN. */
export function setPin(
  current: string | null,
  next: string | null,
  minutes: number | null
) {
  let recoveryCode: string | null = null;
  const { enabled } = getPinSettings();
  if (enabled && !checkPin(current ?? '').ok) {
    return { ok: false, reason: 'wrong-pin' };
  }

  if (next !== null && !isValidPin(next)) {
    return { ok: false, reason: 'bad-pin' };
  }

  if (next === null) {
    clearPin();
  } else {
    const salt = randomBytes(16).toString('hex');
    recoveryCode = makeRecoveryCode();
    writeRecoveryFiles(recoveryCode);
    config.set('appPin', {
      salt,
      hash: hashPin(next, salt),
      length: next.length,
      recoveryHash: hashPin(normalizeCode(recoveryCode), salt),
    });
  }

  if (minutes !== null) {
    config.set('autoLockMinutes', Math.max(1, Math.min(60, minutes)));
  } else if (!config.get('autoLockMinutes')) {
    config.set('autoLockMinutes', DEFAULT_MINUTES);
  }

  return { ok: true, reason: null, recoveryCode };
}

const RECOVERY_FILE = 'Kadai360 PIN recovery code.txt';

/** Where the recovery code file is kept: the app's data folder, plus the
 * outside-copy folder (pendrive / Google Drive) when one is chosen. */
function getRecoveryFilePaths() {
  const paths = [path.join(getDataRoot(), RECOVERY_FILE)];
  const outside = config.get('backupCopyFolder');
  if (outside && fs.existsSync(outside)) {
    paths.push(path.join(outside, 'Kadai360 Backups', RECOVERY_FILE));
  }

  return paths;
}

function writeRecoveryFiles(code: string) {
  const text = [
    'Kadai360 - PIN recovery code',
    `Saved: ${new Date().toLocaleString()}`,
    '',
    `Recovery code: ${code}`,
    '',
    'If you forget your PIN: open Kadai360, press "Forgot PIN?" on the PIN',
    'screen and type this code. This code stops working when the PIN changes.',
    '',
  ].join('\n');

  for (const file of getRecoveryFilePaths()) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text, { mode: 0o600 });
    } catch {
      // A missing pendrive must not stop the PIN from being saved.
    }
  }
}

function clearPin() {
  config.delete('appPin');
  for (const file of getRecoveryFilePaths()) {
    try {
      fs.rmSync(file, { force: true });
    } catch {
      // ignore
    }
  }
}

/** 12 digits, shown as 4-4-4, easy to write down and type. */
function makeRecoveryCode() {
  const digits = Array.from(randomBytes(12), (b) => String(b % 10)).join('');
  return `${digits.slice(0, 4)}-${digits.slice(4, 8)}-${digits.slice(8)}`;
}

function normalizeCode(code: string) {
  return String(code).replace(/\D/g, '');
}

function canUseTouchId() {
  try {
    return (
      process.platform === 'darwin' && systemPreferences.canPromptTouchID()
    );
  } catch {
    return false;
  }
}

/** Forgot PIN: the recovery code removes the PIN. Same wait rule as PINs. */
export function resetPinWithCode(code: string) {
  const now = Date.now();
  if (now < waitUntil) {
    return { ok: false, waitSeconds: Math.ceil((waitUntil - now) / 1000) };
  }

  const stored = config.get('appPin') as StoredPin | undefined;
  if (!stored?.hash) {
    return { ok: true, waitSeconds: 0 };
  }

  const ok =
    !!stored.recoveryHash &&
    timingSafeEqual(
      Buffer.from(hashPin(normalizeCode(code), stored.salt), 'hex'),
      Buffer.from(stored.recoveryHash, 'hex')
    );

  if (ok) {
    wrongTries = 0;
    clearPin();
    return { ok: true, waitSeconds: 0 };
  }

  wrongTries += 1;
  if (wrongTries >= MAX_TRIES) {
    wrongTries = 0;
    waitUntil = now + WAIT_MS;
    return { ok: false, waitSeconds: WAIT_MS / 1000 };
  }

  return { ok: false, waitSeconds: 0 };
}

/** Forgot PIN on a Mac with Touch ID: the owner's fingerprint removes it. */
export async function resetPinWithTouchId() {
  if (!canUseTouchId()) {
    return { ok: false };
  }

  try {
    await systemPreferences.promptTouchID('remove the Kadai360 PIN');
  } catch {
    return { ok: false };
  }

  clearPin();
  return { ok: true };
}

export function setPinMinutes(minutes: number) {
  config.set(
    'autoLockMinutes',
    Math.max(1, Math.min(60, Number(minutes) || 5))
  );
}

/** Lock the app when the computer sleeps or its screen is locked. */
export function registerPinLockEvents(main: Main) {
  const lock = () => {
    if (getPinSettings().enabled) {
      main.mainWindow?.webContents.send(IPC_CHANNELS.LOCK_APP);
    }
  };

  powerMonitor.on('suspend', lock);
  powerMonitor.on('lock-screen', lock);
}
