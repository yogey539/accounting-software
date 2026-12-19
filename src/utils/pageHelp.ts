/**
 * Plain-language help for every page, shown by the "i" (Help) button
 * in the page header, and the "set this up first" notes shown on pages
 * that need master data (customers, items, ...) before they can be used.
 *
 * All text goes through the t tag so that it is translated (Tamil / English).
 */
import { t } from 'fyo';
import { ModelNameEnum } from 'models/types';
import { fyo } from 'src/initFyo';
import { getFormRoute, routeTo } from 'src/utils/ui';
import type {
  RouteLocationNormalizedLoaded,
  RouteLocationRaw,
} from 'vue-router';

export type HelpNeed = {
  key: string;
  /** What is needed, e.g. "Customer" */
  label: string;
  /** Why it is needed, in simple words */
  why: string;
  /** The menu path to reach the place where it is added */
  menuPath: string[];
  /** Route of the list page where it is kept */
  listRoute: RouteLocationRaw;
  /** Returns true when the needed data already exists */
  check: () => Promise<boolean>;
  /** Opens a new, empty form to add one */
  create: () => Promise<void>;
};

export type PageHelp = {
  title: string;
  icon: string;
  about: string;
  steps: string[];
  tips: string[];
  needs: HelpNeed[];
};

type HelpContent = {
  title: string;
  icon?: string;
  about: string;
  steps?: string[];
  tips?: string[];
  needs?: string[];
};

async function exists(schemaName: string, filters: Record<string, unknown>) {
  try {
    const count = await fyo.db.count(schemaName, {
      filters: filters as never,
    });
    return count > 0;
  } catch {
    return true;
  }
}

async function openNewDoc(
  schemaName: string,
  defaults: Record<string, unknown> = {}
) {
  const doc = fyo.doc.getNewDoc(schemaName, defaults as never);
  await routeTo(getFormRoute(schemaName, doc.name!));
}

function getNeeds(): Record<string, HelpNeed> {
  return {
    customer: {
      key: 'customer',
      label: t`Customer`,
      why: t`A customer is the person or shop you sell to. You must add at least one customer before you can make a bill for them.`,
      menuPath: [t`Sales`, t`Customers`],
      listRoute: {
        path: `/list/Party/${t`Customers`}`,
        query: {
          filters: JSON.stringify({ role: ['in', ['Customer', 'Both']] }),
        },
      },
      check: () =>
        exists(ModelNameEnum.Party, { role: ['in', ['Customer', 'Both']] }),
      create: () => openNewDoc(ModelNameEnum.Party, { role: 'Customer' }),
    },
    supplier: {
      key: 'supplier',
      label: t`Supplier`,
      why: t`A supplier is the person or shop you buy from. You must add at least one supplier before you can enter a purchase bill.`,
      menuPath: [t`Purchases`, t`Suppliers`],
      listRoute: {
        path: `/list/Party/${t`Suppliers`}`,
        query: {
          filters: JSON.stringify({ role: ['in', ['Supplier', 'Both']] }),
        },
      },
      check: () =>
        exists(ModelNameEnum.Party, { role: ['in', ['Supplier', 'Both']] }),
      create: () => openNewDoc(ModelNameEnum.Party, { role: 'Supplier' }),
    },
    party: {
      key: 'party',
      label: t`Customer or Supplier`,
      why: t`Money is always paid to someone or received from someone. Add the customer or supplier first.`,
      menuPath: [t`Common`, t`Party`],
      listRoute: '/list/Party',
      check: () => exists(ModelNameEnum.Party, {}),
      create: () => openNewDoc(ModelNameEnum.Party, { role: 'Both' }),
    },
    salesItem: {
      key: 'salesItem',
      label: t`Sales Item`,
      why: t`An item is the product or service you sell, with its price. Add your items once, then just pick them in every bill.`,
      menuPath: [t`Sales`, t`Sales Items`],
      listRoute: {
        path: `/list/Item/${t`Sales Items`}`,
        query: {
          filters: JSON.stringify({ for: ['in', ['Sales', 'Both']] }),
        },
      },
      check: () =>
        exists(ModelNameEnum.Item, { for: ['in', ['Sales', 'Both']] }),
      create: () => openNewDoc(ModelNameEnum.Item, { for: 'Sales' }),
    },
    purchaseItem: {
      key: 'purchaseItem',
      label: t`Purchase Item`,
      why: t`An item is the product or service you buy. Add your items once, then just pick them in every purchase bill.`,
      menuPath: [t`Purchases`, t`Purchase Items`],
      listRoute: {
        path: `/list/Item/${t`Purchase Items`}`,
        query: {
          filters: JSON.stringify({ for: ['in', ['Purchases', 'Both']] }),
        },
      },
      check: () =>
        exists(ModelNameEnum.Item, { for: ['in', ['Purchases', 'Both']] }),
      create: () => openNewDoc(ModelNameEnum.Item, { for: 'Purchases' }),
    },
    item: {
      key: 'item',
      label: t`Item`,
      why: t`An item is a product or service. Add your items once, then just pick them when you need them.`,
      menuPath: [t`Common`, t`Items`],
      listRoute: `/list/Item/${t`Items`}`,
      check: () => exists(ModelNameEnum.Item, {}),
      create: () => openNewDoc(ModelNameEnum.Item, { for: 'Both' }),
    },
    stockItem: {
      key: 'stockItem',
      label: t`Stock Item`,
      why: t`To count stock, the item must have "Track Item" switched on. Open the item and tick "Track Item".`,
      menuPath: [t`Common`, t`Items`],
      listRoute: `/list/Item/${t`Items`}`,
      check: () => exists(ModelNameEnum.Item, { trackItem: true }),
      create: () =>
        openNewDoc(ModelNameEnum.Item, { for: 'Both', trackItem: true }),
    },
    location: {
      key: 'location',
      label: t`Location`,
      why: t`A location is the place where you keep your stock, like a shop or a godown.`,
      menuPath: [],
      listRoute: '/list/Location',
      check: () => exists(ModelNameEnum.Location, {}),
      create: () => openNewDoc(ModelNameEnum.Location),
    },
  };
}

