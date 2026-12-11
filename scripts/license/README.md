# Kadai360 activation keys

Keys are checked offline. Each key holds the shop name, the last valid day and
(usually) the customer's Device ID, signed with your secret key. The app can
check a key but cannot make one.

## One time: make your secret signing key

```bash
node scripts/license/create-key.mjs --init
```

This saves `~/.kadai360/license-private.pem`. **Keep a backup copy on a
pendrive.** If it is lost you cannot make new keys; if someone else gets it,
they can. Never put it in this code folder or send it to anyone.
(Already done on the development Mac; its public key is in `main/activation.ts`.)

## For each customer

1. The customer opens Kadai360. The activation screen shows a **Device ID**
   such as `4C6A-AC11-12FE`. They send it to you (the WhatsApp button fills it in).
2. Make the key:

```bash
node scripts/license/create-key.mjs --name "Sri Murugan Stores" --days 365 --device 4C6A-AC11-12FE
```

   or with a fixed end date: `--until 2027-12-31`.
3. Send the whole `K360-...` line to the customer. They paste it and press **Activate**.

## Renewal

Make a new key the same way with a later date. The customer enters it in
Settings → Help Center → **Enter a new key** (or on the activation screen once
the old key has ended). From 7 days before the end date the app shows a reminder.

## Notes

- Leaving out `--device` makes a key that works on any computer. Avoid it:
  one key could then be shared with many shops.
- Moving the clock back does not bring an ended key back.
- When a key ends the shop data is untouched; only the app is blocked until a
  new key is entered.

## Making keys from your phone

Private page: https://claude.ai/artifact/EqpysCJ5iKYs1Agnp1xfsW (only you can open it).
It holds the signing key encrypted with the passphrase in
`~/.kadai360/key-maker-passphrase.txt`. Keys are made inside the phone's browser.
