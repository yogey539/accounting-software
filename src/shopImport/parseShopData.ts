import { t } from 'fyo';
import { DateTime } from 'luxon';
import {
  ShopAddress,
  ShopBillBox,
  ShopData,
  ShopItem,
  ShopParty,
  ShopSampleBill,
} from './types';

type Obj = Record<string, unknown>;

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]{3}$/;
const GST_RATES = [28, 18, 12, 6, 5, 3, 0.25, 0];
const TAXES = [
  ...GST_RATES.map((r) => `GST-${r}`),
  ...GST_RATES.map((r) => `IGST-${r}`),
  'Exempt-GST-0',
  'Exempt-IGST-0',
];
const MAX_LOGO_LENGTH = 4_000_000;

/**
 * Checks the text of a shop data file. Returns either the data or a list of
 * plain-language problems. Nothing is created here.
 */
export function parseShopData(text: string): {
  data?: ShopData;
  problems: string[];
} {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return {
      problems: [
        t`This file cannot be read. Ask the person who gave it to you for a new one.`,
      ],
    };
  }

  if (!isObj(raw) || raw.kadai360 !== 'shop-data') {
    return { problems: [t`This is not a Kadai360 shop data file.`] };
  }

  if (raw.version !== 1) {
    return {
      problems: [
        t`This file needs a newer Kadai360. Please update Kadai360 first.`,
      ],
    };
  }

  return new Checker().run(raw);
}

class Checker {
  problems: string[] = [];

  run(raw: Obj) {
    const company = this.obj(raw.company, 'company');
    const bank = this.obj(raw.bank, 'bank');
    const defaultTax = this.tax(this.obj(raw.tax, 'tax').default, 'tax');

    const name = this.str(company.name, 'company.name');
    if (!name) {
      this.missing('company.name');
    }

    const yearStart = this.str(company.yearStart, 'company.yearStart');
    if (yearStart) {
      this.date(yearStart, 'company.yearStart');
    }

    const email = this.str(company.email, 'company.email');
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) {
      this.wrong('company.email', email);
    }

