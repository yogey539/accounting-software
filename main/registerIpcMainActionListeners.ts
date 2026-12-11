import {
  MessageBoxOptions,
  OpenDialogOptions,
  SaveDialogOptions,
  app,
  dialog,
  ipcMain,
} from 'electron';
import { autoUpdater } from 'electron-updater';
import { constants } from 'fs';
import fs from 'fs-extra';
import path from 'path';
import { SelectFileOptions, SelectFileReturn } from 'utils/types';
import {
  AttachmentError,
  saveAttachmentBytes,
} from '../backend/database/attachments';
import databaseManager from '../backend/database/manager';
import { emitMainProcessError } from '../backend/helpers';
import { Main } from '../main';
import { DatabaseMethod } from '../utils/db/types';
import { IPC_ACTIONS } from '../utils/messages';
import { getUrlAndTokenString, sendError } from './contactMothership';
import { getLanguageMap } from './getLanguageMap';
import { getTemplates } from './getPrintTemplates';
import { printHtmlDocument } from './printHtmlDocument';
import {
  getConfigFilesWithModified,
  getErrorHandledReponse,
  isNetworkError,
  setAndGetCleanedConfigFiles,
} from './helpers';
import { saveHtmlAsPdf } from './saveHtmlAsPdf';
import { sendAPIRequest } from './api';
import { initScheduler } from './initSheduler';
import {
  BackupKind,
  backupShop,
  getBackupSettings,
  listBackups,
  restoreBackup,
  runAutoBackup,
  setBackupCopyFolder,
} from './shopBackup';
import { activate, getActivation } from './activation';
import {
  checkPin,
  getPinSettings,
  resetPinWithCode,
  resetPinWithTouchId,
  setPin,
  setPinMinutes,
} from './appPin';
import { getLockState, setShopPassword, unlockShop } from './shopLock';
import {
  copyShopIntoStorage,
  getDeletedShops,
  getNewShopPath,
  isInsideShopsRoot,
  moveShopToTrash,
  restoreDeletedShop,
  takeShopsMovedNotice,
} from './shopStorage';

/** Turn on once Kadai360 has its own update (release) server. */
const KADAI360_UPDATES_ENABLED = false;

