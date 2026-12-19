<template>
  <div class="text-base flex flex-col overflow-hidden">
    <!--
      One real table, so each column is as wide as its data: short columns
      (number, status, date, amounts) shrink to fit and the customer /
      supplier name gets the rest. Long names wrap instead of "...".
    -->
    <div
      v-if="dataSlice.length !== 0"
      class="overflow-auto dark:dark-scroll custom-scroll custom-scroll-thumb1"
    >
      <table class="w-full border-separate" style="border-spacing: 0">
        <thead>
          <tr class="text-sm font-semibold text-blue-900 dark:text-gray-400">
            <th class="list-th w-10 ps-2 pe-2 text-end">
              <template v-if="!isSelectionMode">#</template>
              <div v-else class="flex justify-end">
                <Check
                  :df="{
                    fieldtype: 'Check',
                    fieldname: 'selectAll',
                    label: '',
                  }"
                  :show-label="false"
                  :value="isAllSelected"
                  @change="toggleSelectAll"
                />
              </div>
            </th>
            <th
              v-for="(column, c) in columns"
              :key="column.label"
              class="list-th whitespace-nowrap"
              :class="[
                isNumeric(column.fieldtype) ? 'text-end' : 'text-start',
                c === columns.length - 1 ? 'pe-4' : 'pe-6',
              ]"
              :style="isWide(column) ? 'width: 100%' : ''"
            >
              {{ column.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, i) in dataSlice"
            :key="(row.name as string)"
            class="
              cursor-pointer
              text-gray-900
              dark:text-gray-300
              hover:bg-blue-50
              dark:hover:bg-gray-850
              transition-colors
            "
            @click="isSelectionMode ? null : $emit('openDoc', row.name)"
          >
            <td
              class="
                list-td
                ps-2
                pe-2
                text-end text-gray-700
                dark:text-gray-400
              "
            >
              <template v-if="!isSelectionMode">
                {{ i + pageStart + 1 }}
              </template>
              <div v-else class="flex justify-end" @click.stop>
                <Check
                  :df="{
                    fieldtype: 'Check',
                    fieldname: 'selectItem',
                    label: '',
                  }"
                  :show-label="false"
                  :value="selectedItems.includes(row.name as string)"
                  @change="toggleItemSelection(row.name as string)"
                />
              </div>
            </td>
            <td
              v-for="(column, c) in columns"
              :key="column.label"
              class="list-td"
              :class="[
                isWide(column) || column.fieldtype === 'Datetime'
                  ? ''
                  : 'whitespace-nowrap',
                isNumeric(column.fieldtype) ? 'text-end' : '',
                c === columns.length - 1 ? 'pe-4' : 'pe-6',
              ]"
            >
              <ListCell
                :row="(row as RenderData)"
                :column="column"
                @status-found="handleStatusFound"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Pagination Footer -->
    <div v-if="data?.length" class="mt-auto">
      <hr class="dark:border-gray-800" />
      <Paginator
        :item-count="data.length"
        class="px-4"
        @index-change="setPageIndices"
      />
    </div>

    <!-- Empty State -->
    <div
      v-if="!data?.length"
      class="flex flex-col items-center justify-center my-auto"
    >
      <div
        class="
          w-20
          h-20
          rounded-2xl
          bg-blue-100
          flex
          items-center
          justify-center
        "
      >
        <feather-icon name="inbox" class="w-10 h-10 text-blue-600" />
      </div>
      <p class="mt-4 text-lg font-semibold text-blue-900 dark:text-gray-200">
        {{ t`No entries found` }}
      </p>
      <p class="mb-4 text-gray-600 dark:text-gray-400">
        {{
          t`Nothing has been added here yet. Press the button below to add the first one.`
        }}
      </p>
      <Button v-if="canCreate" type="primary" @click="$emit('makeNewDoc')">
        {{ t`Make Entry` }}
      </Button>
    </div>
  </div>
</template>
<script lang="ts">
import { ListViewSettings, RenderData } from 'fyo/model/types';
import { cloneDeep } from 'lodash';
import Button from 'src/components/Button.vue';
import Check from 'src/components/Controls/Check.vue';
import Paginator from 'src/components/Paginator.vue';
import { fyo } from 'src/initFyo';
import { isNumeric } from 'src/utils';
import { QueryFilter } from 'utils/db/types';
import { PropType, defineComponent, toRaw } from 'vue';
import ListCell from './ListCell.vue';

