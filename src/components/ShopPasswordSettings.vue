<template>
  <div>
      <!-- Password lock -->
      <section class="card">
        <div class="flex items-center gap-4">
          <div
            class="tile"
            :class="
              lock.locked
                ? 'bg-green-100 text-green-600'
                : 'bg-gray-100 text-gray-600'
            "
          >
            <feather-icon
              :name="lock.locked ? 'lock' : 'unlock'"
              class="w-6 h-6"
            />
          </div>
          <div class="flex-1 min-w-0">
            <h2 class="text-lg font-bold text-blue-900 dark:text-gray-25">
              {{ t`Password lock` }}
            </h2>
            <p class="text-gray-600 dark:text-gray-400">
              {{
                t`With a password, nobody can read your shop's accounts if the file is copied to another computer. Photos and attached files are not locked.`
              }}
            </p>
            <p
              class="text-sm mt-1 font-semibold"
              :class="lock.locked ? 'text-green-700' : 'text-gray-600'"
            >
              {{
                lock.locked
                  ? t`This shop is locked with a password`
                  : t`No password set`
              }}
            </p>
          </div>
          <div class="flex gap-2 flex-shrink-0">
            <template v-if="lock.locked">
              <Button class="h-10 px-4" @click="openPassword('remove')">
                {{ t`Remove lock` }}
              </Button>
              <Button class="h-10 px-4" @click="openPassword('change')">
                {{ t`Change password` }}
              </Button>
            </template>
            <Button
              v-else
              type="primary"
              class="h-10 px-4"
              @click="openPassword('set')"
            >
              {{ t`Set a password` }}
            </Button>
          </div>
        </div>
      </section>

    <PasswordModal
      :open="password.open"
      :mode="password.mode"
      :shop-name="shopName"
      :busy="password.busy"
      :external-error="password.error"
      @submit="submitPassword"
      @cancel="password.open = false"
    />
  </div>
</template>
<script lang="ts">
import { t } from 'fyo';
import Button from 'src/components/Button.vue';
import FeatherIcon from 'src/components/FeatherIcon.vue';
import PasswordModal from 'src/components/PasswordModal.vue';
import { fyo } from 'src/initFyo';
import { showToast } from 'src/utils/interactive';
import type { PasswordMode, PasswordResult } from 'src/utils/types';
import { defineComponent } from 'vue';

/** Shop password lock: set, change or remove the shop's password. */
export default defineComponent({
  name: 'ShopPasswordSettings',
  components: { Button, FeatherIcon, PasswordModal },
  data() {
    return {
      lock: { locked: false },
      password: {
        open: false,
        busy: false,
        error: '',
        mode: 'set' as PasswordMode,
      },
    };
  },
  computed: {
    shopName(): string {
      return (fyo.singles.AccountingSettings?.companyName as string) ?? '';
    },
    dbPath(): string {
      return fyo.db.dbPath ?? '';
    },
  },
  async mounted() {
    if (this.dbPath) {
      this.lock = await ipc.getShopLockState(this.dbPath);
    }
  },
  methods: {
    openPassword(mode: PasswordMode) {
      this.password.mode = mode;
      this.password.error = '';
      this.password.busy = false;
      this.password.open = true;
    },
    async submitPassword(result: PasswordResult) {
      const mode = this.password.mode;
      this.password.busy = true;
      this.password.error = '';

      const { data, error } = await ipc.setShopPassword(
        this.dbPath,
        mode === 'set' ? null : result.current,
        mode === 'remove' ? null : result.next,
        result.remember
      );
      this.password.busy = false;
      const outcome = data as
        | { ok: boolean; reason: string | null; skipped: number }
        | undefined;

      if (error || !outcome) {
        this.password.error = t`Something went wrong. Nothing was changed.`;
        return;
      }

      if (!outcome.ok) {
        this.password.error = t`Wrong password. Please try again.`;
        return;
      }

      this.password.open = false;
      showToast({
        type: 'success',
        message:
          mode === 'remove'
            ? t`Password lock removed`
            : t`Shop locked with the password`,
      });

      // The shop was closed to change its lock; open it again.
      setTimeout(() => ipc.reloadWindow(), 800);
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
