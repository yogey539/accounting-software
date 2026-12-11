<template>
  <FormContainer :use-full-width="useFullWidth">
    <template v-if="hasDoc" #header-left>
      <Barcode
        v-if="canShowBarcode"
        class="h-8"
        @item-selected="(name:string) => {
          // @ts-ignore
          doc?.addItem(name);
        }"
      />
      <ExchangeRate
        v-if="canShowExchangeRate"
        :disabled="doc?.isSubmitted || doc?.isCancelled"
        :from-currency="fromCurrency"
        :to-currency="toCurrency"
        :exchange-rate="exchangeRate"
        @change="
          async (exchangeRate: number) =>
            await doc.set('exchangeRate', exchangeRate)
        "
      />
      <p
        v-if="schema.label && !(canShowBarcode || canShowExchangeRate)"
        class="
          text-xl
          font-semibold
          items-center
          text-gray-600
          whitespace-nowrap
          truncate
        "
      >
        {{ schema.label }}
      </p>
    </template>
    <template v-if="hasDoc" #header>
      <!-- Main actions as clear labelled buttons -->
      <Button
        v-for="act of mainActions"
        :key="act.label"
        :icon="true"
        :type="act.highlight ? 'primary' : 'secondary'"
        :background="!act.highlight"
        class="gap-1"
        :class="act.highlight ? 'h-8 bg-green-600 hover:bg-green-700' : ''"
        :title="act.hint"
        @click="runAction(act)"
      >
        <feather-icon :name="act.icon" class="w-4 h-4" />
        {{ act.label }}
      </Button>
      <Button
        v-if="canPrint"
        ref="printButton"
        :icon="true"
        class="gap-1"
        :title="t`Open Print View`"
        @click="routeTo(`/print/${doc.schemaName}/${doc.name}`)"
      >
        <feather-icon name="printer" class="w-4 h-4"></feather-icon>
        <span v-if="!sidePanelOpen">{{ t`Print` }}</span>
      </Button>
      <Button
        v-if="canShowLinks"
        :icon="true"
        class="gap-1"
        :title="t`See bills and payments connected to this one`"
        @click="showLinks = true"
      >
        <feather-icon name="link" class="w-4 h-4"></feather-icon>
        <span v-if="!sidePanelOpen">{{ t`Related` }}</span>
      </Button>
      <!-- Less common actions in one clearly named menu -->
      <DropdownWithActions v-if="moreActions.length" :actions="moreActions">
        <span class="flex items-center gap-1">
          <feather-icon name="menu" class="w-4 h-4" />
          {{ t`More` }}
          <feather-icon name="chevron-down" class="w-3 h-3" />
        </span>
      </DropdownWithActions>
      <Button
        v-if="!sidePanelOpen"
        :icon="true"
        class="gap-1"
        :title="
          useFullWidth
            ? t`Show the form in a smaller box`
            : t`Show the form using the full screen`
        "
        @click="toggleWidth"
      >
        <feather-icon
          :name="useFullWidth ? 'minimize-2' : 'maximize-2'"
          class="w-4 h-4"
        ></feather-icon>
        {{ useFullWidth ? t`Small view` : t`Full view` }}
      </Button>
      <Button
        v-if="doc?.canSave"
        type="primary"
        :icon="true"
        class="gap-1"
        :title="t`Save your changes. You can still edit after saving.`"
        @click="sync"
      >
        <feather-icon name="save" class="w-4 h-4" />
        {{ t`Save` }}
      </Button>
      <Button
        v-else-if="doc?.canSubmit"
        type="primary"
        :icon="true"
        :background="false"
        class="gap-1 h-8 bg-green-600 hover:bg-green-700"
        :title="t`Make it final. After this it cannot be changed.`"
        @click="submit"
      >
        <feather-icon name="check-circle" class="w-4 h-4" />
        {{ t`Submit` }}
      </Button>
    </template>
    <template #body>
      <FormHeader
        :form-title="title"
        class="
          sticky
          top-0
          bg-white
          dark:bg-gray-890
          border-b
          dark:border-gray-800
        "
      >
        <StatusPill v-if="hasDoc" :doc="doc" />
      </FormHeader>

      <!-- Section Container -->
      <div
        v-if="hasDoc"
        class="overflow-auto custom-scroll custom-scroll-thumb1"
      >
        <CommonFormSection
          v-for="([n, fields], idx) in activeGroup.entries()"
          :key="n + idx"
          ref="section"
          class="p-4"
          :class="
            idx !== 0 && activeGroup.size > 1
              ? 'border-t dark:border-gray-800'
              : ''
          "
          :show-title="activeGroup.size > 1 && n !== t`Default`"
          :title="n"
          :fields="fields"
          :doc="doc"
          :errors="errors"
          @editrow="(doc: Doc) => showRowEditForm(doc)"
          @value-change="onValueChange"
          @row-change="updateGroupedFields"
        />
      </div>

      <!-- Tab Bar -->
      <div
        v-if="groupedFields && groupedFields.size > 1"
        class="
          mt-auto
          px-4
          pb-4
          flex
          gap-8
          border-t
          dark:border-gray-800
          flex-shrink-0
          sticky
          bottom-0
          bg-white
          dark:bg-gray-875
        "
      >
        <div
          v-for="key of groupedFields.keys()"
          :key="key"
          class="text-sm cursor-pointer"
          :class="
            key === activeTab
              ? 'text-gray-900 dark:text-gray-25 font-semibold border-t-2 border-gray-800 dark:border-gray-100'
              : 'text-gray-700 dark:text-gray-200 '
          "
          :style="{
            paddingTop: key === activeTab ? 'calc(1rem - 2px)' : '1rem',
          }"
          @click="activeTab = key"
        >
          {{ key }}
        </div>
      </div>
    </template>
    <template #quickedit>
      <Transition name="quickedit">
        <LinkedEntries
          v-if="showLinks && canShowLinks"
          :doc="doc"
          @close="showLinks = false"
        />
      </Transition>
      <Transition name="quickedit">
        <RowEditForm
          v-if="row && !showLinks"
          :doc="doc"
          :fieldname="row.fieldname"
          :index="row.index"
          @previous="(i:number) => row!.index = i"
          @next="(i:number) => row!.index = i"
          @close="() => (row = null)"
        />
      </Transition>
    </template>
  </FormContainer>
