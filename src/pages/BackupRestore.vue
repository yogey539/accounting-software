<template>
  <div class="flex flex-col overflow-y-hidden">
    <PageHeader :title="t`Backup & Restore`" />
    <div
      class="
        flex-1
        overflow-y-auto
        custom-scroll custom-scroll-thumb1
        bg-gray-50
        dark:bg-gray-890
        p-4
        flex flex-col
        gap-4
      "
    >
      <!-- Reminder -->
      <div
        v-if="needsOutsideCopy"
        class="
          rounded-xl
          border border-yellow-300
          bg-yellow-50
          text-yellow-800
          px-4
          py-3
          flex
          items-center
          gap-3
        "
        role="alert"
      >
        <feather-icon name="alert-triangle" class="w-5 h-5 flex-shrink-0" />
        <p class="flex-1">{{ outsideReminderText }}</p>
      </div>

      <!-- Back up now -->
      <section class="card">
        <div class="flex items-center gap-4">
          <div class="tile bg-blue-100 text-blue-600">
            <feather-icon name="save" class="w-6 h-6" />
          </div>
          <div class="flex-1 min-w-0">
            <h2 class="text-lg font-bold text-blue-900 dark:text-gray-25">
              {{ t`Save a copy of your shop` }}
            </h2>
            <p class="text-gray-600 dark:text-gray-400">
              {{
                t`Kadai360 saves a copy every day by itself. Press the button to save one right now.`
              }}
            </p>
            <p v-if="lastBackup" class="text-sm text-gray-600 mt-1">
              {{ t`Last copy: ${friendlyDate(lastBackup.createdAt)}` }}
            </p>
          </div>
          <Button
            type="primary"
            class="h-10 px-4"
            :disabled="busy"
            @click="backupNow"
          >
            {{ busy ? t`Please Wait` : t`Back up now` }}
          </Button>
        </div>
      </section>

      <!-- Outside copy -->
      <section class="card">
        <div class="flex items-center gap-4">
          <div class="tile bg-green-100 text-green-600">
            <feather-icon name="hard-drive" class="w-6 h-6" />
          </div>
          <div class="flex-1 min-w-0">
            <h2 class="text-lg font-bold text-blue-900 dark:text-gray-25">
              {{ t`Keep a copy outside this computer` }}
            </h2>
            <p class="text-gray-600 dark:text-gray-400">
              {{
                t`Choose a pendrive or a Google Drive / OneDrive folder. Every copy is also saved there, so your data is safe even if this computer breaks.`
              }}
            </p>
            <p
              class="text-sm mt-1 truncate"
              :class="copyFolder ? 'text-green-700' : 'text-gray-600'"
              :title="copyFolder"
            >
              {{
                copyFolder
                  ? t`Saving to: ${copyFolder}`
                  : t`No folder chosen yet`
              }}
            </p>
          </div>
          <div class="flex gap-2 flex-shrink-0">
            <Button
              v-if="copyFolder"
              class="h-10 px-4"
              :title="t`Stop saving copies to this folder`"
              @click="setCopyFolder('')"
            >
              {{ t`Stop` }}
            </Button>
            <Button class="h-10 px-4" @click="chooseFolder">
              {{ copyFolder ? t`Change folder` : t`Choose folder` }}
            </Button>
          </div>
        </div>
      </section>

      <!-- Password lock -->
      <ShopPasswordSettings />

      <!-- Restore -->
      <section class="card">
        <div class="flex items-center gap-4 mb-3">
          <div class="tile bg-purple-100 text-purple-600">
            <feather-icon name="rotate-ccw" class="w-6 h-6" />
          </div>
          <div class="flex-1 min-w-0">
            <h2 class="text-lg font-bold text-blue-900 dark:text-gray-25">
              {{ t`Go back to an older copy` }}
            </h2>
            <p class="text-gray-600 dark:text-gray-400">
              {{
                t`If something went wrong, pick a copy from before it happened. Your current data is saved first, so nothing is lost.`
              }}
            </p>
          </div>
        </div>

        <p v-if="!backups.length" class="text-gray-600 py-4 text-center">
          {{ t`No copies yet. The first one is made today.` }}
        </p>
        <div
          v-for="b in backups"
          :key="b.file"
          class="
            flex
            items-center
            gap-4
            px-3
            py-2
            rounded-lg
            hover:bg-blue-50
            dark:hover:bg-gray-875
          "
        >
          <span
            class="
              text-xs
              font-semibold
              px-2
              py-1
              rounded-full
              w-28
              text-center
            "
            :class="kindClass(b.kind)"
          >
            {{ kindLabel(b.kind) }}
          </span>
          <p class="flex-1 min-w-0 truncate">
            {{ friendlyDate(b.createdAt) }}
          </p>
          <p class="text-sm text-gray-600 w-20 text-end">
            {{ friendlySize(b.size) }}
          </p>
          <Button
            class="h-8"
            :disabled="busy"
            :title="t`Replace the shop with this copy`"
            @click="restore(b)"
          >
            {{ t`Restore` }}
          </Button>
        </div>
      </section>
    </div>
  </div>
</template>
<script lang="ts">
import { t } from 'fyo';
import { DateTime } from 'luxon';
import Button from 'src/components/Button.vue';
import FeatherIcon from 'src/components/FeatherIcon.vue';
import PageHeader from 'src/components/PageHeader.vue';
import ShopPasswordSettings from 'src/components/ShopPasswordSettings.vue';
import { fyo } from 'src/initFyo';
import { showDialog, showToast } from 'src/utils/interactive';
import { defineComponent } from 'vue';

