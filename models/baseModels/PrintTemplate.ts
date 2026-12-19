import { Doc } from 'fyo/model/doc';
import { SchemaMap } from 'schemas/types';
import { ListsMap, ListViewSettings, ReadOnlyMap } from 'fyo/model/types';
import { ModelNameEnum } from 'models/types';
import { Fyo } from 'fyo';

export class PrintTemplate extends Doc {
  name?: string;
  type?: string;
  width?: number;
  height?: number;
  template?: string;
  isCustom?: boolean;

  override get canDelete(): boolean {
    if (this.isCustom === false) {
      return false;
    }

    return super.canDelete;
  }

  /** Defaults field that holds the default design for this type. */
  static getDefaultsFieldname(type?: string): string | null {
    if (!type) {
      return null;
    }

    return type[0].toLowerCase() + type.slice(1) + 'PrintTemplate';
  }

  get isDefault(): boolean {
    const fieldname = PrintTemplate.getDefaultsFieldname(this.type);
    if (!fieldname || !this.name) {
      return false;
    }

    return this.fyo.singles.Defaults?.get(fieldname) === this.name;
  }

  /** Makes this the design picked first when printing its type of entry. */
  async setAsDefault() {
    const fieldname = PrintTemplate.getDefaultsFieldname(this.type);
    const defaults = this.fyo.singles.Defaults;
    if (!fieldname || !defaults || !defaults.fieldMap[fieldname]) {
      return false;
    }

    await defaults.setAndSync(fieldname, this.name);
    return true;
  }

  static getListViewSettings(fyo: Fyo): ListViewSettings {
    return {
      formRoute: (name) => `/template-builder/${name}`,
      // Group the designs by type, so each type's designs sit together.
      orderBy: ['type', 'name'],
      columns: [
        'name',
        {
          label: fyo.t`Type`,
          fieldtype: 'AutoComplete',
          fieldname: 'type',
          display(value) {
            return fyo.schemaMap[value as string]?.label ?? '';
          },
        },
        {
          label: fyo.t`Default`,
          fieldtype: 'Data',
          fieldname: 'isDefault',
          render(doc) {
            const fieldname = PrintTemplate.getDefaultsFieldname(
              doc.type as string
            );
            const isDefault =
              !!fieldname &&
              fyo.singles.Defaults?.get(fieldname) === doc.name;

            return {
              template: isDefault
                ? `<Badge class="text-xs" color="green">${fyo.t`Default`}</Badge>`
                : '<span></span>',
            };
          },
        },
        'isCustom',
      ],
    };
  }

  readOnly: ReadOnlyMap = {
    name: () => !this.isCustom,
    type: () => !this.isCustom,
    template: () => !this.isCustom,
  };

  static lists: ListsMap = {
    type(doc?: Doc) {
      let schemaMap: SchemaMap = {};
      if (doc) {
        schemaMap = doc.fyo.schemaMap;
      }

      const models = [
        ModelNameEnum.SalesInvoice,
        ModelNameEnum.SalesQuote,
        ModelNameEnum.PurchaseInvoice,
        ModelNameEnum.JournalEntry,
        ModelNameEnum.Payment,
        ModelNameEnum.Shipment,
        ModelNameEnum.PurchaseReceipt,
        ModelNameEnum.StockMovement,
      ];

      return models.map((value) => ({
        value,
        label: schemaMap[value]?.label ?? value,
      }));
    },
  };

  override duplicate(): Doc {
    const doc = super.duplicate() as PrintTemplate;
    doc.isCustom = true;
    return doc;
  }
}