</template>
<script lang="ts">
import { DocValue } from 'fyo/core/types';
import { Doc } from 'fyo/model/doc';
import { DEFAULT_CURRENCY } from 'fyo/utils/consts';
import { ValidationError } from 'fyo/utils/errors';
import { getDocStatus } from 'models/helpers';
import { ModelNameEnum } from 'models/types';
import { Field, Schema } from 'schemas/types';
import Button from 'src/components/Button.vue';
import Barcode from 'src/components/Controls/Barcode.vue';
import ExchangeRate from 'src/components/Controls/ExchangeRate.vue';
import DropdownWithActions from 'src/components/DropdownWithActions.vue';
import FormContainer from 'src/components/FormContainer.vue';
import FormHeader from 'src/components/FormHeader.vue';
import StatusPill from 'src/components/StatusPill.vue';
import { getErrorMessage } from 'src/utils';
import { shortcutsKey } from 'src/utils/injectionKeys';
import { docsPathMap } from 'src/utils/misc';
import { docsPathRef } from 'src/utils/refs';
import { ActionGroup, DocRef, UIGroupedFields } from 'src/utils/types';
import { Action } from 'fyo/model/types';

type FriendlyAction = Action & {
  icon: string;
  hint: string;
  main: boolean;
  highlight: boolean;
};
import {
  commonDocSubmit,
  commonDocSync,
  getDocFromNameIfExistsElseNew,
  getFieldsGroupedByTabAndSection,
  getFormRoute,
  getActionsForDoc,
  getGroupedActionsForDoc,
  isPrintable,
  routeTo,
} from 'src/utils/ui';
import { useDocShortcuts } from 'src/utils/vueUtils';
import { computed, defineComponent, inject, nextTick, ref } from 'vue';
import CommonFormSection from './CommonFormSection.vue';
import LinkedEntries from './LinkedEntries.vue';
import RowEditForm from './RowEditForm.vue';