const listSteps = () => [
  t`To add a new one, press the black "+ New" button at the top right.`,
  t`To open an old one, tap on its row in the list.`,
  t`To find one quickly, use the "Filter" button or the search box at the top.`,
];

const transactionSteps = (partyWord: string, itemWord: string) => [
  t`Press "+ New" at the top right to start a new one.`,
  t`Choose the ${partyWord} from the list.`,
  t`In the items table, pick each ${itemWord} and type the quantity. The price and total come automatically.`,
  t`Press "Save". You can still change it after saving.`,
  t`When everything is correct, press "Submit". After Submit it is final and is added to your accounts.`,
  t`Press the printer button to print or save it as PDF.`,
];

function getSchemaHelp(
  schemaName: string,
  query: Record<string, unknown>
): HelpContent | null {
  const filters = String(query.filters ?? '');
  switch (schemaName) {
    case ModelNameEnum.SalesInvoice:
      return {
        title: t`Sales Invoice`,
        icon: 'file-text',
        about: t`A Sales Invoice is the bill you give to your customer when you sell something. It records what you sold, how much, and how much money the customer must pay you.`,
        steps: transactionSteps(t`Customer`, t`item`),
        tips: [
          t`After you Submit, press "Create" and then "Payment" to record money received from the customer.`,
        ],
        needs: ['customer', 'salesItem'],
      };
    case ModelNameEnum.SalesQuote:
      return {
        title: t`Sales Quote`,
        icon: 'file',
        about: t`A Sales Quote is a price offer you give to a customer before the sale. It does not change your accounts. Later you can turn it into a Sales Invoice with one click.`,
        steps: transactionSteps(t`Customer`, t`item`),
        needs: ['customer', 'salesItem'],
      };
    case ModelNameEnum.PurchaseInvoice:
      return {
        title: t`Purchase Invoice`,
        icon: 'shopping-cart',
        about: t`A Purchase Invoice is the bill you get from your supplier when you buy something. Enter it here so you know how much you must pay the supplier.`,
        steps: transactionSteps(t`Supplier`, t`item`),
        tips: [
          t`After you Submit, press "Create" and then "Payment" to record money you paid to the supplier.`,
        ],
        needs: ['supplier', 'purchaseItem'],
      };
    case ModelNameEnum.Payment:
      return {
        title: t`Payment`,
        icon: 'credit-card',
        about: t`A Payment records money that came in (received from a customer) or went out (paid to a supplier).`,
        steps: [
          t`The easy way: open the submitted invoice, press "Create" and then "Payment". Everything is filled for you.`,
          t`Or press "+ New" here, choose "Receive" for money coming in or "Pay" for money going out.`,
          t`Choose the customer or supplier, type the amount and choose Cash or Bank.`,
          t`Press "Save", then "Submit".`,
        ],
        needs: ['party'],
      };
    case ModelNameEnum.Party: {
      const isCustomer = filters.includes('Customer');
      const isSupplier = filters.includes('Supplier');
      return {
        title: isCustomer ? t`Customers` : isSupplier ? t`Suppliers` : t`Party`,
        icon: 'users',
        about: isCustomer
          ? t`Customers are the people or shops you sell to. Add each customer once with their name and phone number. Then you can pick them in every bill.`
          : isSupplier
          ? t`Suppliers are the people or shops you buy from. Add each supplier once with their name and phone number. Then you can pick them in every purchase bill.`
          : t`Here you keep all your customers and suppliers in one place.`,
        steps: [
          t`Press "+ New" at the top right.`,
          t`Type the name. Phone number and address are useful but not required.`,
          t`Press "Save". Done!`,
        ],
        tips: [
          t`The "Outstanding" amount shows how much money is still pending with this person.`,
        ],
      };
    }
    case ModelNameEnum.Item: {
      const isSales = filters.includes('Sales');
      const isPurchase = filters.includes('Purchases');
      return {
        title: isSales
          ? t`Sales Items`
          : isPurchase
          ? t`Purchase Items`
          : t`Items`,
        icon: 'package',
        about: t`Items are the products or services you sell or buy. Save the name and price once, and the app fills them in every bill for you.`,
        steps: [
          t`Press "+ New" at the top right.`,
          t`Type the item name and its price (Rate).`,
          t`Choose the unit, like Kg, Nos (pieces) or Litre.`,
          t`If you want the app to count stock, switch on "Track Item".`,
          t`Press "Save".`,
        ],
      };
    }
    case ModelNameEnum.JournalEntry:
      return {
        title: t`Journal Entry`,
        icon: 'book-open',
        about: t`A Journal Entry is for special entries that are not a sale, purchase or payment. For example: bank charges, salary, rent, or moving cash to the bank. If you are not sure, ask your accountant before using this.`,
        steps: [
          t`Press "+ New" at the top right.`,
          t`Choose the entry type and the date.`,
          t`Add rows: choose an account and type the amount in "Debit" or "Credit". Total debit must equal total credit.`,
          t`Press "Save", then "Submit".`,
        ],
      };
    case ModelNameEnum.Tax:
      return {
        title: t`Tax Templates`,
        icon: 'percent',
        about: t`A tax template holds your tax rates, like GST 5% or GST 18%. Set it on an item once, and tax is added to bills automatically.`,
        steps: [
          t`Press "+ New" at the top right.`,
          t`Give it a name, like "GST 18%".`,
          t`Add the tax account and the rate.`,
          t`Press "Save". Then open your items and choose this tax.`,
        ],
      };
    case ModelNameEnum.StockMovement:
      return {
        title: t`Stock Movement`,
        icon: 'repeat',
        about: t`Use a Stock Movement to add opening stock, move stock from one place to another, or remove damaged stock.`,
        steps: [
          t`Press "+ New" at the top right.`,
          t`Choose the movement type: "Material Receipt" to add stock, "Material Issue" to remove, "Material Transfer" to move.`,
          t`Add the items, quantity and location.`,
          t`Press "Save", then "Submit".`,
        ],
        needs: ['stockItem', 'location'],
      };
    case ModelNameEnum.Shipment:
      return {
        title: t`Shipment`,
        icon: 'truck',
        about: t`A Shipment records stock that goes out of your shop to a customer. Usually it is made from a Sales Invoice.`,
        steps: transactionSteps(t`Customer`, t`item`),
        needs: ['customer', 'stockItem', 'location'],
      };
    case ModelNameEnum.PurchaseReceipt:
      return {
        title: t`Purchase Receipt`,
        icon: 'download',
        about: t`A Purchase Receipt records stock that comes into your shop from a supplier. Usually it is made from a Purchase Invoice.`,
        steps: transactionSteps(t`Supplier`, t`item`),
        needs: ['supplier', 'stockItem', 'location'],
      };
    case ModelNameEnum.Location:
      return {
        title: t`Location`,
        icon: 'map-pin',
        about: t`A location is a place where you keep stock, like your shop or godown.`,
        steps: listSteps(),
      };
    case ModelNameEnum.PrintTemplate:
      return {
        title: t`Print Templates`,
        icon: 'printer',
        about: t`Print templates decide how your bills look on paper. You can choose one or copy and change it.`,
      };
    case ModelNameEnum.LoyaltyProgram:
      return {
        title: t`Loyalty Program`,
        icon: 'gift',
        about: t`A loyalty program gives points to customers when they buy. They can use the points later for a discount.`,
      };
    case ModelNameEnum.Lead:
      return {
        title: t`Lead`,
        icon: 'user-plus',
        about: t`A lead is a person who may become your customer. Keep their details here and follow up.`,
      };
    case ModelNameEnum.PricingRule:
      return {
        title: t`Pricing Rule`,
        icon: 'tag',
        about: t`A pricing rule gives an automatic discount or special price, for example "10% off when buying 10 or more".`,
        needs: ['item'],
      };
    case ModelNameEnum.CouponCode:
      return {
        title: t`Coupon Code`,
        icon: 'tag',
        about: t`A coupon code is a code the customer can use to get a discount on a bill.`,
      };
    case ModelNameEnum.Category:
      return {
        title: t`Category`,
        icon: 'tag',
        about: t`A category groups your bills, for example Retail, Wholesale or Online. Every bill can have one category. It is optional.`,
        steps: [
          t`Press "+ New" at the top right.`,
          t`Type the category name.`,
          t`Tick "Default" if most of your bills are in this category. New bills will pick it by themselves.`,
          t`Press "Save".`,
        ],
        tips: [
          t`Only one category can be Default. When you tick a new one, the old one is unticked.`,
          t`You can still change or clear the category on any bill.`,
        ],
      };
    case ModelNameEnum.PriceList:
      return {
        title: t`Price List`,
        icon: 'list',
        about: t`A price list keeps different prices for the same item, for example a wholesale price and a retail price.`,
        needs: ['item'],
      };
    case ModelNameEnum.Account:
      return {
        title: t`Account`,
        icon: 'book',
        about: t`An account is a head where money is recorded, like Cash, Bank, Sales or Rent.`,
      };
    default:
      return null;
  }
}

