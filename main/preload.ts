import type {
  OpenDialogOptions,
  OpenDialogReturnValue,
  SaveDialogOptions,
  SaveDialogReturnValue,
} from 'electron';
import { contextBridge, ipcRenderer, webFrame } from 'electron';
import type { BackupInfo, BackupKind } from './shopBackup';
import type { ActivationState } from './activation';
import type { LockState } from './shopLock';
import type { DeletedShop } from './shopStorage';
import type { ConfigMap } from 'fyo/core/types';
import config from 'utils/config';
import { getTextSizeFactor } from 'utils/textSize';
import type { DatabaseMethod } from 'utils/db/types';
import type { BackendResponse } from 'utils/ipc/types';
import { IPC_ACTIONS, IPC_CHANNELS, IPC_MESSAGES } from 'utils/messages';
import type {
  ConfigFilesWithModified,
  Creds,
  LanguageMap,
  SelectFileOptions,
  SelectFileReturn,
  TemplateFile,
} from 'utils/types';

type IPCRendererListener = Parameters<typeof ipcRenderer.on>[1];
const ipc = {
  desktop: true,

  reloadWindow() {
    return ipcRenderer.send(IPC_MESSAGES.RELOAD_MAIN_WINDOW);
  },

  minimizeWindow() {
    return ipcRenderer.send(IPC_MESSAGES.MINIMIZE_MAIN_WINDOW);
  },

  toggleMaximize() {
    return ipcRenderer.send(IPC_MESSAGES.MAXIMIZE_MAIN_WINDOW);
  },

  isMaximized() {
    return new Promise((resolve) => {
      ipcRenderer.send(IPC_MESSAGES.ISMAXIMIZED_MAIN_WINDOW);
      ipcRenderer.once(
        IPC_MESSAGES.ISMAXIMIZED_RESULT,
        (_event, isMaximized) => {
          resolve(isMaximized);
        }
      );
    });
  },

  isFullscreen() {
    return new Promise((resolve) => {
      ipcRenderer.send(IPC_MESSAGES.ISFULLSCREEN_MAIN_WINDOW);
      ipcRenderer.once(
        IPC_MESSAGES.ISFULLSCREEN_RESULT,
        (_event, isFullscreen) => {
          resolve(isFullscreen);
        }
      );
    });
  },

  /** Text size for the whole app: zooms the page (see utils/textSize). */
  setZoomFactor(factor: number) {
    webFrame.setZoomFactor(factor);
  },

  closeWindow() {
    return ipcRenderer.send(IPC_MESSAGES.CLOSE_MAIN_WINDOW);
  },

  async getCreds() {
    return (await ipcRenderer.invoke(IPC_ACTIONS.GET_CREDS)) as Creds;
  },

  async getLanguageMap(code: string) {
    return (await ipcRenderer.invoke(IPC_ACTIONS.GET_LANGUAGE_MAP, code)) as {
      languageMap: LanguageMap;
      success: boolean;
      message: string;
    };
  },

  async getTemplates(posTemplateWidth?: number): Promise<TemplateFile[]> {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.GET_TEMPLATES,
      posTemplateWidth
    )) as TemplateFile[];
  },

  async initScheduler(time: string) {
    await ipcRenderer.invoke(IPC_ACTIONS.INIT_SHEDULER, time);
  },

  async selectFile(options: SelectFileOptions): Promise<SelectFileReturn> {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.SELECT_FILE,
      options
    )) as SelectFileReturn;
  },

  async getSaveFilePath(options: SaveDialogOptions) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.GET_SAVE_FILEPATH,
      options
    )) as SaveDialogReturnValue;
  },

  async getOpenFilePath(options: OpenDialogOptions) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.GET_OPEN_FILEPATH,
      options
    )) as OpenDialogReturnValue;
  },

  async checkDbAccess(filePath: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.CHECK_DB_ACCESS,
      filePath
    )) as boolean;
  },

  async checkForUpdates() {
    await ipcRenderer.invoke(IPC_ACTIONS.CHECK_FOR_UPDATES);
  },

  openLink(link: string) {
    ipcRenderer.send(IPC_MESSAGES.OPEN_EXTERNAL, link);
  },

  async deleteFile(filePath: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.DELETE_FILE,
      filePath
    )) as BackendResponse;
  },

  async saveData(data: string, savePath: string) {
    await ipcRenderer.invoke(IPC_ACTIONS.SAVE_DATA, data, savePath);
  },

  showItemInFolder(filePath: string) {
    ipcRenderer.send(IPC_MESSAGES.SHOW_ITEM_IN_FOLDER, filePath);
  },

  async makePDF(
    html: string,
    savePath: string,
    width: number,
    height: number
  ): Promise<boolean> {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.SAVE_HTML_AS_PDF,
      html,
      savePath,
      width,
      height
    )) as boolean;
  },

  async printDocument(
    html: string,
    width: number,
    height: number
  ): Promise<{ success: boolean; reason?: string }> {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.PRINT_HTML_DOCUMENT,
      html,
      width,
      height
    )) as { success: boolean; reason?: string };
  },

  async getDbList() {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.GET_DB_LIST
    )) as ConfigFilesWithModified[];
  },

  async getDbDefaultPath(companyName: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.GET_DB_DEFAULT_PATH,
      companyName
    )) as string;
  },

  async importShop(filePath: string, name: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.IMPORT_SHOP,
      filePath,
      name
    )) as BackendResponse;
  },

  async trashShop(dbPath: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.TRASH_SHOP,
      dbPath
    )) as BackendResponse;
  },

  async getDeletedShops() {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.GET_DELETED_SHOPS
    )) as DeletedShop[];
  },

  async restoreDeletedShop(folder: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.RESTORE_DELETED_SHOP,
      folder
    )) as BackendResponse;
  },

  async getShopLockState(dbPath: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.GET_SHOP_LOCK_STATE,
      dbPath
    )) as LockState;
  },

  async unlockShop(dbPath: string, password: string, remember: boolean) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.UNLOCK_SHOP,
      dbPath,
      password,
      remember
    )) as boolean;
  },

  async setShopPassword(
    dbPath: string,
    current: string | null,
    next: string | null,
    remember: boolean
  ) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.SET_SHOP_PASSWORD,
      dbPath,
      current,
      next,
      remember
    )) as BackendResponse;
  },

  async saveAttachment(bytes: Uint8Array, type: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.SAVE_ATTACHMENT,
      bytes,
      type
    )) as { url?: string; errorCode?: 'too-big' | 'wrong-type' | 'no-shop' };
  },

  async runAutoBackup(dbPath: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.RUN_AUTO_BACKUP,
      dbPath
    )) as BackendResponse;
  },

  async backupShop(dbPath: string, kind: BackupKind) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.BACKUP_SHOP,
      dbPath,
      kind
    )) as BackendResponse;
  },

  async listBackups(dbPath: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.LIST_BACKUPS,
      dbPath
    )) as BackupInfo[];
  },

  async restoreBackup(dbPath: string, backupFile: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.RESTORE_BACKUP,
      dbPath,
      backupFile
    )) as BackendResponse;
  },

  async getBackupSettings() {
    return (await ipcRenderer.invoke(IPC_ACTIONS.GET_BACKUP_SETTINGS)) as {
      copyFolder: string;
      lastOutsideCopyAt: string;
    };
  },

  async setBackupCopyFolder(folder: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.SET_BACKUP_COPY_FOLDER,
      folder
    )) as void;
  },

  async takeShopsMovedNotice() {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.TAKE_SHOPS_MOVED_NOTICE
    )) as number;
  },

  async getEnv() {
    return (await ipcRenderer.invoke(IPC_ACTIONS.GET_ENV)) as {
      isDevelopment: boolean;
      platform: string;
      version: string;
    };
  },

  openExternalUrl(url: string) {
    ipcRenderer.send(IPC_MESSAGES.OPEN_EXTERNAL, url);
  },

  async showError(title: string, content: string) {
    await ipcRenderer.invoke(IPC_ACTIONS.SHOW_ERROR, { title, content });
  },

  async sendError(body: string) {
    await ipcRenderer.invoke(IPC_ACTIONS.SEND_ERROR, body);
  },

  async sendAPIRequest(endpoint: string, options: RequestInit | undefined) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.SEND_API_REQUEST,
      endpoint,
      options
    )) as Promise<
      {
        [key: string]: string | number | boolean | Date | object | object[];
      }[]
    >;
  },

  registerMainProcessErrorListener(listener: IPCRendererListener) {
    ipcRenderer.on(IPC_CHANNELS.LOG_MAIN_PROCESS_ERROR, listener);
  },

  registerTriggerFrontendActionListener(listener: IPCRendererListener) {
    ipcRenderer.on(IPC_CHANNELS.TRIGGER_ERPNEXT_SYNC, listener);
  },

  registerLockAppListener(listener: IPCRendererListener) {
    ipcRenderer.on(IPC_CHANNELS.LOCK_APP, listener);
  },

  async getPinSettings() {
    return (await ipcRenderer.invoke(IPC_ACTIONS.GET_PIN_SETTINGS)) as {
      enabled: boolean;
      length: number;
      minutes: number;
      hasRecoveryCode: boolean;
      canUseTouchId: boolean;
    };
  },

  async checkPin(pin: string) {
    return (await ipcRenderer.invoke(IPC_ACTIONS.CHECK_PIN, pin)) as {
      ok: boolean;
      waitSeconds: number;
    };
  },

  async resetPinWithCode(code: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.RESET_PIN_WITH_CODE,
      code
    )) as {
      ok: boolean;
      waitSeconds: number;
    };
  },

  async resetPinWithTouchId() {
    return (await ipcRenderer.invoke(IPC_ACTIONS.RESET_PIN_WITH_TOUCH_ID)) as {
      ok: boolean;
    };
  },

  async getActivation() {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.GET_ACTIVATION
    )) as ActivationState;
  },

  async activate(key: string) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.ACTIVATE,
      key
    )) as ActivationState;
  },

  async setPinMinutes(minutes: number) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.SET_PIN_MINUTES,
      minutes
    )) as void;
  },

  async setPin(
    current: string | null,
    next: string | null,
    minutes: number | null
  ) {
    return (await ipcRenderer.invoke(
      IPC_ACTIONS.SET_PIN,
      current,
      next,
      minutes
    )) as { ok: boolean; reason: string | null; recoveryCode: string | null };
  },

  registerConsoleLogListener(listener: IPCRendererListener) {
    ipcRenderer.on(IPC_CHANNELS.CONSOLE_LOG, listener);
  },

  db: {
    async getSchema() {
      return (await ipcRenderer.invoke(
        IPC_ACTIONS.DB_SCHEMA
      )) as BackendResponse;
    },

    async create(dbPath: string, countryCode?: string) {
      return (await ipcRenderer.invoke(
        IPC_ACTIONS.DB_CREATE,
        dbPath,
        countryCode
      )) as BackendResponse;
    },

    async connect(dbPath: string, countryCode?: string) {
      return (await ipcRenderer.invoke(
        IPC_ACTIONS.DB_CONNECT,
        dbPath,
        countryCode
      )) as BackendResponse;
    },

    async call(method: DatabaseMethod, ...args: unknown[]) {
      return (await ipcRenderer.invoke(
        IPC_ACTIONS.DB_CALL,
        method,
        ...args
      )) as BackendResponse;
    },

    async bespoke(method: string, ...args: unknown[]) {
      return (await ipcRenderer.invoke(
        IPC_ACTIONS.DB_BESPOKE,
        method,
        ...args
      )) as BackendResponse;
    },
  },

  store: {
    get<K extends keyof ConfigMap>(key: K) {
      return config.get(key);
    },

    set<K extends keyof ConfigMap>(key: K, value: ConfigMap[K]) {
      return config.set(key, value);
    },

    delete(key: keyof ConfigMap) {
      return config.delete(key);
    },
  },
} as const;

// Apply the saved text size before the page draws, so it never flickers.
try {
  webFrame.setZoomFactor(getTextSizeFactor(config.get('textSize')));
} catch {
  // Keep normal size if the setting cannot be read
}

contextBridge.exposeInMainWorld('ipc', ipc);
export type IPC = typeof ipc;
