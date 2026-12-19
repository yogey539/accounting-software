<template>
  <div
    class="flex-1 flex justify-center items-center dark:bg-gray-900"
    style="background: linear-gradient(160deg, #ecf0fb 0%, #dce3f6 100%)"
    :class="{
      'pointer-events-none': loadingDatabase,
      'window-drag': platform !== 'Windows',
    }"
  >
    <div
      class="
        w-full w-form
        shadow-xl
        rounded-2xl
        border border-blue-200
        overflow-hidden
        dark:border-gray-800
        relative
        bg-white
        dark:bg-gray-875
      "
      style="height: 752px; max-height: 95vh"
    >
      <!-- Welcome to Kadai360 -->
      <div class="px-6 py-6 flex flex-col items-center text-center bg-blue-50">
        <AppLogo :size="64" class="mb-3" />
        <h1
          class="text-2xl font-bold text-blue-900 select-none dark:text-gray-25"
        >
          {{ t`Welcome to Kadai360` }}
        </h1>
        <p class="text-gray-600 dark:text-gray-400 text-base select-none">
          {{
            t`Create a new company or select an existing one from your computer`
          }}
        </p>
      </div>

      <hr class="dark:border-gray-800" />

      <!-- New File (Blue Icon) -->
      <div
        data-testid="create-new-file"
        class="px-4 h-row-largest flex flex-row items-center gap-4 p-2"
        :class="
          creatingDemo
            ? ''
            : 'hover:bg-gray-50 dark:hover:bg-gray-890 cursor-pointer'
        "
        @click="newDatabase"
      >
        <div class="w-8 h-8 rounded-full bg-blue-500 relative flex-center">
          <feather-icon
            name="plus"
            class="text-white dark:text-gray-900 w-5 h-5"
          />
        </div>

        <div>
          <p class="font-medium dark:text-gray-200">
            {{ t`New Company` }}
          </p>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            {{ t`Create a new company and store it on your computer` }}
          </p>
        </div>
      </div>

      <!-- Import Shop Data (Amber Icon) -->
      <div
        data-testid="import-shop-data"
        class="px-4 h-row-largest flex flex-row items-center gap-4 p-2"
        :class="
          creatingDemo
            ? ''
            : 'hover:bg-gray-50 dark:hover:bg-gray-890 cursor-pointer'
        "
        @click="importShopData"
      >
        <div class="w-8 h-8 rounded-full bg-yellow-500 relative flex-center">
          <feather-icon
            name="file-text"
            class="w-4 h-4 text-white dark:text-gray-900"
          />
        </div>
        <div>
          <p class="font-medium dark:text-gray-200">
            {{ t`Import Shop Data` }}
          </p>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            {{ t`Make a new shop from a file that has all its details` }}
          </p>
        </div>
      </div>

      <!-- Existing File (Green Icon) -->
      <div
        class="px-4 h-row-largest flex flex-row items-center gap-4 p-2"
        :class="
          creatingDemo
            ? ''
            : 'hover:bg-gray-50 dark:hover:bg-gray-890 cursor-pointer'
        "
        @click="existingDatabase"
      >
        <div
          class="
            w-8
            h-8
            rounded-full
            bg-green-500
            dark:bg-green-600
            relative
            flex-center
          "
        >
          <feather-icon
            name="upload"
            class="w-4 h-4 text-white dark:text-gray-900"
          />
        </div>
        <div>
          <p class="font-medium dark:text-gray-200">
            {{ t`Existing Company` }}
          </p>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            {{ t`Load an existing company from your computer` }}
          </p>
        </div>
      </div>

      <!-- Create Demo (Pink Icon) -->
      <div
        v-if="!files?.length"
        class="px-4 h-row-largest flex flex-row items-center gap-4 p-2"
        :class="
          creatingDemo
            ? ''
            : 'hover:bg-gray-50 dark:hover:bg-gray-890 cursor-pointer'
        "
        @click="createDemo"
      >
        <div
          class="
            w-8
            h-8
            rounded-full
            bg-pink-500
            dark:bg-pink-600
            relative
            flex-center
          "
        >
          <feather-icon name="monitor" class="w-4 h-4 text-white" />
        </div>
        <div>
          <p class="font-medium dark:text-gray-200">
            {{ t`Create Demo` }}
          </p>
          <p class="text-sm text-gray-600 dark:text-gray-400">
            {{ t`Create a demo company to try out Kadai360` }}
          </p>
        </div>
      </div>
      <hr class="dark:border-gray-800" />

      <!-- File List -->
      <div class="overflow-y-auto" style="max-height: 270px">
        <div
          v-for="(file, i) in files"
          :key="file.dbPath"
          class="h-row-largest px-4 flex gap-4 items-center"
          :class="
            creatingDemo
              ? ''
              : 'hover:bg-gray-50 dark:hover:bg-gray-890 cursor-pointer'
          "
          :title="t`Open ${file.companyName}`"
          @click="selectFile(file)"
        >
          <div
            class="
              w-8
              h-8
              rounded-full
              flex
              justify-center
              items-center
              bg-gray-200
              dark:bg-gray-800
              text-gray-500
              font-semibold
              flex-shrink-0
              text-base
            "
          >
            {{ i + 1 }}
          </div>
          <div class="w-full">
            <div class="flex justify-between overflow-x-auto items-baseline">
              <h2 class="font-medium dark:text-gray-200">
                {{ file.companyName }}
              </h2>
              <p
                class="
                  whitespace-nowrap
                  text-sm text-gray-600
                  dark:text-gray-400
                "
              >
                {{ formatDate(file.modified) }}
              </p>
            </div>
          </div>
          <button
            class="
              ms-auto
              p-2
              hover:bg-red-200
              dark:hover:bg-red-900 dark:hover:bg-opacity-40
              rounded-full
              w-8
              h-8
              text-gray-600
              dark:text-gray-400
              hover:text-red-400
              dark:hover:text-red-200
            "
            :title="t`Delete this shop (can be restored for 30 days)`"
            :aria-label="t`Delete this shop`"
            @click.stop="() => deleteDb(i)"
          >
            <feather-icon name="x" class="w-4 h-4" />
          </button>
        </div>

        <!-- Deleted shops: kept 30 days, can be brought back -->
        <template v-if="deletedShops.length">
          <p
            class="
              px-4
              pt-3
              pb-1
              text-sm
              font-semibold
              text-gray-600
              dark:text-gray-400
            "
          >
            {{ t`Deleted shops (kept for 30 days)` }}
          </p>
          <div
            v-for="shop in deletedShops"
            :key="shop.folder"
            class="h-row-large px-4 flex gap-4 items-center"
          >
            <div
              class="
                w-8
                h-8
                rounded-full
                flex-center flex-shrink-0
                bg-red-50
                text-red-500
              "
            >
              <feather-icon name="trash-2" class="w-4 h-4" />
            </div>
            <div class="flex-1 min-w-0">
              <p class="truncate text-gray-700 dark:text-gray-300">
                {{ shop.companyName }}
              </p>
              <p class="text-sm text-gray-500">
                {{ t`Removed for good in ${shop.daysLeft} days` }}
              </p>
            </div>
            <Button
              class="h-8"
              :title="t`Bring this shop back`"
              :disabled="creatingDemo"
              @click="restoreShop(shop.folder)"
            >
              {{ t`Restore` }}
            </Button>
          </div>
        </template>
      </div>
      <hr v-if="files?.length" class="dark:border-gray-800" />

      <!-- Language Selector -->
      <div
        class="
          w-full
          flex
          justify-between
          items-center
          absolute
          p-4
          text-gray-900
          dark:text-gray-100
        "
        style="top: 100%; transform: translateY(-100%)"
      >
        <div class="flex items-center gap-2">
          <LanguageSelector v-show="!creatingDemo" class="text-sm w-28" />
          <button
            class="
              flex
              items-center
              gap-1.5
              text-sm
              font-semibold
              text-blue-600
              hover:bg-blue-50
              rounded
              px-3
              h-8
            "
            @click="showHelp = true"
          >
            <feather-icon name="life-buoy" class="w-4 h-4" />
            {{ t`Help Center` }}
          </button>
        </div>
        <button
          v-if="files?.length"
          class="
            text-sm
            bg-gray-100
            dark:bg-gray-890
            hover:bg-gray-200
            dark:hover:bg-gray-900
            rounded
            px-4
            py-1.5
            w-auto
            h-8
            no-scrollbar
            overflow-x-auto
            whitespace-nowrap
          "
          :disabled="creatingDemo"
          @click="createDemo"
        >
          {{ creatingDemo ? t`Please Wait` : t`Create Demo` }}
        </button>
      </div>
    </div>
    <Loading
      v-if="creatingDemo"
      :open="creatingDemo"
      :show-x="false"
      :full-width="true"
      :percent="creationPercent"
      :message="creationMessage"
    />

    <!-- Base Count Selection when Dev -->
    <Modal :open-modal="openModal" @closemodal="openModal = false">
      <div class="p-4 text-gray-900 dark:text-gray-100 w-form">
        <h2 class="text-xl font-semibold select-none">Set Base Count</h2>
        <p class="text-base mt-2">
          Base Count is a lower bound on the number of entries made when
          creating the dummy instance.
        </p>
        <div class="flex my-12 justify-center items-baseline gap-4 text-base">
          <label for="basecount" class="text-gray-600 dark:text-gray-400"
            >Base Count</label
          >
          <input
            v-model="baseCount"
            type="number"
            name="basecount"
            class="
              bg-gray-100
              dark:bg-gray-875
              focus:bg-gray-200
              dark:focus:bg-gray-890
              rounded-md
              px-2
              py-1
              outline-none
            "
          />
        </div>
        <div class="flex justify-between">
          <Button @click="openModal = false">Cancel</Button>
          <Button
            type="primary"
            @click="
              () => {
                openModal = false;
                startDummyInstanceSetup();
              }
            "
            >Create</Button
          >
        </div>
      </div>
    </Modal>

    <!-- Import Shop Data -->
    <ImportShopModal
      :open="showImport"
      :shop-names="(files ?? []).map((f) => f.companyName)"
      @close="showImport = false"
      @failed="setFiles"
      @created="shopImported"
    />

    <!-- Help Center -->
    <Modal :open-modal="showHelp" @closemodal="showHelp = false">
      <div class="w-form p-6">
        <HelpCenter />
        <div class="flex justify-end mt-4">
          <Button class="h-10 px-4" @click="showHelp = false">
            {{ t`Close` }}
          </Button>
        </div>
      </div>
    </Modal>
  </div>