export default defineComponent({
  name: 'List',
  components: {
    ListCell,
    Button,
    Check,
    Paginator,
  },
  props: {
    listConfig: {
      type: Object as PropType<ListViewSettings | undefined>,
      default: () => ({ columns: [] }),
    },
    filters: {
      type: Object as PropType<QueryFilter>,
      default: () => ({}),
    },
    schemaName: { type: String, required: true },
    canCreate: Boolean,
    isSelectionMode: Boolean,
  },
  emits: ['openDoc', 'makeNewDoc', 'updatedData', 'selected-items-changed'],
  data() {
    return {
      data: [] as RenderData[],
      pageStart: 0,
      pageEnd: 0,
      statusMap: {} as Record<string, string>,
      selectedItems: [] as string[],
    };
  },
  computed: {
    dataSlice() {
      return this.data.slice(this.pageStart, this.pageEnd);
    },
    count() {
      return this.pageEnd - this.pageStart + 1;
    },
    isAllSelected(): boolean {
      return (
        this.data.length > 0 && this.selectedItems.length === this.data.length
      );
    },
    columns() {
      let columns = this.listConfig?.columns ?? [];

      if (columns.length === 0) {
        columns = fyo.schemaMap[this.schemaName]?.quickEditFields ?? [];
        columns = [...new Set(['name', ...columns])];
      }

      return columns
        .map((fieldname) => {
          if (typeof fieldname === 'object') {
            return fieldname;
          }

          return fyo.getField(this.schemaName, fieldname);
        })
        .filter(Boolean);
    },
  },
  watch: {
    // The list config arrives after the first load, so load again when it
    // brings its own sort order.
    async 'listConfig.orderBy'(newValue?: string[], oldValue?: string[]) {
      if (newValue?.join() === oldValue?.join()) {
        return;
      }

      await this.updateData();
    },
    async schemaName(oldValue, newValue) {
      if (oldValue === newValue) {
        return;
      }

      await this.updateData();
    },
  },
  async mounted() {
    await this.updateData();
    this.setUpdateListeners();
  },
  methods: {
    /** The column that takes the spare width and wraps: customer /
     * supplier when the list has one, else the first column. */
    isWide(column: { fieldname: string }) {
      const hasParty = this.columns.some((c) => c.fieldname === 'party');
      if (hasParty) {
        return column.fieldname === 'party';
      }
      return this.columns[0]?.fieldname === column.fieldname;
    },
    handleStatusFound({ rowId, status }: { rowId: string; status: string }) {
      this.statusMap[rowId] = status;
    },
    isNumeric,
    setPageIndices({ start, end }: { start: number; end: number }) {
      this.pageStart = start;
      this.pageEnd = end;
    },
    setUpdateListeners() {
      if (!this.schemaName) {
        return;
      }

      const listener = async () => {
        await this.updateData();
      };

      if (fyo.schemaMap[this.schemaName]?.isSubmittable) {
        fyo.doc.observer.on(`submit:${this.schemaName}`, listener);
        fyo.doc.observer.on(`revert:${this.schemaName}`, listener);
      }

      fyo.doc.observer.on(`sync:${this.schemaName}`, listener);
      fyo.db.observer.on(`delete:${this.schemaName}`, listener);
      fyo.doc.observer.on(`rename:${this.schemaName}`, listener);
    },
    async updateData(filters?: Record<string, unknown>) {
      const baseFilters = cloneDeep(toRaw(this.filters));
      filters = cloneDeep({ ...baseFilters, ...filters });

      let statusFilter: [string, string] | undefined;

      if ('status' in filters) {
        statusFilter = filters['status'] as [string, string];
      }

      const isStatusFilter =
        Array.isArray(statusFilter) && statusFilter[0] === 'like';
      if (isStatusFilter) {
        delete filters['status'];
      }

      let orderBy = ['created'];
      let order: 'asc' | 'desc' = 'desc';
      if (this.listConfig?.orderBy?.length) {
        orderBy = [...this.listConfig.orderBy];
        order = 'asc';
      } else if (fyo.db.fieldMap[this.schemaName]['date']) {
        orderBy.unshift('date');
      }

      const tableData = await fyo.db.getAll(this.schemaName, {
        fields: ['*'],
        filters: filters as QueryFilter,
        orderBy,
        order,
      });

      let filteredData = tableData;

      if (isStatusFilter && statusFilter?.[1]) {
        const lowercaseStatus = String(statusFilter[1]).toLowerCase();

        const matchedNames = Object.entries(this.statusMap)
          .filter((entry) => entry[1].toLowerCase() === lowercaseStatus)
          .map((entry) => entry[0]);

        filteredData = tableData.filter((row) =>
          matchedNames.includes(String(row.name))
        );
      }

      this.data = filteredData.map((d) => ({
        ...d,
        schema: fyo.schemaMap[this.schemaName],
      })) as RenderData[];
      this.$emit('updatedData', filters);
    },
    toggleItemSelection(itemName: string) {
      const index = this.selectedItems.indexOf(itemName);
      if (index > -1) {
        this.selectedItems.splice(index, 1);
      } else {
        this.selectedItems.push(itemName);
      }
      this.$emit('selected-items-changed', this.selectedItems);
    },
    toggleSelectAll(checked: boolean) {
      this.selectedItems = checked
        ? this.data.map((row) => row.name as string)
        : [];
      this.$emit('selected-items-changed', this.selectedItems);
    },
  },
});
</script>
<style scoped>
.list-th {
  height: var(--h-row-mid);
  @apply sticky top-0 z-10 py-2 align-middle bg-blue-50 border-b border-blue-200 dark:bg-gray-890 dark:border-gray-800;
}
.list-td {
  @apply py-2 align-middle border-b border-gray-100 dark:border-gray-800;
  height: var(--h-row-mid);
}
</style>