type Kind = 'daily' | 'weekly' | 'monthly' | 'before-change' | 'manual';
interface Backup {
  kind: Kind;
  file: string;
  createdAt: string;
  size: number;
}

const OUTSIDE_REMIND_DAYS = 7;

export default defineComponent({
  name: 'BackupRestore',
  components: { PageHeader, Button, FeatherIcon, ShopPasswordSettings },
  data() {
    return {
      backups: [] as Backup[],
      copyFolder: '',
      lastOutsideCopyAt: '',
      busy: false,
    };
  },
  computed: {
    dbPath(): string {
      return fyo.db.dbPath ?? '';
    },
    lastBackup(): Backup | undefined {
      return this.backups[0];
    },
    daysSinceOutsideCopy(): number | null {
      if (!this.lastOutsideCopyAt) {
        return null;
      }
      return Math.floor(
        (Date.now() - Date.parse(this.lastOutsideCopyAt)) / 86_400_000
      );
    },
    needsOutsideCopy(): boolean {
      const days = this.daysSinceOutsideCopy;
      return days === null || days >= OUTSIDE_REMIND_DAYS;
    },
    outsideReminderText(): string {
      if (!this.copyFolder) {
        return t`Your data is only on this computer. Choose a pendrive or Google Drive folder below to keep a safe copy.`;
      }
      return t`No copy has reached your outside folder for ${
        this.daysSinceOutsideCopy ?? OUTSIDE_REMIND_DAYS
      } days. Plug in the pendrive and press Back up now.`;
    },
  },
  async mounted() {
    await this.refresh();
  },
  methods: {
    async refresh() {
      const settings = await ipc.getBackupSettings();
      this.copyFolder = settings.copyFolder;
      this.lastOutsideCopyAt = settings.lastOutsideCopyAt;
      this.backups = this.dbPath
        ? ((await ipc.listBackups(this.dbPath)) as Backup[])
        : [];
    },
    kindLabel(kind: Kind) {
      return {
        daily: t`Daily`,
        weekly: t`Weekly`,
        monthly: t`Monthly`,
        'before-change': t`Before a change`,
        manual: t`Saved by you`,
      }[kind];
    },
    kindClass(kind: Kind) {
      return {
        daily: 'bg-blue-100 text-blue-700',
        weekly: 'bg-teal-100 text-teal-700',
        monthly: 'bg-purple-100 text-purple-700',
        'before-change': 'bg-orange-100 text-orange-700',
        manual: 'bg-green-100 text-green-700',
      }[kind];
    },
    friendlyDate(iso: string) {
      const d = DateTime.fromISO(iso);
      const time = d.toFormat('h:mm a');
      const today = DateTime.now().startOf('day');
      if (d >= today) {
        return t`Today ${time}`;
      }
      if (d >= today.minus({ days: 1 })) {
        return t`Yesterday ${time}`;
      }
      return d.toFormat('d LLL yyyy, h:mm a');
    },
    friendlySize(bytes: number) {
      if (bytes > 1024 * 1024) {
        return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
      }
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    },
    async backupNow() {
      this.busy = true;
      const { data, error } = await ipc.backupShop(this.dbPath, 'manual');
      this.busy = false;

      if (error) {
        await showDialog({
          title: t`Could not save a copy`,
          detail: t`Please close Kadai360, open it again and try once more.`,
          type: 'error',
        });
      } else {
        const copied = (data as { copiedOutside?: boolean })?.copiedOutside;
        showToast({
          type: 'success',
          message:
            this.copyFolder && !copied
              ? t`Copy saved on this computer. The outside folder was not found; is the pendrive plugged in?`
              : t`Copy saved`,
        });
      }
      await this.refresh();
    },
    async chooseFolder() {
      const { filePaths, canceled } = await ipc.getOpenFilePath({
        title: t`Choose where to keep copies`,
        properties: ['openDirectory', 'createDirectory'],
      });
      if (canceled || !filePaths?.[0]) {
        return;
      }
      await this.setCopyFolder(filePaths[0]);
      await this.backupNow();
    },
    async setCopyFolder(folder: string) {
      await ipc.setBackupCopyFolder(folder);
      await this.refresh();
    },
    async restore(b: Backup) {
      const dbPath = this.dbPath;
      const label = this.friendlyDate(b.createdAt);
      await showDialog({
        title: t`Go back to the copy from ${label}?`,
        detail: t`Anything entered after that time will be replaced. Your current data is saved first as a "Before a change" copy, so you can undo this.`,
        type: 'warning',
        buttons: [
          {
            label: t`Yes, restore`,
            isPrimary: true,
            async action() {
              const { error } = await ipc.restoreBackup(dbPath, b.file);
              if (error) {
                await showDialog({
                  title: t`Could not restore`,
                  detail: t`This copy is damaged. Please choose another one.`,
                  type: 'error',
                });
                ipc.reloadWindow();
                return;
              }
              ipc.reloadWindow();
            },
          },
          { label: t`No`, action: () => null, isEscape: true },
        ],
      });
    },
  },
});
</script>
<style scoped>
.card {
  @apply bg-white dark:bg-gray-875 rounded-xl border border-blue-200 dark:border-gray-800 shadow-sm p-4;
}
.tile {
  @apply w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0;
}
</style>
