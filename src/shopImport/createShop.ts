import { Fyo, t } from 'fyo';
import { DateTime } from 'luxon';
import { Invoice } from 'models/baseModels/Invoice/Invoice';
import { ModelNameEnum } from 'models/types';
import setupInstance from 'src/setup/setupInstance';
import { initializeInstance } from 'src/utils/initialization';
import { getCountryCodeFromCountry, getFiscalYear } from 'utils/misc';
import { ShopAddress, ShopBillBox, ShopData, ShopParty } from './types';

type Notify = (message: string, percent: number) => void;

const COUNTRY = 'India';
// The shop's email is required by the app, the owner can change it later.
const PLACEHOLDER_EMAIL = 'change-me@example.com';

/**
 * Creates a whole new shop at `dbPath` from checked shop data. The caller
 * chooses a fresh path, and clears it away if this throws.
 */
export async function createShop(
  dbPath: string,
  data: ShopData,
  fyo: Fyo,
  notify?: Notify
) {
  notify?.(t`Creating your shop`, -1);
  await fyo.purgeCache();
  await setupInstance(dbPath, getSetupOptions(data), fyo);

  fyo.store.skipTelemetryLogging = true;
  try {
    if (data.extraBillBoxes.length) {
      await addExtraBillBoxes(dbPath, data.extraBillBoxes, fyo);
    }

    notify?.(t`Adding shop details`, 0.2);
    await fillCompany(data, fyo);

    notify?.(t`Adding customers and items`, 0.4);
    for (const party of data.customers) {
      await addParty(party, 'Customer', fyo);
    }
    for (const party of data.suppliers) {
      await addParty(party, 'Supplier', fyo);
    }
    await addItems(data, fyo);

    notify?.(t`Adding bills`, 0.8);
    for (const bill of data.sampleBills) {
      await addBill(bill, data, fyo);
    }

    await fyo.singles.SystemSettings!.setAndSync('hideGetStarted', true);
  } finally {
    fyo.store.skipTelemetryLogging = false;
  }
}

function getSetupOptions({ company, bank }: ShopData) {
  let start = DateTime.fromJSDate(getFiscalYear('04-01', true)!);
  if (company.yearStart) {
    start = DateTime.fromISO(company.yearStart);
  }

  return {
    logo: company.logo || null,
    companyName: company.name,
    country: COUNTRY,
    fullname: company.ownerName,
    email: company.email || PLACEHOLDER_EMAIL,
    bankName: bank.name || 'Bank',
    currency: 'INR',
    fiscalYearStart: start.toISODate(),
    fiscalYearEnd: start.plus({ years: 1 }).minus({ days: 1 }).toISODate(),
    chartOfAccounts: 'India - Chart of Accounts',
  };
}

async function addExtraBillBoxes(
  dbPath: string,
  boxes: ShopBillBox[],
  fyo: Fyo
) {
  const form = fyo.doc.getNewDoc(ModelNameEnum.CustomForm, {
    name: ModelNameEnum.SalesInvoice,
  });
  for (const { key, label, type } of boxes) {
    await form.append('customFields', {});
    const row = (form.customFields as typeof form[]).at(-1)!;
    await row.set('label', label);
    await row.set({
      fieldname: key,
      fieldtype: type === 'date' ? 'Date' : 'Data',
      isRequired: false,
    });
  }
  await form.sync();

  // The new boxes only exist after the shop is opened again.
  await fyo.purgeCache();
  await fyo.db.connectToDatabase(dbPath);
  await initializeInstance(
    dbPath,
    false,
    getCountryCodeFromCountry(COUNTRY),
    fyo
  );
  fyo.store.skipTelemetryLogging = true;
}

async function fillCompany(data: ShopData, fyo: Fyo) {
  const { company, bank, billTerms, salesNumbers } = data;

  const address = await addAddress(company.name, company.address, fyo);
  const printSettings = await fyo.doc.getDoc(ModelNameEnum.PrintSettings);
  await printSettings.setAndSync({
    email: company.email || null,
    phone: company.phones.join(' / ') || null,
    address,
    // A logo added later is printed without another setting.
    displayLogo: true,
    displaytermsandconditions: billTerms.length > 0,
    termsAndConditions:
      billTerms.map((line, i) => `${i + 1}. ${line}`).join('\n') || null,
  });

  if (company.gstin) {
    await fyo.singles.AccountingSettings!.setAndSync('gstin', company.gstin);
  }

  const defaults = await fyo.doc.getDoc(ModelNameEnum.Defaults);
  const bankText = getBankText(bank);
  if (bankText) {
    // The bill design prints the sales terms in its bank box.
    await defaults.setAndSync('salesInvoiceTerms', bankText);
  }

  if (salesNumbers) {
    const { prefix, start, digits } = salesNumbers;
    const series = fyo.doc.getNewDoc(ModelNameEnum.NumberSeries, {
      name: prefix,
      start,
      padZeros: digits,
      referenceType: ModelNameEnum.SalesInvoice,
    });
    await series.sync();
    await defaults.setAndSync('salesInvoiceNumberSeries', prefix);
  }
}