export default defineComponent({
  components: {
    FormContainer,
    FormHeader,
    CommonFormSection,
    Button,
    DropdownWithActions,
    Barcode,
    ExchangeRate,
    LinkedEntries,
    RowEditForm,
    StatusPill,
  },
  provide() {
    return {
      doc: computed(() => this.docOrNull),
    };
  },
  props: {
    name: { type: String, default: '' },
    schemaName: { type: String, default: ModelNameEnum.SalesInvoice },
  },
  setup() {
    const shortcuts = inject(shortcutsKey);
    const docOrNull = ref(null) as DocRef;
    let context = 'CommonForm';
    if (shortcuts) {
      context = useDocShortcuts(shortcuts, docOrNull, 'CommonForm', true);
    }

    return {
      docOrNull,
      shortcuts,
      context,
      printButton: ref<InstanceType<typeof Button> | null>(null),
    };
  },
  data() {
    return {
      errors: {},
      activeTab: this.t`Default`,
      groupedFields: null,
      isPrintable: false,
      showLinks: false,
      useFullWidth: true,
      row: null,
    } as {
      errors: Record<string, string>;
      activeTab: string;
      groupedFields: null | UIGroupedFields;
      isPrintable: boolean;
      showLinks: boolean;
      useFullWidth: boolean;
      row: null | { index: number; fieldname: string };
    };
  },
  computed: {
    canShowBarcode(): boolean {
      if (!this.fyo.singles.InventorySettings?.enableBarcodes) {
        return false;
      }

      if (!this.hasDoc) {
        return false;
      }

      if (this.doc.isSubmitted || this.doc.isCancelled) {
        return false;
      }

      // @ts-ignore
      return typeof this.doc?.addItem === 'function';
    },
    canShowExchangeRate(): boolean {
      return this.hasDoc && !!this.doc.isMultiCurrency;
    },
    exchangeRate(): number {
      if (!this.hasDoc || typeof this.doc.exchangeRate !== 'number') {
        return 1;
      }

      return this.doc.exchangeRate;
    },
    fromCurrency(): string {
      const currency = this.doc?.currency;
      if (typeof currency !== 'string') {
        return this.toCurrency;
      }

      return currency;
    },
    toCurrency(): string {
      const currency = this.fyo.singles.SystemSettings?.currency;
      if (typeof currency !== 'string') {
        return DEFAULT_CURRENCY;
      }

      return currency;
    },
    canPrint(): boolean {
      if (!this.hasDoc) {
        return false;
      }

      return !this.doc.isCancelled && !this.doc.dirty && this.isPrintable;
    },
    canShowLinks(): boolean {
      if (!this.hasDoc) {
        return false;
      }

      if (this.doc.schema.isSubmittable && !this.doc.isSubmitted) {
        return false;
      }

      return this.doc.inserted;
    },
    hasDoc(): boolean {
      return this.docOrNull instanceof Doc;
    },
    status(): string {
      if (!this.hasDoc) {
        return '';
      }

      return getDocStatus(this.doc);
    },
    doc(): Doc {
      const doc = this.docOrNull;
      if (!doc) {
        throw new ValidationError(
          this.t`Doc ${this.schema.label} ${this.name} not set`
        );
      }
      return doc;
    },
    title(): string {
      if (this.schema.isSubmittable && this.docOrNull?.notInserted) {
        return this.t`New Entry`;
      }

      return this.docOrNull?.name || this.t`New Entry`;
    },
    schema(): Schema {
      const schema = this.fyo.schemaMap[this.schemaName];
      if (!schema) {
        throw new ValidationError(`no schema found with ${this.schemaName}`);
      }

      return schema;
    },
    activeGroup(): Map<string, Field[]> {
      if (!this.groupedFields) {
        return new Map();
      }

      const group = this.groupedFields.get(this.activeTab);
      if (!group) {
        const tab = [...this.groupedFields.keys()][0];
        return this.groupedFields.get(tab) ?? new Map<string, Field[]>();
      }

      return group;
    },
    groupedActions(): ActionGroup[] {
      if (!this.hasDoc) {
        return [];
      }

      return getGroupedActionsForDoc(this.doc);
    },
    allActions(): FriendlyAction[] {
      const isPurchase = [
        ModelNameEnum.PurchaseInvoice,
        ModelNameEnum.PurchaseReceipt,
      ].includes(this.doc?.schemaName as ModelNameEnum);
      const map: Record<
        string,
        {
          label: string;
          icon: string;
          hint: string;
          main?: boolean;
          highlight?: boolean;
        }
      > = {
        [this.t`Payment`]: isPurchase
          ? {
              label: this.t`Pay Supplier`,
              icon: 'dollar-sign',
              hint: this.t`Record money you paid for this bill`,
              main: true,
              highlight: true,
            }
          : {
              label: this.t`Receive Payment`,
              icon: 'dollar-sign',
              hint: this.t`Record money the customer paid for this bill`,
              main: true,
              highlight: true,
            },
        [this.t`Return`]: {
          label: this.t`Return Items`,
          icon: 'corner-up-left',
          hint: this.t`Make a return bill for items sent back`,
          main: true,
        },
        [this.t`Shipment`]: {
          label: this.t`Send Goods`,
          icon: 'truck',
          hint: this.t`Record that the items left your shop`,
          main: true,
        },
        [this.t`Purchase Receipt`]: {
          label: this.t`Receive Goods`,
          icon: 'package',
          hint: this.t`Record that the items reached your shop`,
          main: true,
        },
        [this.t`Sales Invoice`]: {
          label: this.t`Make Sales Bill`,
          icon: 'file-plus',
          hint: this.t`Make a new sales bill from this`,
          main: true,
        },
        [this.t`Purchase Invoice`]: {
          label: this.t`Make Purchase Bill`,
          icon: 'file-plus',
          hint: this.t`Make a new purchase bill from this`,
          main: true,
        },
        [this.t`Customer`]: {
          label: this.t`Make Customer`,
          icon: 'user-plus',
          hint: this.t`Turn this lead into a customer`,
          main: true,
        },
        [this.t`Sales Quote`]: {
          label: this.t`Make Quote`,
          icon: 'file-text',
          hint: this.t`Make a price quote from this`,
          main: true,
        },
        [this.t`Duplicate`]: {
          label: this.t`Make a copy`,
          icon: 'copy',
          hint: '',
        },
        [this.t`New Entry`]: {
          label: this.t`Start a new one`,
          icon: 'plus',
          hint: '',
        },
        [this.t`Accounting Entries`]: {
          label: this.t`See account entries`,
          icon: 'book-open',
          hint: '',
        },
        [this.t`Stock Entries`]: {
          label: this.t`See stock entries`,
          icon: 'box',
          hint: '',
        },
        [this.t`General Ledger`]: {
          label: this.t`See all transactions`,
          icon: 'book-open',
          hint: '',
        },
        [this.t`Cancel`]: {
          label: this.t`Cancel this entry`,
          icon: 'x-circle',
          hint: '',
        },
        [this.t`Delete`]: {
          label: this.t`Delete this entry`,
          icon: 'trash-2',
          hint: '',
        },
      };
      if (!this.hasDoc) {
        return [];
      }
      return getActionsForDoc(this.doc).map((a) => {
        const f = map[a.label];
        return {
          ...a,
          label: f?.label ?? a.label,
          group: '',
          icon: f?.icon ?? 'chevron-right',
          hint: f?.hint || f?.label || a.label,
          main: !!f?.main,
          highlight: !!f?.highlight,
        };
      });
    },
    sidePanelOpen(): boolean {
      // A quick edit panel (eg. a new payment) is open on the right
      return !!this.$route?.query?.edit;
    },
    mainActions(): FriendlyAction[] {
      return this.allActions.filter((a) => a.main);
    },
    moreActions(): FriendlyAction[] {
      return this.allActions.filter((a) => !a.main);
    },
  },
  beforeMount() {
    this.useFullWidth = this.fyo.singles.Misc?.useFullWidth !== false;
  },
  async mounted() {
    if (this.fyo.store.isDevelopment) {
      // @ts-ignore
      window.cf = this;
    }

    await this.setDoc();
    this.replacePathAfterSync();
    this.updateGroupedFields();
    if (this.groupedFields) {
      this.activeTab = [...this.groupedFields.keys()][0];
    }
    this.isPrintable = await isPrintable(this.schemaName);
  },
  activated(): void {
    this.useFullWidth = this.fyo.singles.Misc?.useFullWidth !== false;
    docsPathRef.value = docsPathMap[this.schemaName] ?? '';
    this.shortcuts?.pmod.set(this.context, ['KeyP'], () => {
      if (!this.canPrint) {
        return;
      }

      this.printButton?.$el.click();
    });
    this.shortcuts?.pmod.set(this.context, ['KeyL'], () => {
      if (!this.canShowLinks && !this.showLinks) {
        return;
      }

      this.showLinks = !this.showLinks;
    });
  },
  deactivated(): void {
    docsPathRef.value = '';
    this.showLinks = false;
    this.row = null;
  },
  methods: {
    routeTo,
    async runAction(act: FriendlyAction) {
      await act.action(this.doc, this.$router);
    },
    async toggleWidth() {
      const value = !this.useFullWidth;
      await this.fyo.singles.Misc?.setAndSync('useFullWidth', value);
      this.useFullWidth = value;
    },
    updateGroupedFields(): void {
      if (!this.hasDoc) {
        return;
      }

      this.groupedFields = getFieldsGroupedByTabAndSection(
        this.schema,
        this.doc
      );
    },
    async sync(useDialog?: boolean) {
      if (await commonDocSync(this.doc, useDialog)) {
        this.updateGroupedFields();
      }
    },
    async submit() {
      if (await commonDocSubmit(this.doc)) {
        this.updateGroupedFields();
      }
    },
    async setDoc() {
      if (this.hasDoc) {
        return;
      }

      this.docOrNull = await getDocFromNameIfExistsElseNew(
        this.schemaName,
        this.name
      );
    },
    replacePathAfterSync() {
      if (!this.hasDoc || this.doc.inserted) {
        return;
      }

      this.doc.once('afterSync', async () => {
        const route = getFormRoute(this.schemaName, this.doc.name!);
        await this.$router.replace(route);
      });
    },
    async showRowEditForm(doc: Doc) {
      if (this.showLinks) {
        this.showLinks = false;
        await nextTick();
      }

      const index = doc.idx;
      const fieldname = doc.parentFieldname;

      if (typeof index === 'number' && typeof fieldname === 'string') {
        this.row = { index, fieldname };
      }
    },
    async onValueChange(field: Field, value: DocValue) {
      const { fieldname } = field;
      delete this.errors[fieldname];

      try {
        await this.doc.set(fieldname, value);
      } catch (err) {
        if (!(err instanceof Error)) {
          return;
        }

        this.errors[fieldname] = getErrorMessage(err, this.doc);
      }

      this.updateGroupedFields();
    },
  },
});
</script>
