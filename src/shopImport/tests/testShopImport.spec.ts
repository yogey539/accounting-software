import fs from 'fs';
import { ModelNameEnum } from 'models/types';
import os from 'os';
import path from 'path';
import { createShop } from 'src/shopImport/createShop';
import { parseShopData } from 'src/shopImport/parseShopData';
import test from 'tape';
import { getTestFyo } from 'tests/helpers';

const sample = {
  kadai360: 'shop-data',
  version: 1,
  company: {
    name: 'Test Textiles',
    phones: ['9000000001', '9000000002'],
    gstin: '33ABCDE1234F1Z5',
    address: { line1: '1 Main Street', city: 'Salem', state: 'Tamil Nadu' },
    yearStart: '2026-04-01',
  },
  bank: { name: 'TEST BANK', branch: 'SALEM', ifsc: 'TEST0000001' },
  tax: { default: 'GST-5' },
  billNumbers: { sales: { prefix: 'T-26-', start: 7, digits: 3 } },
  billTerms: ['Pay in 15 days.', 'No returns.'],
  extraBillBoxes: [
    { key: 'transport', label: 'Transport' },
    { key: 'lrNo', label: 'L/R No' },
    { key: 'lrDate', label: 'L/R Date', type: 'date' },
  ],
  customers: [
    {
      name: 'Test Customer',
      phones: ['9000000003'],
      gstin: '33ABCDE1234F1Z6',
      address: { line1: '2 Side Street', city: 'Erode' },
    },
  ],
  suppliers: [{ name: 'Test Supplier' }],
  items: [
    { name: 'SAREE', rate: 100, unit: 'Pcs', hsn: '5208', description: '6 m' },
    { name: 'SHIRT', rate: 50.5, unit: 'Pcs' },
  ],
  sampleBills: [
    {
      customer: 'Test Customer',
      date: '2026-05-01',
      extra: { transport: 'MSS', lrDate: '2026-05-02' },
      items: [
        { item: 'SAREE', pieces: 10 },
        { item: 'SHIRT', pieces: 2, rate: 50 },
      ],
      expectedTotal: 1155,
    },
  ],
};

// SHOP_JSON=<file> runs the same import on a real shop file.
const text = process.env.SHOP_JSON
  ? fs.readFileSync(process.env.SHOP_JSON, 'utf-8')
  : JSON.stringify(sample);

test('shop data: problems are found', (t) => {
  t.equal(parseShopData('{ oops').problems.length, 1, 'not json');
  t.equal(parseShopData('[]').problems.length, 1, 'not shop data');

  const bad = JSON.parse(JSON.stringify(sample)) as typeof sample;
  bad.company.name = '';
  bad.company.gstin = '123';
  bad.billNumbers.sales.prefix = '26/27/';
  bad.items.push(bad.items[0]);
  bad.sampleBills[0].items[0].item = 'NOT THERE';
  bad.sampleBills[0].customer = 'NOBODY';
  const { data, problems } = parseShopData(JSON.stringify(bad));
  t.notOk(data, 'no data when there are problems');
  t.equal(problems.length, 6, problems.join(' | '));
  t.end();
});

test('shop data: a whole shop is created', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-import-'));
  const fyo = getTestFyo();
  try {
    const { data, problems } = parseShopData(text);
    t.deepEqual(problems, [], 'no problems');
    await createShop(path.join(dir, 'shop.db'), data!, fyo);

    const accounting = fyo.singles.AccountingSettings!;
    t.equal(accounting.companyName, data!.company.name, 'company');
    t.equal(accounting.gstin, data!.company.gstin, 'gstin');
    t.ok(accounting.setupComplete, 'setup complete');
    t.ok(fyo.singles.PrintSettings!.address, 'address');
    t.equal(
      fyo.singles.Defaults!.salesInvoiceNumberSeries,
      data!.salesNumbers!.prefix,
      'bill number series'
    );

    t.equal(
      await fyo.db.count(ModelNameEnum.Party),
      data!.customers.length + data!.suppliers.length,
      'parties'
    );
    t.equal(
      await fyo.db.count(ModelNameEnum.Item),
      data!.items.length,
      'items'
    );
    const item = data!.items[0];
    const itemDoc = await fyo.doc.getDoc(ModelNameEnum.Item, item.name);
    t.equal(itemDoc.hsnCode, item.hsn, 'hsn');
    t.equal(itemDoc.tax, 'GST-5', 'tax');
    const party = await fyo.doc.getDoc(
      ModelNameEnum.Party,
      data!.customers[0].name
    );
    t.equal(party.gstin, data!.customers[0].gstin, 'customer gstin');

    const { prefix, start, digits } = data!.salesNumbers!;
    const billName = prefix + String(start).padStart(digits, '0');
    const bill = await fyo.doc.getDoc(ModelNameEnum.SalesInvoice, billName);
    const want = data!.sampleBills[0];
    t.ok(bill.submitted, `bill ${billName} is submitted`);
    t.equal((bill.grandTotal as { float: number }).float, want.expectedTotal);
    t.equal(bill.transport, want.extra.transport, 'extra box');
    t.ok(String(bill.terms).includes(data!.bank.name), 'bank on bill');
    t.equal((bill.taxes as unknown[]).length, 2, 'CGST and SGST');
    t.equal(
      (bill.items as { hsnCode?: unknown }[])[0].hsnCode,
      Number(item.hsn),
      'hsn on bill'
    );
  } catch (error) {
    t.fail((error as Error).stack);
  } finally {
    await fyo.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
