<template>
  <div class="flex flex-col overflow-y-hidden">
    <PageHeader :title="t`Set Up Your Workspace`" />
    <div
      class="
        flex-1
        overflow-y-auto overflow-x-hidden
        custom-scroll custom-scroll-thumb1
        bg-gray-50
        dark:bg-gray-890
      "
    >
      <div v-for="section in sections" :key="section.label" class="p-4 pb-2">
        <h2
          class="
            text-lg
            font-bold
            text-blue-900
            dark:text-gray-25
            flex
            items-center
            gap-2
          "
        >
          <span class="w-1.5 h-5 rounded-full bg-blue-500"></span>
          {{ section.label }}
        </h2>
        <div class="flex mt-3 gap-4">
          <div
            v-for="item in section.items"
            :key="item.label"
            class="w-full md:w-1/3 sm:w-1/2"
          >
            <div
              class="
                flex flex-col
                justify-between
                h-44
                p-4
                border
                rounded-xl
                shadow-sm
                transition-shadow
                hover:shadow-md
                dark:border-gray-800 dark:text-gray-50 dark:bg-gray-875
              "
              :class="
                isCompleted(item)
                  ? 'bg-green-50 border-green-300'
                  : 'bg-white border-blue-200'
              "
            >
              <div>
                <div class="flex items-center gap-3 mb-2">
                  <span
                    class="
                      w-9
                      h-9
                      rounded-lg
                      flex
                      items-center
                      justify-center
                      flex-shrink-0
                    "
                    :class="isCompleted(item) ? 'bg-green-100' : 'bg-blue-100'"
                  >
                    <feather-icon
                      :name="isCompleted(item) ? 'check' : 'arrow-right'"
                      class="w-5 h-5"
                      :class="
                        isCompleted(item) ? 'text-green-700' : 'text-blue-600'
                      "
                    />
                  </span>
                  <h3 class="font-semibold text-blue-900 dark:text-gray-25">
                    {{ item.label }}
                  </h3>
                </div>
                <p class="text-sm text-gray-700 dark:text-gray-400">
                  {{ item.description }}
                </p>
              </div>
              <div class="flex mt-2">
                <Button
                  v-if="item.action && !isCompleted(item)"
                  class="leading-tight text-base"
                  type="primary"
                  @click="handleAction(item)"
                >
                  {{ t`Set Up` }}
                </Button>
                <span
                  v-else-if="isCompleted(item)"
                  class="text-sm font-semibold text-green-700"
                >
                  {{ t`Done` }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { DocValue } from 'fyo/core/types';
import Button from 'src/components/Button.vue';
import Icon from 'src/components/Icon.vue';
import PageHeader from 'src/components/PageHeader.vue';
import { fyo } from 'src/initFyo';
import { getGetStartedConfig } from 'src/utils/getStartedConfig';
import { GetStartedConfigItem } from 'src/utils/types';
import { Component, defineComponent, h } from 'vue';

type ListItem = GetStartedConfigItem['items'][number];

export default defineComponent({
  name: 'GetStarted',
  components: {
    PageHeader,
    Button,
  },
  props: {
    darkMode: { type: Boolean, default: false },
  },
  data() {
    return {
      activeCard: null as string | null,
      sections: getGetStartedConfig(),
    };
  },
  async activated() {
    await fyo.doc.getDoc('GetStarted');
    await this.checkForCompletedTasks();
  },
  methods: {
    async handleDocumentation({ key }: ListItem) {
      // Outside help pages are not opened; Kadai360 has its own page help.

      switch (key) {
        case 'Opening Balances':
          await this.updateChecks({ openingBalanceChecked: true });
          break;
      }
    },
    async handleAction({ key, action }: ListItem) {
      if (action) {
        action();
        this.activeCard = null;
      }

      switch (key) {
        case 'Print':
          await this.updateChecks({ printSetup: true });
          break;
        case 'General':
          await this.updateChecks({ companySetup: true });
          break;
        case 'System':
          await this.updateChecks({ systemSetup: true });
          break;
        case 'Review Accounts':
          await this.updateChecks({ chartOfAccountsReviewed: true });
          break;
        case 'Add Taxes':
          await this.updateChecks({ taxesAdded: true });
          break;
      }
    },
    async checkIsOnboardingComplete() {
      if (fyo.singles.GetStarted?.onboardingComplete) {
        return true;
      }

      const doc = await fyo.doc.getDoc('GetStarted');
      const onboardingComplete = fyo.schemaMap.GetStarted?.fields
        .filter(({ fieldname }) => fieldname !== 'onboardingComplete')
        .map(({ fieldname }) => doc.get(fieldname))
        .every(Boolean);

      if (onboardingComplete) {
        await this.updateChecks({ onboardingComplete });
        const systemSettings = await fyo.doc.getDoc('SystemSettings');
        await systemSettings.set('hideGetStarted', true);
        await systemSettings.sync();
      }

      return onboardingComplete;
    },
    async checkForCompletedTasks() {
      let toUpdate: Record<string, DocValue> = {};
      if (await this.checkIsOnboardingComplete()) {
        return;
      }

      if (!fyo.singles.GetStarted?.salesItemCreated) {
        const count = await fyo.db.count('Item', { filters: { for: 'Sales' } });
        toUpdate.salesItemCreated = count > 0;
      }

      if (!fyo.singles.GetStarted?.purchaseItemCreated) {
        const count = await fyo.db.count('Item', {
          filters: { for: 'Purchases' },
        });
        toUpdate.purchaseItemCreated = count > 0;
      }

      if (!fyo.singles.GetStarted?.invoiceCreated) {
        const count = await fyo.db.count('SalesInvoice');
        toUpdate.invoiceCreated = count > 0;
      }

      if (!fyo.singles.GetStarted?.customerCreated) {
        const count = await fyo.db.count('Party', {
          filters: { role: 'Customer' },
        });
        toUpdate.customerCreated = count > 0;
      }

      if (!fyo.singles.GetStarted?.billCreated) {
        const count = await fyo.db.count('SalesInvoice');
        toUpdate.billCreated = count > 0;
      }

      if (!fyo.singles.GetStarted?.supplierCreated) {
        const count = await fyo.db.count('Party', {
          filters: { role: 'Supplier' },
        });
        toUpdate.supplierCreated = count > 0;
      }
      await this.updateChecks(toUpdate);
    },
    async updateChecks(toUpdate: Record<string, DocValue>) {
      await fyo.singles.GetStarted?.setAndSync(toUpdate);
      await fyo.doc.getDoc('GetStarted');
    },
    isCompleted(item: ListItem) {
      return fyo.singles.GetStarted?.get(item.fieldname) || false;
    },
    getIconComponent(item: ListItem) {
      let completed = fyo.singles.GetStarted?.[item.fieldname] || false;
      let name = completed ? 'green-check' : item.icon;
      let size = completed ? '24' : '18';
      return {
        name,
        render() {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
          return h(Icon, {
            ...Object.assign(
              {
                name,
                size,
              },
              this.$attrs
            ),
          });
        },
      } as Component;
    },
  },
});
</script>