function getBankText(bank: ShopData['bank']) {
  if (!Object.values(bank).some(Boolean)) {
    return '';
  }

  return [
    `BANK NAME : ${bank.name}`,
    `BRANCH NAME : ${bank.branch}`,
    '',
    `A/C NO : ${bank.accountNumber}`,
    `IFSC CODE : ${bank.ifsc}`,
  ].join('\n');
}

async function addAddress(
  name: string,
  address: ShopAddress | null,
  fyo: Fyo
): Promise<string | null> {
  if (!address) {
    return null;
  }

  const doc = fyo.doc.getNewDoc(ModelNameEnum.Address, {
    name: `${name} - Address`,
    addressLine1: address.line1,
    addressLine2: address.line2 || null,
    city: address.city,
    state: address.state || null,
    pos: address.state || null,
    country: COUNTRY,
    postalCode: address.pincode || null,
  });
  await doc.sync();
  return doc.name!;
}

async function addParty(
  party: ShopParty,
  role: 'Customer' | 'Supplier',
  fyo: Fyo
) {
  const address = await addAddress(party.name, party.address, fyo);
  const doc = fyo.doc.getNewDoc(ModelNameEnum.Party, {
    name: party.name,
    role,
    phone: party.phones.join(', ') || null,
    address,
    gstType: party.gstin ? 'Registered Regular' : 'Unregistered',
    gstin: party.gstin || null,
  });
  await doc.sync();
}

async function addItems(data: ShopData, fyo: Fyo) {
  for (const item of data.items) {
    const unit = item.unit || fyo.t`Unit`;
    if (!(await fyo.db.exists(ModelNameEnum.UOM, unit))) {
      await fyo.doc
        .getNewDoc(ModelNameEnum.UOM, { name: unit, isWhole: true })
        .sync();
    }

    const doc = fyo.doc.getNewDoc(ModelNameEnum.Item, {
      name: item.name,
      for: 'Both',
      itemType: 'Product',
      unit,
      rate: fyo.pesa(item.rate),
      tax: item.tax || null,
      hsnCode: item.hsn || null,
      description: item.description || null,
    });
    await doc.runFormulas();
    // runFormulas clears the HSN code when there is no item group.
    await doc.set('hsnCode', item.hsn || null);
    await doc.sync();
  }
}

async function addBill(
  bill: ShopData['sampleBills'][number],
  data: ShopData,
  fyo: Fyo
) {
  const extra: Record<string, string | Date> = {};
  for (const [key, value] of Object.entries(bill.extra)) {
    const isDate =
      data.extraBillBoxes.find((b) => b.key === key)?.type === 'date';
    extra[key] = isDate ? DateTime.fromISO(value).toJSDate() : value;
  }

  const doc = fyo.doc.getNewDoc(ModelNameEnum.SalesInvoice, {
    date: DateTime.fromISO(bill.date).toJSDate(),
    terms: getBankText(data.bank) || null,
    ...extra,
  }) as Invoice;
  await doc.set('party', bill.customer);
  if (data.salesNumbers) {
    await doc.set('numberSeries', data.salesNumbers.prefix);
  }

  for (const row of bill.items) {
    const item = data.items.find((i) => i.name === row.item)!;
    await doc.append('items', {});
    const line = doc.items!.at(-1)!;
    await line.set('item', item.name);
    await line.set('quantity', row.pieces);
    // Last, as setting the item or quantity fills in the item's own rate.
    await line.set('rate', fyo.pesa(row.rate ?? item.rate));
  }

  if (
    bill.expectedTotal !== null &&
    !doc.grandTotal!.eq(fyo.pesa(bill.expectedTotal))
  ) {
    throw new Error(
      t`The bill for ${bill.customer} adds up to ${String(
        doc.grandTotal!.float
      )}, but the file says ${String(bill.expectedTotal)}.`
    );
  }

  await doc.sync();
  await doc.submit();
}
