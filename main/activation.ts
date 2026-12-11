/**
 * Activation key check. Works fully offline.
 *
 * A key is "K360-<payload>.<signature>". The payload (name, expiry date,
 * issue date, optional Device ID) is signed with the owner's secret Ed25519
 * key (scripts/license/create-key.mjs); the app only holds the public key
 * below, so it can check keys but nobody can make new ones from the app.
 */
import { execSync } from 'child_process';
import { createHash, createPublicKey, verify } from 'crypto';
import os from 'os';
import config from 'utils/config';

const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAcpyMnbPCqFHQD4Dh+oLQgI/WHqiYG/kzdB8tEnFl9iY=
-----END PUBLIC KEY-----`;

/** Days before expiry when the app starts reminding. */
const REMIND_DAYS = 7;
const DAY_MS = 86_400_000;

export type ActivationStatus =
  | 'active'
  | 'missing'
  | 'invalid'
  | 'expired'
  | 'wrong-device';

export interface ActivationState {
  status: ActivationStatus;
  deviceId: string;
  name: string;
  expiresOn: string;
  daysLeft: number;
  remind: boolean;
}

interface KeyPayload {
  n: string;
  e: string;
  i: string;
  d: string | null;
}

let cachedDeviceId = '';

/** A short ID for this computer, stable across restarts and app updates. */
export function getDeviceId() {
  if (cachedDeviceId) {
    return cachedDeviceId;
  }

  let raw = '';
  try {
    if (process.platform === 'darwin') {
      const out = execSync('ioreg -rd1 -c IOPlatformExpertDevice', {
        encoding: 'utf8',
      });
      raw = /"IOPlatformUUID" = "([^"]+)"/.exec(out)?.[1] ?? '';
    } else if (process.platform === 'win32') {
      const out = execSync(
        'reg query HKLM\\SOFTWARE\\Microsoft\\Cryptography /v MachineGuid',
        { encoding: 'utf8' }
      );
      raw = /MachineGuid\s+REG_SZ\s+(\S+)/.exec(out)?.[1] ?? '';
    } else {
      raw = execSync('cat /etc/machine-id', { encoding: 'utf8' }).trim();
    }
  } catch {
    raw = '';
  }

  if (!raw) {
    raw = `${os.hostname()}|${os.userInfo().username}|${os.cpus()[0]?.model}`;
  }

  const hex = createHash('sha256')
    .update(`kadai360:${raw}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
  cachedDeviceId = `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8)}`;
  return cachedDeviceId;
}

function readKey(key: string): KeyPayload | null {
  const match = /^K360-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(
    key.replace(/\s+/g, '')
  );
  if (!match) {
    return null;
  }

  const data = Buffer.from(match[1], 'base64url');
  const signature = Buffer.from(match[2], 'base64url');
  try {
    const ok = verify(null, data, createPublicKey(PUBLIC_KEY), signature);
    if (!ok) {
      return null;
    }

    const payload = JSON.parse(data.toString('utf8')) as KeyPayload;
    if (!payload.n || !/^\d{4}-\d{2}-\d{2}$/.test(payload.e)) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

/**
 * "Today" for expiry checks. Never goes backwards, so setting the computer's
 * clock to an old date does not bring an expired key back to life.
 */
function getToday() {
  const now = Date.now();
  const lastSeen = (config.get('activationLastSeen') as number) ?? 0;
  const today = Math.max(now, lastSeen);
  if (now > lastSeen) {
    config.set('activationLastSeen', now);
  }

  return today;
}

function checkKey(key: string | undefined): ActivationState {
  const deviceId = getDeviceId();
  const state: ActivationState = {
    status: 'missing',
    deviceId,
    name: '',
    expiresOn: '',
    daysLeft: 0,
    remind: false,
  };

  if (!key) {
    return state;
  }

  const payload = readKey(key);
  if (!payload) {
    return { ...state, status: 'invalid' };
  }

  state.name = payload.n;
  state.expiresOn = payload.e;
  if (payload.d && payload.d !== deviceId) {
    return { ...state, status: 'wrong-device' };
  }

  // The key works through the whole expiry day.
  const endOfDay = Date.parse(`${payload.e}T23:59:59`);
  const daysLeft = Math.ceil((endOfDay - getToday()) / DAY_MS);
  if (daysLeft <= 0) {
    return { ...state, status: 'expired', daysLeft: 0 };
  }

  return {
    ...state,
    status: 'active',
    daysLeft,
    remind: daysLeft <= REMIND_DAYS,
  };
}

export function getActivation(): ActivationState {
  return checkKey(config.get('activationKey'));
}

/** Saves the key only when it is valid for this computer and not expired. */
export function activate(key: string): ActivationState {
  const state = checkKey(key);
  if (state.status === 'active') {
    config.set('activationKey', key.replace(/\s+/g, ''));
  }

  return state;
}
