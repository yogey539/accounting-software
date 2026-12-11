<template>
  <div
    id="app"
    class="
      dark:bg-gray-900
      h-screen
      flex flex-col
      font-sans
      overflow-hidden
      antialiased
    "
    :dir="languageDirection"
    :language="language"
  >
    <WindowsTitleBar
      v-if="platform === 'Windows'"
      :db-path="dbPath"
      :company-name="companyName"
    />
    <!-- Main Contents -->
    <Desk
      v-if="activeScreen === 'Desk'"
      class="flex-1"
      :dark-mode="darkMode"
      @change-db-file="showDbSelector"
    />
    <DatabaseSelector
      v-if="activeScreen === 'DatabaseSelector'"
      ref="databaseSelector"
      @new-database="newDatabase"
      @file-selected="fileSelected"
    />
    <!-- Activation: no valid, unexpired key -->
    <ActivationScreen
      v-if="activation && activation.status !== 'active'"
      :initial="activation"
      @activated="onActivated"
    />

    <!-- PIN lock: after idle time, sleep, and when a shop opens -->
    <PinLockScreen
      v-if="pinLocked"
      :shop-name="companyName"
      :length="pinLength"
      @unlocked="pinLocked = false"
    />

    <!-- Password lock: asked before a locked shop opens -->
    <PasswordModal
      :open="unlock.open"
      mode="unlock"
      :shop-name="unlock.shopName"
      :busy="unlock.busy"
      :external-error="unlock.error"
      @submit="submitUnlock"
      @cancel="cancelUnlock"
    />
    <SetupWizard
      v-if="activeScreen === 'SetupWizard'"
      @setup-complete="setupComplete"
      @setup-canceled="showDbSelector"
    />

    <!-- Render target for toasts -->
    <div
      id="toast-container"
      class="absolute bottom-0 flex flex-col items-end mb-3 pe-6"
      style="width: 100%; pointer-events: none"
    ></div>
  </div>
</template>
<script lang="ts">
import PasswordModal from './components/PasswordModal.vue';
import PinLockScreen from './components/PinLockScreen.vue';
import ActivationScreen from './components/ActivationScreen.vue';
import type { ActivationState } from 'main/activation';
import type { PasswordResult } from 'src/utils/types';
import { t } from 'fyo';
import { RTL_LANGUAGES } from 'fyo/utils/consts';
import { ModelNameEnum } from 'models/types';
import { systemLanguageRef } from 'src/utils/refs';
import { defineComponent, provide, ref, Ref } from 'vue';
import WindowsTitleBar from './components/WindowsTitleBar.vue';
import { handleErrorWithDialog } from './errorHandling';
import { fyo } from './initFyo';
import DatabaseSelector from './pages/DatabaseSelector.vue';
import Desk from './pages/Desk.vue';
import SetupWizard from './pages/SetupWizard/SetupWizard.vue';
import setupInstance from './setup/setupInstance';
import { SetupWizardOptions } from './setup/types';
import './styles/index.css';
import { connectToDatabase, dbErrorActionSymbols } from './utils/db';
import { initializeInstance } from './utils/initialization';
import * as injectionKeys from './utils/injectionKeys';
import { showDialog, showToast } from './utils/interactive';
import { setLanguageMap } from './utils/language';
import { updateConfigFiles } from './utils/misc';
import type { ConfigFile } from 'fyo/core/types';
import { updatePrintTemplates } from './utils/printTemplates';
import { Search } from './utils/search';
import { Shortcuts } from './utils/shortcuts';
import { routeTo } from './utils/ui';
import { useKeys } from './utils/vueUtils';
import { setDarkMode } from 'src/utils/theme';
import {
  registerInstanceToERPNext,
  updateERPNSyncSettings,
} from './utils/erpnextSync';
import { ERPNextSyncSettings } from 'models/baseModels/ERPNextSyncSettings/ERPNextSyncSettings';
import { ErrorLogEnum } from 'fyo/telemetry/types';

