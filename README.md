# Kadai360

Simple, offline billing and accounting for small shops, in Tamil and English.
Kadai360 is a desktop app (Electron + Vue) that runs on Mac, Windows and Linux.

## Contents

- [What you need](#what-you-need)
- [Run it while developing](#run-it-while-developing)
- [Build the app](#build-the-app)
  - [Mac](#mac)
  - [Windows](#windows)
  - [Linux](#linux)
- [Where the files go](#where-the-files-go)
- [Problems and fixes](#problems-and-fixes)
- [License](#license)

## What you need

| Tool    | Version                    | Why                                                       |
| ------- | -------------------------- | --------------------------------------------------------- |
| Node.js | **22** (20 also works)     | Node 24 or newer breaks the `better-sqlite3` native build |
| Yarn    | 1.22 (classic)             | Installs packages and runs the scripts                    |
| Git     | any                        | To get the code                                           |

On a Mac with Homebrew:

```bash
brew install node@22 yarn
```

`node@22` is installed "keg-only", so put it first on your `PATH` in every
terminal you use for this project:

```bash
export PATH=/opt/homebrew/opt/node@22/bin:$PATH
```

Check it:

```bash
node -v   # should print v22.x
```

## Run it while developing

```bash
git clone <this-repo-url> accounting-software
cd accounting-software
yarn
yarn dev
```

`yarn` installs everything and rebuilds `better-sqlite3` for Electron.
`yarn dev` opens the app; the window shows up first and the screen fills in a
few seconds later. Code changes reload by themselves.

## Build the app

All builds use one command, `yarn build`, plus flags that pick the system and
the chip type. Before the first build, create an empty `log_creds.txt` in the
project folder (the build copies it into the app and stops if it is missing):

```bash
touch log_creds.txt
```

`--nosign` builds without a code-signing certificate. Kadai360 has no
certificates yet, so use it for every build below. Unsigned apps work, but
Mac and Windows show a warning the first time they are opened (see each
section).

The finished files land in `dist_electron/bundled/`.

### Mac

Build on a Mac.

```bash
# Apple Silicon (M1, M2, M3, M4)
yarn build --nosign --mac --arm64

# Older Intel Macs
yarn build --nosign --mac --x64
```

You get a `.dmg` (installer) and a `.zip` for each chip type, named like
`Kadai360-v0.37.0-mac-arm64.dmg`.

**First open on a client's Mac:** because the app is not signed, macOS says it
"cannot be opened". Right-click the app in Applications, choose **Open**, then
**Open** again. If macOS says the app "is damaged", run this once in Terminal:

```bash
xattr -cr /Applications/Kadai360.app
```

### Windows

Build on Windows, or on a Mac (electron-builder downloads its own Wine the
first time, so this takes longer).

```bash
# Installer for 64-bit Windows (what almost every shop PC needs)
yarn build --nosign --win nsis --x64
```

Other options:

```bash
# Installer and portable .exe, 64-bit and 32-bit (the full set from the config)
yarn build --nosign --win

# Portable .exe only (no install, runs from a pen drive)
yarn build --nosign --win portable --x64
```

You get `Kadai360-v0.37.0-windows-x64.exe`.

**First open on a client's PC:** Windows SmartScreen says "Windows protected
your PC". Click **More info**, then **Run anyway**.

> **After building for Windows on a Mac, fix your dev setup.** The Windows
> build swaps `node_modules/better-sqlite3` for the Windows version, so
> `yarn dev` stops working on the Mac until you rebuild it:
>
> ```bash
> npx electron-rebuild -f -w better-sqlite3
> ```

### Linux

Build on a Linux machine (Ubuntu or similar). Building Linux packages from a
Mac or Windows is not reliable because `.rpm` needs `rpmbuild` and the native
database module must match Linux.

Install the packaging tools once (Ubuntu / Debian):

```bash
sudo apt install rpm libarchive-tools
```

Then:

```bash
# All Linux packages from the config: .deb, .rpm and AppImage
yarn build --nosign --linux

# Only one kind, for a 64-bit PC
yarn build --nosign --linux deb --x64
yarn build --nosign --linux AppImage --x64
yarn build --nosign --linux rpm --x64
```

Which file to give a client:

- **`.deb`**: Ubuntu, Linux Mint, Debian. Install with
  `sudo apt install ./Kadai360-v0.37.0-linux-amd64.deb`
- **`.rpm`**: Fedora, RHEL. Install with `sudo dnf install ./Kadai360-*.rpm`
- **`.AppImage`**: any Linux. Make it runnable with `chmod +x Kadai360-*.AppImage`,
  then double-click it.

## Where the files go

| Folder                      | What is in it                                        |
| --------------------------- | ---------------------------------------------------- |
| `dist_electron/build/`      | Compiled app code (made by every build)              |
| `dist_electron/bundled/`    | The installers to give to clients                    |
| `dist_electron/bundled/*-unpacked/` | The app before it is packed, handy for testing |

Each build empties both folders first, so copy any installer you want to keep
somewhere else before the next build.

To change the app name, icons or which packages are made, edit
`electron-builder-config.mjs`. To change the version number shown in file
names, edit `"version"` in `package.json`.

To only compile the code without making installers:

```bash
yarn build --nopackage
```

## Problems and fixes

| What you see                                              | Fix                                                                        |
| --------------------------------------------------------- | -------------------------------------------------------------------------- |
| `better-sqlite3` fails to build, or a `yargs` ESM error   | You are on Node 24 or newer. Switch to Node 22 (see above) and run `yarn` again. |
| "Electron failed to install correctly"                    | `cd node_modules/electron && node install.js && cd ../..`                  |
| `yarn dev` crashes after a Windows or Linux build         | `npx electron-rebuild -f -w better-sqlite3`                                |
| Build stops: `log_creds.txt` not found                    | `touch log_creds.txt`                                                      |
| Windows build on Mac is stuck on "downloading wine"       | Leave it running the first time; later builds reuse it.                   |

## License

Kadai360 is free software under the GNU Affero General Public License v3.0;
see [LICENSE](LICENSE). It is built on the open-source Frappe Books project.
Anyone who receives the app can ask for its source code.