</template>
<script lang="ts">
import { setupDummyInstance } from 'dummy';
import { t } from 'fyo';
import { Verb } from 'fyo/telemetry/types';
import { DateTime } from 'luxon';
import Button from 'src/components/Button.vue';
import LanguageSelector from 'src/components/Controls/LanguageSelector.vue';
import AppLogo from 'src/components/AppLogo.vue';
import FeatherIcon from 'src/components/FeatherIcon.vue';
import Loading from 'src/components/Loading.vue';
import Modal from 'src/components/Modal.vue';
import HelpCenter from 'src/components/HelpCenter.vue';
import ImportShopModal from 'src/components/ImportShopModal.vue';
import { fyo } from 'src/initFyo';
import { showDialog, showToast } from 'src/utils/interactive';
import { updateConfigFiles } from 'src/utils/misc';
import { getSelectedFilePath } from 'src/utils/ui';
import type { ConfigFilesWithModified } from 'utils/types';
import { defineComponent } from 'vue';

export default defineComponent({
  name: 'DatabaseSelector',
  components: {
    LanguageSelector,
    AppLogo,
    Loading,
    FeatherIcon,
    Modal,
    Button,
    HelpCenter,
    ImportShopModal,
  },
  emits: ['file-selected', 'new-database'],
  data() {
    return {
      showHelp: false,
      showImport: false,
      openModal: false,
      baseCount: 100,
      creationMessage: '',
      creationPercent: 0,
      creatingDemo: false,
      loadingDatabase: false,
      files: [],
      deletedShops: [],
    } as {
      showHelp: boolean;
      showImport: boolean;
      openModal: boolean;
      baseCount: number;
      creationMessage: string;
      creationPercent: number;
      creatingDemo: boolean;
      loadingDatabase: boolean;
      files: ConfigFilesWithModified[];
      deletedShops: { folder: string; companyName: string; daysLeft: number }[];
    };
  },
  async mounted() {
    await this.setFiles();

    const moved = await ipc.takeShopsMovedNotice();
    if (moved) {
      showToast({
        type: 'success',
        message: t`Your shops are now kept in a safe place. Nothing was lost.`,
        duration: 'very_long',
      });
    }

    if (fyo.store.isDevelopment) {
      // @ts-ignore
      window.ds = this;
    }
  },
  methods: {
    truncate(value: string) {
      if (value.length < 72) {
        return value;
      }

      return '...' + value.slice(value.length - 72);
    },
    formatDate(isoDate: string) {
      return DateTime.fromISO(isoDate).toRelative();
    },
    async deleteDb(i: number) {
      const file = this.files[i];
      const setFiles = this.setFiles.bind(this);

      await showDialog({
        title: t`Delete ${file.companyName}?`,
        detail: t`You can restore it from this screen for 30 days. After that it moves to the computer's Trash.`,
        type: 'warning',
        buttons: [
          {
            label: this.t`Yes`,
            async action() {
              const { error } = await ipc.trashShop(file.dbPath);
              if (error) {
                await showDialog({
                  title: t`Delete Failed`,
                  detail: t`Please close Kadai360, open it again and try once more.`,
                  type: 'error',
                });
              }
              await setFiles();
            },
            isPrimary: true,
          },
          {
            label: this.t`No`,
            action() {
              return null;
            },
            isEscape: true,
          },
        ],
      });
    },
    async createDemo() {
      if (!fyo.store.isDevelopment) {
        await this.startDummyInstanceSetup();
      } else {
        this.openModal = true;
      }
    },
    async startDummyInstanceSetup() {
      const filePath = await ipc.getDbDefaultPath('demo');

      this.creatingDemo = true;
      await setupDummyInstance(
        filePath,
        fyo,
        1,
        this.baseCount,
        (message, percent) => {
          this.creationMessage = message;
          this.creationPercent = percent;
        }
      );

      updateConfigFiles(fyo);
      await fyo.purgeCache();
      await this.setFiles();
      this.fyo.telemetry.log(Verb.Created, 'dummy-instance');
      this.creatingDemo = false;
      this.$emit('file-selected', filePath);
    },
    async restoreShop(folder: string) {
      const { error } = await ipc.restoreDeletedShop(folder);
      if (error) {
        await showDialog({
          title: t`Could not restore the shop`,
          detail: t`Please close Kadai360, open it again and try once more.`,
          type: 'error',
        });
      } else {
        showToast({ type: 'success', message: t`Shop restored` });
      }

      await this.setFiles();
    },
    async setFiles() {
      this.deletedShops = await ipc.getDeletedShops();
      const dbList = await ipc.getDbList();
      this.files = dbList?.sort(
        (a, b) => Date.parse(b.modified) - Date.parse(a.modified)
      );
    },
    newDatabase() {
      if (this.creatingDemo) {
        return;
      }

      this.$emit('new-database');
    },
    importShopData() {
      if (!this.creatingDemo) {
        this.showImport = true;
      }
    },
    shopImported(filePath: string) {
      this.showImport = false;
      this.emitFileSelected(filePath);
    },
    async existingDatabase() {
      if (this.creatingDemo) {
        return;
      }

      const selected = (await getSelectedFilePath())?.filePaths?.[0];
      if (!selected) {
        return;
      }

      // Copy the chosen file into the protected shop folder; the original
      // file stays as it is.
      const name = selected
        .split(/[\\/]/)
        .pop()
        ?.replace(/\.((books\.)?db|kadai)$/, '');
      const { data, error } = await ipc.importShop(selected, name || 'shop');
      if (error || typeof data !== 'string') {
        await showDialog({
          title: t`Cannot open file`,
          detail: t`This file is not a Kadai360 shop file, or it is damaged.`,
          type: 'error',
        });
        return;
      }

      this.emitFileSelected(data);
    },
    selectFile(file: ConfigFilesWithModified) {
      if (this.creatingDemo) {
        return;
      }

      this.emitFileSelected(file.dbPath);
    },
    emitFileSelected(filePath: string) {
      if (!filePath) {
        return;
      }

      this.$emit('file-selected', filePath);
    },
  },
});
</script>