function getReportHelp(reportName: string): HelpContent {
  const reports: Record<string, HelpContent> = {
    GeneralLedger: {
      title: t`General Ledger`,
      about: t`The General Ledger shows every money entry, one by one, for each account. Use it to check the full history of an account or a customer.`,
    },
    ProfitAndLoss: {
      title: t`Profit And Loss`,
      about: t`Profit and Loss shows your income and expenses for a period. If income is more than expenses, you made a profit.`,
    },
    BalanceSheet: {
      title: t`Balance Sheet`,
      about: t`The Balance Sheet shows what your business owns (cash, stock, money to receive) and what it owes (loans, money to pay) on a date.`,
    },
    TrialBalance: {
      title: t`Trial Balance`,
      about: t`The Trial Balance lists the balance of every account. Your accountant uses it to check that the books are correct.`,
    },
    StockLedger: {
      title: t`Stock Ledger`,
      about: t`The Stock Ledger shows every time stock came in or went out, for each item.`,
    },
    StockBalance: {
      title: t`Stock Balance`,
      about: t`Stock Balance shows how much of each item you have right now, and its value.`,
    },
    GSTR1: {
      title: t`GSTR1`,
      about: t`GSTR1 lists your sales with GST, ready for filing your GST return.`,
    },
    GSTR2: {
      title: t`GSTR2`,
      about: t`GSTR2 lists your purchases with GST, ready for checking your GST return.`,
    },
  };

  const help = reports[reportName] ?? {
    title: t`Report`,
    about: t`This report shows a summary of your entries.`,
  };

  return {
    icon: 'bar-chart-2',
    steps: [
      t`Use the boxes at the top to choose the dates and other filters.`,
      t`The report updates by itself when you change a filter.`,
      t`Use the "Print" or "Export" buttons at the top right to print or save it.`,
    ],
    ...help,
  };
}