    const logo = this.str(company.logo, 'company.logo');
    if (
      logo &&
      (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo) ||
        logo.length > MAX_LOGO_LENGTH)
    ) {
      this.wrong('company.logo', t`picture`);
    }

    const data: ShopData = {
      company: {
        name,
        ownerName: this.str(company.ownerName, 'company.ownerName') || name,
        email,
        phones: this.strings(company.phones, 'company.phones'),
        gstin: this.gstin(company.gstin, 'company.gstin'),
        address: this.address(company.address, 'company.address'),
        yearStart,
        logo,
      },
      bank: {
        name: this.str(bank.name, 'bank.name'),
        branch: this.str(bank.branch, 'bank.branch'),
        accountNumber: this.str(bank.accountNumber, 'bank.accountNumber'),
        ifsc: this.str(bank.ifsc, 'bank.ifsc'),
      },
      defaultTax,
      salesNumbers: this.salesNumbers(raw.billNumbers),
      billTerms: this.strings(raw.billTerms, 'billTerms'),
      extraBillBoxes: this.boxes(raw.extraBillBoxes),
      customers: this.parties(raw.customers, 'customers'),
      suppliers: this.parties(raw.suppliers, 'suppliers'),
      items: this.items(raw.items, defaultTax),
      sampleBills: [],
    };

    // A customer and a supplier are kept in the same list, by name.
    this.unique(
      [...data.customers, ...data.suppliers].map((p) => p.name),
      'customers / suppliers'
    );
    this.unique(
      data.items.map((i) => i.name),
      'items'
    );

    data.sampleBills = this.bills(raw.sampleBills, data);

    if (this.problems.length) {
      return { problems: this.problems };
    }
    return { data, problems: [] };
  }

  missing(where: string) {
    this.problems.push(t`${where} is empty. Please fill it in.`);
  }

  wrong(where: string, value: string) {
    this.problems.push(t`${where} is not correct: ${value}`);
  }

  obj(value: unknown, where: string): Obj {
    if (value === undefined || value === null) {
      return {};
    }
    if (!isObj(value)) {
      this.wrong(where, JSON.stringify(value));
      return {};
    }
    return value;
  }

  list(value: unknown, where: string): unknown[] {
    if (value === undefined || value === null) {
      return [];
    }
    if (!Array.isArray(value)) {
      this.wrong(where, JSON.stringify(value));
      return [];
    }
    return value as unknown[];
  }

  str(value: unknown, where: string): string {
    if (value === undefined || value === null) {
      return '';
    }
    if (typeof value === 'number') {
      return String(value);
    }
    if (typeof value !== 'string') {
      this.wrong(where, JSON.stringify(value));
      return '';
    }
    return value.trim();
  }

  strings(value: unknown, where: string): string[] {
    return this.list(value, where)
      .map((v, i) => this.str(v, `${where} ${i + 1}`))
      .filter(Boolean);
  }

  number(value: unknown, where: string, min: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min) {
      this.wrong(where, JSON.stringify(value) ?? '');
      return min;
    }
    return value;
  }

  date(value: string, where: string) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !DateTime.fromISO(value).isValid
    ) {
      this.wrong(where, value);
    }
  }

  gstin(value: unknown, where: string): string {
    const gstin = this.str(value, where).toUpperCase();
    if (gstin && !GSTIN.test(gstin)) {
      this.wrong(where, gstin);
    }
    return gstin;
  }

  tax(value: unknown, where: string): string {
    const tax = this.str(value, where);
    if (tax && !TAXES.includes(tax)) {
      this.wrong(where, tax);
    }
    return tax;
  }

  unique(names: string[], where: string) {
    const seen = new Set<string>();
    for (const name of names) {
      const key = name.toLowerCase();
      if (name && seen.has(key)) {
        this.problems.push(t`${name} is written two times in ${where}.`);
      }
      seen.add(key);
    }
  }

  address(value: unknown, where: string): ShopAddress | null {
    if (value === undefined || value === null) {
      return null;
    }

    const raw = this.obj(value, where);
    const address = {
      line1: this.str(raw.line1, `${where}.line1`),
      line2: this.str(raw.line2, `${where}.line2`),
      city: this.str(raw.city, `${where}.city`),
      state: this.str(raw.state, `${where}.state`),
      pincode: this.str(raw.pincode, `${where}.pincode`),
    };

    if (!Object.values(address).some(Boolean)) {
      return null;
    }
    if (!address.line1) {
      this.missing(`${where}.line1`);
    }
    if (!address.city) {
      this.missing(`${where}.city`);
    }
    return address;
  }

  salesNumbers(value: unknown): ShopData['salesNumbers'] {
    const sales = this.obj(value, 'billNumbers').sales;
    if (sales === undefined || sales === null) {
      return null;
    }

    const raw = this.obj(sales, 'billNumbers.sales');
    const prefix = this.str(raw.prefix, 'billNumbers.sales.prefix');
    if (!prefix) {
      this.missing('billNumbers.sales.prefix');
    } else if (/[/=?&%]/.test(prefix)) {
      this.problems.push(
        t`The bill number ${prefix} cannot have / ? & = or % in it. Use - instead.`
      );
    }

    return {
      prefix,
      start: this.whole(raw.start ?? 1, 'billNumbers.sales.start', 1),
      digits: this.whole(raw.digits ?? 4, 'billNumbers.sales.digits', 1),
    };
  }

  whole(value: unknown, where: string, min: number) {
    const number = this.number(value, where, min);
    if (!Number.isInteger(number)) {
      this.wrong(where, String(number));
    }
    return number;
  }

  boxes(value: unknown): ShopBillBox[] {
    const boxes = this.list(value, 'extraBillBoxes').map((v, i) => {
      const where = `extraBillBoxes ${i + 1}`;
      const raw = this.obj(v, where);
      const key = this.str(raw.key, `${where}.key`);
      const label = this.str(raw.label, `${where}.label`);
      const type = this.str(raw.type, `${where}.type`) || 'text';
      if (!/^[a-z][A-Za-z0-9]*$/.test(key)) {
        this.wrong(`${where}.key`, key);
      }
      if (!label) {
        this.missing(`${where}.label`);
      }
      if (type !== 'text' && type !== 'date') {
        this.wrong(`${where}.type`, type);
      }
      return { key, label, type: type === 'date' ? 'date' : 'text' } as const;
    });
    this.unique(
      boxes.map((b) => b.key),
      'extraBillBoxes'
    );
    return boxes;
  }

  parties(value: unknown, where: string): ShopParty[] {
    return this.list(value, where).map((v, i) => {
      const at = `${where} ${i + 1}`;
      const raw = this.obj(v, at);
      const name = this.str(raw.name, `${at}.name`);
      if (!name) {
        this.missing(`${at}.name`);
      }
      return {
        name,
        phones: this.strings(raw.phones, `${at}.phones`),
        gstin: this.gstin(raw.gstin, `${at}.gstin`),
        address: this.address(raw.address, `${at}.address`),
      };
    });
  }

  items(value: unknown, defaultTax: string): ShopItem[] {
    return this.list(value, 'items').map((v, i) => {
      const at = `items ${i + 1}`;
      const raw = this.obj(v, at);
      const name = this.str(raw.name, `${at}.name`);
      if (!name) {
        this.missing(`${at}.name`);
      }
      return {
        name,
        rate: this.number(raw.rate ?? 0, `${at}.rate`, 0),
        unit: this.str(raw.unit, `${at}.unit`),
        hsn: this.str(raw.hsn, `${at}.hsn`),
        tax: this.tax(raw.tax, `${at}.tax`) || defaultTax,
        description: this.str(raw.description, `${at}.description`),
      };
    });
  }

  bills(value: unknown, data: ShopData): ShopSampleBill[] {
    const customers = data.customers.map((c) => c.name);
    const items = data.items.map((i) => i.name);
    const keys = data.extraBillBoxes.map((b) => b.key);

    return this.list(value, 'sampleBills').map((v, i) => {
      const at = `sampleBills ${i + 1}`;
      const raw = this.obj(v, at);

      const customer = this.str(raw.customer, `${at}.customer`);
      if (!customers.includes(customer)) {
        this.problems.push(t`${at}: ${customer} is not in the customers list.`);
      }

      const date = this.str(raw.date, `${at}.date`);
      this.date(date, `${at}.date`);

      const extra: Record<string, string> = {};
      for (const [key, v] of Object.entries(
        this.obj(raw.extra, `${at}.extra`)
      )) {
        const text = this.str(v, `${at}.extra.${key}`);
        const box = data.extraBillBoxes.find((b) => b.key === key);
        if (!keys.includes(key)) {
          this.wrong(`${at}.extra`, key);
        } else if (text) {
          if (box?.type === 'date') {
            this.date(text, `${at}.extra.${key}`);
          }
          extra[key] = text;
        }
      }

      const rows = this.list(raw.items, `${at}.items`).map((v, j) => {
        const rowAt = `${at}.items ${j + 1}`;
        const row = this.obj(v, rowAt);
        const item = this.str(row.item, `${rowAt}.item`);
        if (!items.includes(item)) {
          this.problems.push(t`${rowAt}: ${item} is not in the items list.`);
        }
        const pieces = this.number(row.pieces, `${rowAt}.pieces`, 0);
        if (pieces === 0) {
          this.missing(`${rowAt}.pieces`);
        }
        return {
          item,
          pieces,
          rate:
            row.rate === undefined || row.rate === null
              ? null
              : this.number(row.rate, `${rowAt}.rate`, 0),
        };
      });
      if (!rows.length) {
        this.missing(`${at}.items`);
      }

      return {
        customer,
        date,
        extra,
        items: rows,
        expectedTotal:
          raw.expectedTotal === undefined || raw.expectedTotal === null
            ? null
            : this.number(raw.expectedTotal, `${at}.expectedTotal`, 0),
      };
    });
  }
}

function isObj(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