export default function registerIpcMainActionListeners(main: Main) {
  ipcMain.handle(IPC_ACTIONS.CHECK_DB_ACCESS, async (_, filePath: string) => {
    try {
      await fs.access(filePath, constants.W_OK | constants.R_OK);
    } catch (err) {
      return false;
    }

    return true;
  });

  ipcMain.handle(
    IPC_ACTIONS.GET_DB_DEFAULT_PATH,
    async (_, companyName: string) => {
      // New shops always go into the app's own protected data folder.
      return await getNewShopPath(companyName);
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.IMPORT_SHOP,
    async (_, filePath: string, name: string) => {
      return getErrorHandledReponse(async () => {
        if (isInsideShopsRoot(filePath)) {
          return filePath;
        }

        // Copy the chosen file in; the original is left untouched.
        return await copyShopIntoStorage(filePath, name);
      });
    }
  );

  ipcMain.handle(IPC_ACTIONS.TRASH_SHOP, async (_, dbPath: string) => {
    return getErrorHandledReponse(async () => await moveShopToTrash(dbPath));
  });

  ipcMain.handle(IPC_ACTIONS.GET_DELETED_SHOPS, async () => {
    return await getDeletedShops();
  });

  ipcMain.handle(
    IPC_ACTIONS.RESTORE_DELETED_SHOP,
    async (_, folder: string) => {
      return getErrorHandledReponse(
        async () => await restoreDeletedShop(folder)
      );
    }
  );

  ipcMain.handle(IPC_ACTIONS.GET_PIN_SETTINGS, () => getPinSettings());

  ipcMain.handle(IPC_ACTIONS.GET_ACTIVATION, () => getActivation());

  ipcMain.handle(IPC_ACTIONS.ACTIVATE, (_, key: string) => activate(key));

  ipcMain.handle(IPC_ACTIONS.SET_PIN_MINUTES, (_, minutes: number) =>
    setPinMinutes(minutes)
  );

  ipcMain.handle(IPC_ACTIONS.RESET_PIN_WITH_CODE, (_, code: string) =>
    resetPinWithCode(code)
  );

  ipcMain.handle(IPC_ACTIONS.RESET_PIN_WITH_TOUCH_ID, () =>
    resetPinWithTouchId()
  );

  ipcMain.handle(IPC_ACTIONS.CHECK_PIN, (_, pin: string) => checkPin(pin));

  ipcMain.handle(
    IPC_ACTIONS.SET_PIN,
    (_, current: string | null, next: string | null, minutes: number | null) =>
      setPin(current, next, minutes)
  );

  ipcMain.handle(IPC_ACTIONS.GET_SHOP_LOCK_STATE, (_, dbPath: string) =>
    getLockState(dbPath)
  );

  ipcMain.handle(
    IPC_ACTIONS.UNLOCK_SHOP,
    (_, dbPath: string, password: string, remember: boolean) =>
      unlockShop(dbPath, password, remember)
  );

  ipcMain.handle(
    IPC_ACTIONS.SET_SHOP_PASSWORD,
    async (
      _,
      dbPath: string,
      current: string | null,
      next: string | null,
      remember: boolean
    ) => {
      return getErrorHandledReponse(
        async () => await setShopPassword(dbPath, current, next, remember)
      );
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.SAVE_ATTACHMENT,
    async (_, bytes: Uint8Array, type: string) => {
      try {
        const url = await saveAttachmentBytes(
          databaseManager.db?.dbPath,
          bytes,
          type
        );
        return { url };
      } catch (err) {
        if (err instanceof AttachmentError) {
          return { errorCode: err.code };
        }
        throw err;
      }
    }
  );

  ipcMain.handle(IPC_ACTIONS.RUN_AUTO_BACKUP, async (_, dbPath: string) => {
    return getErrorHandledReponse(async () => await runAutoBackup(dbPath));
  });

  ipcMain.handle(
    IPC_ACTIONS.BACKUP_SHOP,
    async (_, dbPath: string, kind: BackupKind) => {
      return getErrorHandledReponse(async () => await backupShop(dbPath, kind));
    }
  );

  ipcMain.handle(IPC_ACTIONS.LIST_BACKUPS, async (_, dbPath: string) => {
    return await listBackups(dbPath);
  });

  ipcMain.handle(
    IPC_ACTIONS.RESTORE_BACKUP,
    async (_, dbPath: string, backupFile: string) => {
      return getErrorHandledReponse(async () => {
        // Close the open shop so its file can be replaced safely.
        if (databaseManager.db?.dbPath === dbPath) {
          await databaseManager.db.close();
          delete databaseManager.db;
        }

        await restoreBackup(dbPath, backupFile);
      });
    }
  );

  ipcMain.handle(IPC_ACTIONS.GET_BACKUP_SETTINGS, () => getBackupSettings());

  ipcMain.handle(IPC_ACTIONS.SET_BACKUP_COPY_FOLDER, (_, folder: string) =>
    setBackupCopyFolder(folder)
  );

  ipcMain.handle(IPC_ACTIONS.TAKE_SHOPS_MOVED_NOTICE, () => {
    return takeShopsMovedNotice();
  });

  ipcMain.handle(
    IPC_ACTIONS.GET_OPEN_FILEPATH,
    async (_, options: OpenDialogOptions) => {
      return await dialog.showOpenDialog(main.mainWindow!, options);
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.GET_SAVE_FILEPATH,
    async (_, options: SaveDialogOptions) => {
      return await dialog.showSaveDialog(main.mainWindow!, options);
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.GET_DIALOG_RESPONSE,
    async (_, options: MessageBoxOptions) => {
      if (main.isDevelopment || main.isLinux) {
        Object.assign(options, { icon: main.icon });
      }

      return await dialog.showMessageBox(main.mainWindow!, options);
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.SHOW_ERROR,
    (_, { title, content }: { title: string; content: string }) => {
      return dialog.showErrorBox(title, content);
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.SAVE_HTML_AS_PDF,
    async (
      _,
      html: string,
      savePath: string,
      width: number,
      height: number
    ) => {
      return await saveHtmlAsPdf(html, savePath, app, width, height);
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.PRINT_HTML_DOCUMENT,
    async (_, html: string, width: number, height: number) => {
      return await printHtmlDocument(html, app, width, height);
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.SAVE_DATA,
    async (_, data: string, savePath: string) => {
      return await fs.writeFile(savePath, data, { encoding: 'utf-8' });
    }
  );

  ipcMain.handle(IPC_ACTIONS.SEND_ERROR, async (_, bodyJson: string) => {
    await sendError(bodyJson, main);
  });

  ipcMain.handle(IPC_ACTIONS.CHECK_FOR_UPDATES, async () => {
    // Updates are turned off until Kadai360 has its own release page, so the
    // app is never offered the original project's updates.
    if (!KADAI360_UPDATES_ENABLED) {
      return;
    }

    if (main.isDevelopment || main.checkedForUpdate) {
      return;
    }

    try {
      await autoUpdater.checkForUpdates();
    } catch (error) {
      if (isNetworkError(error as Error)) {
        return;
      }

      emitMainProcessError(error);
    }
    main.checkedForUpdate = true;
  });

  ipcMain.handle(IPC_ACTIONS.GET_LANGUAGE_MAP, async (_, code: string) => {
    const obj = { languageMap: {}, success: true, message: '' };
    try {
      obj.languageMap = await getLanguageMap(code);
    } catch (err) {
      obj.success = false;
      obj.message = (err as Error).message;
    }

    return obj;
  });

  ipcMain.handle(
    IPC_ACTIONS.SELECT_FILE,
    async (_, options: SelectFileOptions): Promise<SelectFileReturn> => {
      const response: SelectFileReturn = {
        name: '',
        filePath: '',
        success: false,
        data: Buffer.from('', 'utf-8'),
        canceled: false,
      };
      const { filePaths, canceled } = await dialog.showOpenDialog(
        main.mainWindow!,
        { ...options, properties: ['openFile'] }
      );

      response.filePath = filePaths?.[0];
      response.canceled = canceled;

      if (!response.filePath) {
        return response;
      }

      response.success = true;
      if (canceled) {
        return response;
      }

      response.name = path.basename(response.filePath);
      response.data = await fs.readFile(response.filePath);
      return response;
    }
  );

  ipcMain.handle(IPC_ACTIONS.GET_CREDS, () => {
    return getUrlAndTokenString();
  });

  ipcMain.handle(IPC_ACTIONS.DELETE_FILE, async (_, filePath: string) => {
    return getErrorHandledReponse(async () => await fs.unlink(filePath));
  });

  ipcMain.handle(IPC_ACTIONS.GET_DB_LIST, async () => {
    const files = await setAndGetCleanedConfigFiles();
    return await getConfigFilesWithModified(files);
  });

  ipcMain.handle(IPC_ACTIONS.GET_ENV, async () => {
    let version = app.getVersion();
    if (main.isDevelopment) {
      const packageJson = await fs.readFile('package.json', 'utf-8');
      version = (JSON.parse(packageJson) as { version: string }).version;
    }

    return {
      isDevelopment: main.isDevelopment,
      platform: process.platform,
      version,
    };
  });

  ipcMain.handle(
    IPC_ACTIONS.GET_TEMPLATES,
    async (_, posPrintWidth?: number) => {
      return getTemplates(posPrintWidth);
    }
  );

  ipcMain.handle(IPC_ACTIONS.INIT_SHEDULER, async (_, interval: string) => {
    return initScheduler(interval);
  });

  ipcMain.handle(
    IPC_ACTIONS.SEND_API_REQUEST,
    async (e, endpoint: string, options: RequestInit | undefined) => {
      return sendAPIRequest(endpoint, options);
    }
  );

  /**
   * Database Related Actions
   */

  ipcMain.handle(
    IPC_ACTIONS.DB_CREATE,
    async (_, dbPath: string, countryCode: string) => {
      return await getErrorHandledReponse(async () => {
        return await databaseManager.createNewDatabase(dbPath, countryCode);
      });
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.DB_CONNECT,
    async (_, dbPath: string, countryCode?: string) => {
      return await getErrorHandledReponse(async () => {
        return await databaseManager.connectToDatabase(dbPath, countryCode);
      });
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.DB_CALL,
    async (_, method: DatabaseMethod, ...args: unknown[]) => {
      return await getErrorHandledReponse(async () => {
        return await databaseManager.call(method, ...args);
      });
    }
  );

  ipcMain.handle(
    IPC_ACTIONS.DB_BESPOKE,
    async (_, method: string, ...args: unknown[]) => {
      return await getErrorHandledReponse(async () => {
        return await databaseManager.callBespoke(method, ...args);
      });
    }
  );

  ipcMain.handle(IPC_ACTIONS.DB_SCHEMA, async () => {
    return await getErrorHandledReponse(() => {
      return databaseManager.getSchemaMap();
    });
  });
}
