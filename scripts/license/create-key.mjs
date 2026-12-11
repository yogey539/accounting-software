#!/usr/bin/env node
/**
 * Kadai360 activation key maker. Run on YOUR computer only.
 *
 *   First time (makes your secret signing key):
 *     node scripts/license/create-key.mjs --init
 *
 *   Make a key for a customer:
 *     node scripts/license/create-key.mjs --name "Sri Murugan Stores" --days 365 --device 1A2B-3C4D-5E6F
 *     node scripts/license/create-key.mjs --name "Sri Murugan Stores" --until 2027-12-31 --device 1A2B-3C4D-5E6F
 *
 *   --device is the Device ID the customer sees on the activation screen.
 *   Leave it out to make a key that works on any computer (not recommended).
 *
 * The secret key lives in ~/.kadai360/license-private.pem. Never share it and
 * never put it in the code folder: anyone with it can make keys. Keep a
 * backup copy (pendrive), because without it you cannot make new keys.
 */
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

const dir = path.join(os.homedir(), '.kadai360');
const privatePath = path.join(dir, 'license-private.pem');
const publicPath = path.join(dir, 'license-public.pem');

const args = process.argv.slice(2);
const get = (name) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};

if (args.includes('--init')) {
  if (fs.existsSync(privatePath)) {
    console.error(`A signing key already exists at ${privatePath}.`);
    console.error('Making a new one would stop all old keys from working.');
    process.exit(1);
  }

  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(
    privatePath,
    privateKey.export({ type: 'pkcs8', format: 'pem' }),
    { mode: 0o600 }
  );
  const pub = publicKey.export({ type: 'spki', format: 'pem' });
  fs.writeFileSync(publicPath, pub);
  console.log(`Secret signing key saved: ${privatePath}`);
  console.log('Put this public key in main/activation.ts (PUBLIC_KEY):\n');
  console.log(pub);
  process.exit(0);
}

const name = get('name');
const days = get('days');
const until = get('until');
const device = get('device');

if (!name || (!days && !until)) {
  console.error(
    'Usage: node scripts/license/create-key.mjs --name "Shop name" (--days 365 | --until 2027-12-31) [--device XXXX-XXXX-XXXX]'
  );
  process.exit(1);
}

if (!fs.existsSync(privatePath)) {
  console.error(`No signing key at ${privatePath}. Run with --init first.`);
  process.exit(1);
}

let expires;
if (until) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) {
    console.error('--until must look like 2027-12-31');
    process.exit(1);
  }
  expires = until;
} else {
  const d = new Date();
  d.setDate(d.getDate() + Number(days));
  expires = d.toISOString().slice(0, 10);
}

const payload = {
  n: name,
  e: expires,
  i: new Date().toISOString().slice(0, 10),
  d: device ? device.toUpperCase().trim() : null,
};

const data = Buffer.from(JSON.stringify(payload));
const privateKey = crypto.createPrivateKey(fs.readFileSync(privatePath));
const signature = crypto.sign(null, data, privateKey);
const key = `K360-${data.toString('base64url')}.${signature.toString(
  'base64url'
)}`;

console.log(`Shop:     ${name}`);
console.log(`Valid to: ${expires}`);
console.log(`Device:   ${payload.d ?? 'any computer'}`);
console.log('\nActivation key (send this whole line to the customer):\n');
console.log(key);