function getPageContent(route: RouteLocationNormalizedLoaded): HelpContent {
  const path = route.path;
  const schemaName = String(route.params.schemaName ?? '');
  const query = route.query as Record<string, unknown>;

  if (path === '/') {
    return {
      title: t`Dashboard`,
      icon: 'home',
      about: t`The Dashboard is your home page. It shows a quick picture of your business: money coming in, money going out, profit, and money still pending.`,
      steps: [
        t`Use the left menu to go to any page.`,
        t`Use the period box at the top right to see this month, this quarter or this year.`,
        t`Tap on a box to see more details.`,
      ],
      tips: [
        t`New here? Start with "Get Started" in the left menu. It shows what to set up first.`,
      ],
    };
  }

  if (path.startsWith('/get-started')) {
    return {
      title: t`Get Started`,
      icon: 'flag',
      about: t`This page shows the things to set up before you start. Do them one by one, from top to bottom.`,
      steps: [
        t`First add your customers and suppliers.`,
        t`Then add your items (products or services) with prices.`,
        t`Now you can make sales and purchase bills.`,
        t`Each box turns green when it is done.`,
      ],
    };
  }

  if (path.startsWith('/list/') || path.startsWith('/edit/')) {
    const help = getSchemaHelp(schemaName, query);
    const isList = path.startsWith('/list/');
    const label = fyo.schemaMap[schemaName]?.label ?? schemaName;
    if (help) {
      help.steps ??= isList ? listSteps() : [];
      return help;
    }

    return {
      title: label,
      about: isList
        ? t`This page lists all your ${label} entries.`
        : t`Fill this form and press "Save" to keep it.`,
      steps: isList
        ? listSteps()
        : [
            t`Fields with a red star (*) must be filled.`,
            t`Press "Save" when done.`,
          ],
    };
  }

  if (path.startsWith('/report/')) {
    return getReportHelp(String(route.params.reportClassName ?? ''));
  }

  if (path.startsWith('/chart-of-accounts')) {
    return {
      title: t`Chart of Accounts`,
      icon: 'layers',
      about: t`This is the list of all your account heads, like Cash, Bank, Sales, Purchase, Rent. The app already made the common ones for you. Usually you do not need to change anything here.`,
      steps: [
        t`Tap on a group to open it and see the accounts inside.`,
        t`To add a new account, open a group and press "Add Account".`,
      ],
      tips: [
        t`If you are not sure, ask your accountant before changing accounts.`,
      ],
    };
  }

  if (path.startsWith('/import-wizard')) {
    return {
      title: t`Import Wizard`,
      icon: 'upload',
      about: t`Use the Import Wizard to add many customers, items or entries at once from an Excel (CSV) file, instead of typing them one by one.`,
      steps: [
        t`Choose what you want to import.`,
        t`Download the template, fill it in Excel and save as CSV.`,
        t`Select the file, check the rows and press "Import".`,
      ],
    };
  }

  if (path.startsWith('/settings')) {
    return {
      title: t`Settings`,
      icon: 'settings',
      about: t`Here you change your company details, invoice settings, and turn on extra features like Inventory (stock).`,
      steps: [
        t`Choose a tab at the bottom.`,
        t`Change what you need.`,
        t`Press "Save" at the top right.`,
      ],
    };
  }

  if (path.startsWith('/pos')) {
    return {
      title: t`Point of Sale`,
      icon: 'shopping-bag',
      about: t`Point of Sale is the fast billing counter for walk-in customers.`,
      steps: [
        t`Tap the items the customer buys, or scan the barcode.`,
        t`Change the quantity if needed.`,
        t`Press "Pay", choose Cash or other method, and finish the sale.`,
      ],
      needs: ['salesItem'],
    };
  }

  if (path.startsWith('/print') || path.startsWith('/report-print')) {
    return {
      title: t`Print`,
      icon: 'printer',
      about: t`This page shows how the document will look on paper.`,
      steps: [t`Press "Save as PDF" to save or print it.`],
    };
  }

  if (path.startsWith('/template-builder')) {
    return {
      title: t`Print Templates`,
      icon: 'printer',
      about: t`Here you can change how your printed bills look. This is for advanced users.`,
    };
  }

  if (path.startsWith('/customize-form')) {
    return {
      title: t`Customize Form`,
      icon: 'sliders',
      about: t`Here you can add your own extra fields to forms. This is for advanced users.`,
    };
  }

  return {
    title: t`Help`,
    about: t`Use the left menu to go to any page. Press the "Help" button on any page to learn what it does.`,
  };
}

export function getPageHelp(route: RouteLocationNormalizedLoaded): PageHelp {
  const content = getPageContent(route);
  const allNeeds = getNeeds();
  return {
    title: content.title,
    icon: content.icon ?? 'info',
    about: content.about,
    steps: content.steps ?? [],
    tips: content.tips ?? [],
    needs: (content.needs ?? [])
      .map((k) => allNeeds[k])
      .filter((n): n is HelpNeed => !!n)
      .filter((n) => {
        if (['stockItem', 'location'].includes(n.key)) {
          return !!fyo.singles.AccountingSettings?.enableInventory;
        }
        return true;
      }),
  };
}

/**
 * Returns the needs of the current page that are not yet set up.
 */
export async function getMissingNeeds(
  route: RouteLocationNormalizedLoaded
): Promise<HelpNeed[]> {
  const { needs } = getPageHelp(route);
  const missing: HelpNeed[] = [];
  for (const need of needs) {
    if (!(await need.check())) {
      missing.push(need);
    }
  }
  return missing;
}