enum Screen {
  Desk = 'Desk',
  DatabaseSelector = 'DatabaseSelector',
  SetupWizard = 'SetupWizard',
}

export default defineComponent({
  name: 'App',
  components: {
    Desk,
    SetupWizard,
    DatabaseSelector,
    WindowsTitleBar,
    PasswordModal,
    PinLockScreen,
    ActivationScreen,
  },
  setup() {
    const keys = useKeys();
    const searcher: Ref<null | Search> = ref(null);
    const shortcuts = new Shortcuts(keys);
    const languageDirection = ref(
      getLanguageDirection(systemLanguageRef.value)
    );

    provide(injectionKeys.keysKey, keys);
    provide(injectionKeys.searcherKey, searcher);
    provide(injectionKeys.shortcutsKey, shortcuts);
    provide(injectionKeys.languageDirectionKey, languageDirection);

    const databaseSelector = ref<InstanceType<typeof DatabaseSelector> | null>(
      null
    );

    return {
      keys,
      searcher,
      shortcuts,
      languageDirection,
      databaseSelector,
    };
  },
  data() {
    return {
      activeScreen: null,
      dbPath: '',
      companyName: '',
      darkMode: false,
      activation: null,
      activationDone: null,
      pinLocked: false,
      pinLength: 4,
      lastActivity: Date.now(),
      idleTimer: 0,
      unlock: {
        open: false,
        busy: false,
        error: '',
        shopName: '',
        filePath: '',
        resolve: null,
      },
    } as {
      activeScreen: null | Screen;
      dbPath: string;
      companyName: string;
      darkMode: boolean | undefined;
      activation: ActivationState | null;
      activationDone: null | (() => void);
      pinLocked: boolean;
      pinLength: number;
      lastActivity: number;
      idleTimer: number;
      unlock: {
        open: boolean;
        busy: boolean;
        error: string;
        shopName: string;
        filePath: string;
        resolve: null | ((ok: boolean) => void);
      };
    };
  },
  computed: {
    language(): string {
      return systemLanguageRef.value;
    },
  },
  watch: {
    language(value: string) {
      this.languageDirection = getLanguageDirection(value);
    },
  },
  async mounted() {
    this.startIdleWatch();
    // Never keep the logo up for long, e.g. if a message needs an answer.
    window.setTimeout(() => this.hideSplash(), 4000);
    await this.ensureActivated();
    await this.setInitialScreen();
    this.hideSplash();
    const darkMode = !!fyo.singles.SystemSettings?.darkMode;
    setDarkMode(darkMode);
    this.darkMode = darkMode;
  },
  methods: {
    async setInitialScreen(): Promise<void> {
      const lastSelectedFilePath = fyo.config.get('lastSelectedFilePath', null);

      if (
        typeof lastSelectedFilePath !== 'string' ||
        !lastSelectedFilePath.length
      ) {
        this.activeScreen = Screen.DatabaseSelector;
        return;
      }

      await this.fileSelected(lastSelectedFilePath);
    },
    async setSearcher(): Promise<void> {
      this.searcher = new Search(fyo);
      await this.searcher.initializeKeywords();
    },
    async setDesk(filePath: string): Promise<void> {
      await setLanguageMap();
      this.activeScreen = Screen.Desk;
      await this.setDeskRoute();
      await fyo.telemetry.start(true);
      await ipc.checkForUpdates();
      this.dbPath = filePath;
      this.companyName = (await fyo.getValue(
        ModelNameEnum.AccountingSettings,
        'companyName'
      )) as string;
      await this.setSearcher();
      updateConfigFiles(fyo);

      // Ask the PIN when a shop opens (if a PIN is set).
      await this.lockApp();

      // Daily backup, quietly in the background.
      if (filePath !== ':memory:') {
        ipc.runAutoBackup(filePath).catch(() => undefined);
      }
    },
    newDatabase() {
      this.activeScreen = Screen.SetupWizard;
    },
    async fileSelected(filePath: string): Promise<void> {
      fyo.config.set('lastSelectedFilePath', filePath);
      if (filePath !== ':memory:' && !(await ipc.checkDbAccess(filePath))) {
        await showDialog({
          title: this.t`Cannot open file`,
          type: 'error',
          detail: this
            .t`Kadai360 does not have access to the selected file: ${filePath}`,
        });

        fyo.config.set('lastSelectedFilePath', null);
        return;
      }

      if (filePath !== ':memory:' && !(await this.ensureUnlocked(filePath))) {
        fyo.config.set('lastSelectedFilePath', null);
        await this.showDbSelector();
        return;
      }

      try {
        await this.showSetupWizardOrDesk(filePath);
      } catch (error) {
        await handleErrorWithDialog(error, undefined, true, true);
        await this.showDbSelector();
      }
    },
    /** Waits on the activation screen until a valid key is entered. */
    async ensureActivated() {
      const state = await ipc.getActivation();
      if (state.status === 'active') {
        this.remindRenewal(state);
        return;
      }

      this.hideSplash();
      this.activation = state;
      await new Promise<void>((resolve) => (this.activationDone = resolve));
    },
    onActivated(state: ActivationState) {
      this.activation = state;
      showToast({
        type: 'success',
        message: t`Kadai360 is activated until ${state.expiresOn}`,
      });
      this.activationDone?.();
    },
    remindRenewal(state: ActivationState) {
      if (!state.remind) {
        return;
      }

      showToast({
        type: 'warning',
        message: t`Your Kadai360 plan ends in ${state.daysLeft} days (${state.expiresOn}). Please renew it.`,
        duration: 'very_long',
      });
    },
    async lockApp() {
      const { enabled, length } = await ipc.getPinSettings();
      if (!enabled || this.activeScreen !== Screen.Desk) {
        return;
      }

      this.pinLength = length;
      this.pinLocked = true;
    },
    noteActivity() {
      this.lastActivity = Date.now();
    },
    startIdleWatch() {
      const note = () => this.noteActivity();
      for (const name of ['mousemove', 'mousedown', 'keydown', 'wheel']) {
        window.addEventListener(name, note, { passive: true });
      }

      this.idleTimer = window.setInterval(async () => {
        if (this.pinLocked || this.activeScreen !== Screen.Desk) {
          return;
        }

        const { enabled, minutes } = await ipc.getPinSettings();
        if (enabled && Date.now() - this.lastActivity > minutes * 60_000) {
          await this.lockApp();
        }
      }, 20_000);

      // Computer went to sleep or its screen was locked.
      ipc.registerLockAppListener(() => {
        this.lockApp().catch(() => undefined);
      });
    },
    hideSplash() {
      const splash = document.getElementById('splash');
      if (!splash || splash.dataset.hiding) {
        return;
      }
      splash.dataset.hiding = '1';

      // Show the logo for at least 1.8 seconds from start.
      const wait = Math.max(0, 1800 - performance.now());
      window.setTimeout(() => {
        splash.style.opacity = '0';
        window.setTimeout(() => splash.remove(), 450);
      }, wait);
    },
    /** Asks for the password of a locked shop. Resolves false on cancel. */
    async ensureUnlocked(filePath: string): Promise<boolean> {
      const state = await ipc.getShopLockState(filePath);
      if (!state.needsPassword) {
        return true;
      }

      const files = fyo.config.get('files', []) as ConfigFile[];
      this.unlock.shopName =
        files.find((f) => f.dbPath === filePath)?.companyName ?? '';
      this.unlock.filePath = filePath;
      this.unlock.error = '';
      this.hideSplash();
      this.unlock.busy = false;
      this.unlock.open = true;

      return await new Promise<boolean>((resolve) => {
        this.unlock.resolve = resolve;
      });
    },
    async submitUnlock(result: PasswordResult) {
      this.unlock.busy = true;
      this.unlock.error = '';
      const ok = await ipc.unlockShop(
        this.unlock.filePath,
        result.current,
        result.remember
      );
      this.unlock.busy = false;

      if (!ok) {
        this.unlock.error = this.t`Wrong password. Please try again.`;
        return;
      }

      this.unlock.open = false;
      this.unlock.resolve?.(true);
      this.unlock.resolve = null;
    },
    cancelUnlock() {
      this.unlock.open = false;
      this.unlock.resolve?.(false);
      this.unlock.resolve = null;
    },
    async setupComplete(setupWizardOptions: SetupWizardOptions): Promise<void> {
      const companyName = setupWizardOptions.companyName;
      const filePath = await ipc.getDbDefaultPath(companyName);
      await setupInstance(filePath, setupWizardOptions, fyo);
      fyo.config.set('lastSelectedFilePath', filePath);
      await this.setDesk(filePath);
    },
    async showSetupWizardOrDesk(filePath: string): Promise<void> {
      const { countryCode, error, actionSymbol } = await connectToDatabase(
        this.fyo,
        filePath
      );

      if (!countryCode && error && actionSymbol) {
        return await this.handleConnectionFailed(error, actionSymbol);
      }

      const setupComplete = await fyo.getValue(
        ModelNameEnum.AccountingSettings,
        'setupComplete'
      );

      if (!setupComplete) {
        this.activeScreen = Screen.SetupWizard;
        return;
      }

      await initializeInstance(filePath, false, countryCode, fyo);
      await updatePrintTemplates(fyo);

      const syncSettingsDoc = (await fyo.doc.getDoc(
        ModelNameEnum.ERPNextSyncSettings
      )) as ERPNextSyncSettings;

      const baseURL = syncSettingsDoc.baseURL;
      const token = syncSettingsDoc.authToken;
      const enableERPNextSync =
        fyo.singles.AccountingSettings?.enableERPNextSync;

      if (enableERPNextSync && baseURL && token) {
        try {
          await registerInstanceToERPNext(fyo);
          await updateERPNSyncSettings(fyo);
          await ipc.initScheduler(
            `${fyo.singles.ERPNextSyncSettings?.dataSyncInterval as string}m`
          );
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);

          try {
            const existing = await fyo.db.getAll(
              ErrorLogEnum.IntegrationErrorLog,
              {
                filters: {
                  error: errorMessage,
                },
                limit: 1,
              }
            );

            if (!existing.length) {
              await fyo.doc
                .getNewDoc(ErrorLogEnum.IntegrationErrorLog, {
                  error: errorMessage,
                  data: JSON.stringify({
                    instance: fyo.singles.ERPNextSyncSettings?.deviceID,
                    operation: 'register_instance',
                    trigger: 'showSetupWizardOrDesk',
                    baseURL: baseURL,
                  }),
                })
                .sync();
            }
          } catch (logError) {
            throw logError;
          }
          showToast({ message: 'Connection Failed', type: 'error' });
        }
      }

      await this.setDesk(filePath);
    },
    async handleConnectionFailed(error: Error, actionSymbol: symbol) {
      await this.showDbSelector();

      if (actionSymbol === dbErrorActionSymbols.CancelSelection) {
        return;
      }

      if (actionSymbol === dbErrorActionSymbols.SelectFile) {
        await this.databaseSelector?.existingDatabase();
        return;
      }

      throw error;
    },
    async setDeskRoute(): Promise<void> {
      const { onboardingComplete } = await fyo.doc.getDoc('GetStarted');
      const { hideGetStarted } = await fyo.doc.getDoc('SystemSettings');

      let route = '/get-started';
      if (hideGetStarted || onboardingComplete) {
        route = localStorage.getItem('lastRoute') || '/';
      }

      await routeTo(route);
    },
    async showDbSelector(): Promise<void> {
      localStorage.clear();
      fyo.config.set('lastSelectedFilePath', null);
      fyo.telemetry.stop();
      await fyo.purgeCache();
      this.activeScreen = Screen.DatabaseSelector;
      this.dbPath = '';
      this.searcher = null;
      this.companyName = '';
    },
  },
});

function getLanguageDirection(language: string): 'rtl' | 'ltr' {
  return RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr';
}
</script>
