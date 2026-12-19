/** Shape of a "shop data" JSON file, after it has been checked. */
export type ShopAddress = {
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
};

export type ShopParty = {
  name: string;
  phones: string[];
  gstin: string;
  address: ShopAddress | null;
};

export type ShopItem = {
  name: string;
  rate: number;
  unit: string;
  hsn: string;
  tax: string;
  description: string;
};

export type ShopBillBox = {
  key: string;
  label: string;
  type: 'text' | 'date';
};

export type ShopSampleBill = {
  customer: string;
  date: string;
  extra: Record<string, string>;
  items: { item: string; pieces: number; rate: number | null }[];
  expectedTotal: number | null;
};

export type ShopData = {
  company: {
    name: string;
    ownerName: string;
    email: string;
    phones: string[];
    gstin: string;
    address: ShopAddress | null;
    yearStart: string;
    logo: string;
  };
  bank: {
    name: string;
    branch: string;
    accountNumber: string;
    ifsc: string;
  };
  defaultTax: string;
  salesNumbers: { prefix: string; start: number; digits: number } | null;
  billTerms: string[];
  extraBillBoxes: ShopBillBox[];
  customers: ShopParty[];
  suppliers: ShopParty[];
  items: ShopItem[];
  sampleBills: ShopSampleBill[];
};
