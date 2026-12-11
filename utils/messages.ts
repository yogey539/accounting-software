// ipcRenderer.send(...)
export enum IPC_MESSAGES {
  OPEN_MENU = 'open-menu',
  OPEN_SETTINGS = 'open-settings',
  OPEN_EXTERNAL = 'open-external',
  SHOW_ITEM_IN_FOLDER = 'show-item-in-folder',
  RELOAD_MAIN_WINDOW = 'reload-main-window',
  MINIMIZE_MAIN_WINDOW = 'minimize-main-window',
  MAXIMIZE_MAIN_WINDOW = 'maximize-main-window',
  ISMAXIMIZED_MAIN_WINDOW = 'ismaximized-main-window',
  ISMAXIMIZED_RESULT = 'ismaximized-result',
  ISFULLSCREEN_MAIN_WINDOW = 'isfullscreen-main-window',
  ISFULLSCREEN_RESULT = 'isfullscreen-result',
  CLOSE_MAIN_WINDOW = 'close-main-window',
}

// ipcRenderer.invoke(...)
export enum IPC_ACTIONS {
  GET_OPEN_FILEPATH = 'open-dialog',
  GET_SAVE_FILEPATH = 'save-dialog',
  GET_DIALOG_RESPONSE = 'show-message-box',
  GET_ENV = 'get-env',
  SAVE_HTML_AS_PDF = 'save-html-as-pdf',
  PRINT_HTML_DOCUMENT = 'print-html-document',
  SAVE_DATA = 'save-data',
  SHOW_ERROR = 'show-error',
  SEND_ERROR = 'send-error',
  GET_LANGUAGE_MAP = 'get-language-map',
  CHECK_FOR_UPDATES = 'check-for-updates',
  CHECK_DB_ACCESS = 'check-db-access',
  SELECT_FILE = 'select-file',
  GET_CREDS = 'get-creds',
  GET_DB_LIST = 'get-db-list',
  GET_TEMPLATES = 'get-templates',
  INIT_SHEDULER = 'init-scheduler',
  DELETE_FILE = 'delete-file',
  GET_DB_DEFAULT_PATH = 'get-db-default-path',
  IMPORT_SHOP = 'import-shop',
  TRASH_SHOP = 'trash-shop',
  GET_DELETED_SHOPS = 'get-deleted-shops',
  RESTORE_DELETED_SHOP = 'restore-deleted-shop',
  TAKE_SHOPS_MOVED_NOTICE = 'take-shops-moved-notice',
  RUN_AUTO_BACKUP = 'run-auto-backup',
  SAVE_ATTACHMENT = 'save-attachment',
  GET_SHOP_LOCK_STATE = 'get-shop-lock-state',
  GET_PIN_SETTINGS = 'get-pin-settings',
  CHECK_PIN = 'check-pin',
  SET_PIN = 'set-pin',
  SET_PIN_MINUTES = 'set-pin-minutes',
  GET_ACTIVATION = 'get-activation',
  ACTIVATE = 'activate',
  RESET_PIN_WITH_CODE = 'reset-pin-with-code',
  RESET_PIN_WITH_TOUCH_ID = 'reset-pin-with-touch-id',
  UNLOCK_SHOP = 'unlock-shop',
  SET_SHOP_PASSWORD = 'set-shop-password',
  BACKUP_SHOP = 'backup-shop',
  LIST_BACKUPS = 'list-backups',
  RESTORE_BACKUP = 'restore-backup',
  GET_BACKUP_SETTINGS = 'get-backup-settings',
  SET_BACKUP_COPY_FOLDER = 'set-backup-copy-folder',
  SEND_API_REQUEST = 'send-api-request',
  // Database messages
  DB_CREATE = 'db-create',
  DB_CONNECT = 'db-connect',
  DB_CALL = 'db-call',
  DB_BESPOKE = 'db-bespoke',
  DB_SCHEMA = 'db-schema',
}

// ipcMain.send(...)
export enum IPC_CHANNELS {
  TRIGGER_ERPNEXT_SYNC = 'trigger-erpnext-sync',
  LOG_MAIN_PROCESS_ERROR = 'main-process-error',
  CONSOLE_LOG = 'console-log',
  LOCK_APP = 'lock-app',
}

export enum DB_CONN_FAILURE {
  INVALID_FILE = 'invalid-file',
  CANT_OPEN = 'cant-open',
  CANT_CONNECT = 'cant-connect',
}

// events
export enum CUSTOM_EVENTS {
  MAIN_PROCESS_ERROR = 'main-process-error',
  LOG_UNEXPECTED = 'log-unexpected',
}
