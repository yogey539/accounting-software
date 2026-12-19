import { Doc } from 'fyo/model/doc';
import { ListViewSettings } from 'fyo/model/types';
import { ModelNameEnum } from 'models/types';

/**
 * A simple master list of bill categories. One category can be marked
 * "Default"; new invoices and quotes pick it automatically.
 *
 * The default category's name is mirrored into the hidden
 * Defaults.defaultCategory field so that new invoices can read it
 * synchronously when they are created.
 */
export class Category extends Doc {
  isDefault?: boolean;

  static getListViewSettings(): ListViewSettings {
    return {
      columns: ['name', 'isDefault'],
    };
  }

  async afterSync() {
    await super.afterSync();
    const current = this.fyo.singles.Defaults?.defaultCategory;

    if (this.isDefault) {
      // Only one category can be the default: untick the others.
      const others = (await this.fyo.db.getAllRaw(ModelNameEnum.Category, {
        fields: ['name'],
        filters: { isDefault: true, name: ['!=', this.name!] },
      })) as { name: string }[];

      for (const { name } of others) {
        const doc = await this.fyo.doc.getDoc(ModelNameEnum.Category, name);
        await doc.setAndSync('isDefault', false);
      }

      if (current !== this.name) {
        await setDefaultCategory(this, this.name!);
      }
    } else if (current === this.name) {
      await setDefaultCategory(this, '');
    }
  }

  async afterDelete() {
    await super.afterDelete();
    if (this.fyo.singles.Defaults?.defaultCategory === this.name) {
      await setDefaultCategory(this, '');
    }
  }

  async afterRename() {
    await super.afterRename();
    if (this.isDefault) {
      await setDefaultCategory(this, this.name!);
    }
  }
}

async function setDefaultCategory(doc: Doc, value: string) {
  const defaults = doc.fyo.singles.Defaults;
  if (!defaults) {
    return;
  }

  await defaults.setAndSync('defaultCategory', value || null);
}
