import { app } from 'electron';
import installExtension, { VUEJS3_DEVTOOLS } from 'electron-devtools-installer';
import { Main } from '../main';
import { rendererLog } from './helpers';
import { emitMainProcessError } from 'backend/helpers';
import databaseManager from '../backend/database/manager';
import { registerPinLockEvents } from './appPin';
import { runAutoBackupSync } from './shopBackup';
import { emptyOldTrash, moveExistingShopsIntoStorage } from './shopStorage';

export default function registerAppLifecycleListeners(main: Main) {
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (main.mainWindow === null) {
      main.createWindow().catch((err) => emitMainProcessError(err));
    }
  });

  // Refresh today's backup when the app closes.
  app.on('before-quit', () => {
    const dbPath = databaseManager.db?.dbPath;
    if (dbPath) {
      runAutoBackupSync(dbPath);
    }
  });

  app.on('ready', () => {
    registerPinLockEvents(main);

    if (main.isDevelopment && !main.isTest) {
      installDevTools(main).catch((err) => emitMainProcessError(err));
    }

    // Move shops kept in places like Documents into the app's protected
    // data folder before the window asks for the shop list.
    moveExistingShopsIntoStorage()
      .catch((err) => emitMainProcessError(err))
      .then(() => emptyOldTrash())
      .catch((err) => emitMainProcessError(err))
      .finally(() => {
        main.createWindow().catch((err) => emitMainProcessError(err));
      });
  });
}

async function installDevTools(main: Main) {
  try {
    await installExtension(VUEJS3_DEVTOOLS);
  } catch (e) {
    rendererLog(main, 'Vue Devtools failed to install', e);
  }
}
