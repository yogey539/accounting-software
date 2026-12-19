<template>
  <Modal :open-modal="open" @closemodal="close">
    <div class="w-form p-6 flex flex-col gap-4 text-gray-900 dark:text-gray-25">
      <div class="flex items-center gap-3">
        <div
          class="
            w-10
            h-10
            rounded-xl
            bg-blue-100
            text-blue-600
            flex-center flex-shrink-0
          "
        >
          <feather-icon :name="icon" class="w-5 h-5" />
        </div>
        <h2 class="text-xl font-bold text-blue-900 dark:text-gray-25">
          {{ title }}
        </h2>
      </div>

      <!-- 1. What this does -->
      <ol v-if="step === 'start'" class="list-decimal ps-5 space-y-2">
        <li>{{ t`Press Choose File and pick the shop file you were given.` }}</li>
        <li>{{ t`Check the shop name and details.` }}</li>
        <li>{{ t`Press Create Shop. Your new shop opens, ready to use.` }}</li>
      </ol>
      <p v-if="step === 'start'" class="text-gray-600 dark:text-gray-400">
        {{ t`This always makes a new shop. Your other shops are not changed.` }}
      </p>

      <!-- 2a. Something is wrong in the file -->
      <template v-if="step === 'problems'">
        <p>{{ t`Nothing was created. Please correct the file:` }}</p>
        <ul
          class="
            list-disc
            ps-8
            pe-3
            py-2
            rounded-lg
            border border-red-200
            bg-red-50
            text-red-700
            overflow-y-auto
            space-y-1
          "
          style="max-height: 260px"
          role="alert"
        >
          <li v-for="problem in problems" :key="problem" class="break-words">
            {{ problem }}
          </li>
        </ul>
      </template>

      <!-- 2b. Check the details -->
      <template v-if="step === 'check'">
        <div
          class="
            rounded-xl
            border border-blue-200
            dark:border-gray-800
            divide-y divide-blue-100
            dark:divide-gray-800
          "
        >
          <div
            v-for="row in rows"
            :key="row.label"
            class="px-4 py-2 flex justify-between gap-4"
          >
            <span class="text-gray-600 dark:text-gray-400 flex-shrink-0">
              {{ row.label }}
            </span>
            <span class="font-semibold text-end break-words min-w-0">
              {{ row.value }}
            </span>
          </div>
        </div>
        <p
          v-if="sameName"
          class="
            rounded-lg
            border border-yellow-300
            bg-yellow-50
            text-yellow-800
            px-3
            py-2
          "
          role="alert"
        >
          {{
            t`You already have a shop with this name. You will then have two.`
          }}
        </p>
      </template>

      <!-- 3. Working -->
      <p v-if="step === 'busy'" role="status">{{ message }}</p>

      <div v-if="step !== 'busy'" class="flex justify-end gap-2">
        <Button class="h-10 px-4" @click="close">{{ t`Cancel` }}</Button>
        <Button
          :type="step === 'check' ? 'secondary' : 'primary'"
          class="h-10 px-4"
          @click="chooseFile"
        >
          {{ step === 'start' ? t`Choose File` : t`Choose another file` }}
        </Button>
        <Button
          v-if="step === 'check'"
          type="primary"
          class="h-10 px-4"
          @click="create"
        >
          {{ t`Create Shop` }}
        </Button>
      </div>
    </div>
  </Modal>
</template>
<script lang="ts">
import { t } from 'fyo';
import { fyo } from 'src/initFyo';
import { createShop } from 'src/shopImport/createShop';
import { parseShopData } from 'src/shopImport/parseShopData';
import type { ShopData } from 'src/shopImport/types';
import { updateConfigFiles } from 'src/utils/misc';
import { defineComponent, PropType } from 'vue';
import Button from './Button.vue';
import FeatherIcon from './FeatherIcon.vue';
import Modal from './Modal.vue';

type Step = 'start' | 'problems' | 'check' | 'busy';

/** Makes a whole new shop from a shop data (JSON) file. */
export default defineComponent({
  name: 'ImportShopModal',
  components: { Modal, Button, FeatherIcon },
  props: {
    open: { type: Boolean, default: false },
    shopNames: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['close', 'created', 'failed'],
  data() {
    return { step: 'start', problems: [], data: null, message: '' } as {
      step: Step;
      problems: string[];
      data: ShopData | null;
      message: string;
    };
  },
  computed: {
    title(): string {
      return {
        start: t`Import Shop Data`,
        problems: t`This file has a problem`,
        check: t`Is this correct?`,
        busy: t`Please Wait`,
      }[this.step];
    },
    icon(): string {
      return {
        start: 'info',
        problems: 'alert-triangle',
        check: 'check-circle',
        busy: 'clock',
      }[this.step];
    },
    sameName(): boolean {
      return this.shopNames.includes(this.data?.company.name ?? '');
    },
    rows(): { label: string; value: string | number }[] {
      const data = this.data;
      if (!data) {
        return [];
      }

      return [
        { label: t`Shop name`, value: data.company.name },
        { label: t`GST number`, value: data.company.gstin || '-' },
        { label: t`Place`, value: data.company.address?.city || '-' },
        { label: t`Customers`, value: data.customers.length },
        { label: t`Suppliers`, value: data.suppliers.length },
        { label: t`Items`, value: data.items.length },
        { label: t`Sales Invoices`, value: data.sampleBills.length },
      ];
    },
  },
  watch: {
    open(value: boolean) {
      if (value) {
        this.step = 'start';
        this.data = null;
        this.problems = [];
      }
    },
  },
  methods: {
    close() {
      if (this.step !== 'busy') {
        this.$emit('close');
      }
    },
    async chooseFile() {
      const { success, canceled, data } = await ipc.selectFile({
        title: t`Select File`,
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });
      if (canceled || !success) {
        return;
      }

      const result = parseShopData(new TextDecoder().decode(data));
      this.data = result.data ?? null;
      this.problems = result.problems;
      this.step = result.data ? 'check' : 'problems';
    },
    async create() {
      const data = this.data;
      if (!data || this.step === 'busy') {
        return;
      }

      this.step = 'busy';
      this.message = t`Creating your shop`;
      let filePath = '';
      try {
        filePath = await ipc.getDbDefaultPath(data.company.name);
        await createShop(filePath, data, fyo, (message) => {
          this.message = message;
        });
        updateConfigFiles(fyo);
        await fyo.purgeCache();
      } catch (error) {
        await this.clearFailed(filePath);
        this.problems = [
          error instanceof Error ? error.message : String(error),
        ];
        this.step = 'problems';
        this.$emit('failed');
        return;
      }

      this.$emit('created', filePath);
    },
    /** A half-made shop must not be left in the shop list. */
    async clearFailed(filePath: string) {
      try {
        await fyo.purgeCache();
      } catch {
        // Nothing was open.
      }
      if (filePath) {
        await ipc.trashShop(filePath);
      }
    },
  },
});
</script>
