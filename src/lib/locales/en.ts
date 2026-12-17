const en = {
  app: { name: 'Shwe Pin Gyi POS', short: 'SPG POS' },
  unit: { mmk: 'Ks', kyat: 'K', pae: 'P', yway: 'Y', kyatFull: 'Kyat', paeFull: 'Pae', ywayFull: 'Yway', gram: 'g', perKyat: 'per kyat (16 pae gold)' },
  role: { admin: 'Admin', account: 'Account', sales: 'Sales' },
  nav: { dashboard: 'Dashboard', pos: 'POS', sales: 'Sales', inventory: 'Inventory', expenses: 'Expenses', users: 'Users', settings: 'Settings', logout: 'Log out' },
  common: {
    save: 'Save', cancel: 'Cancel', close: 'Close', edit: 'Edit', delete: 'Delete', add: 'Add', search: 'Search',
    loading: 'Loading…', saving: 'Saving…', all: 'All', none: 'None', yes: 'Yes', no: 'No', confirm: 'Confirm',
    total: 'Total', date: 'Date', from: 'From', to: 'To', note: 'Note', actions: 'Actions', status: 'Status',
    print: 'Print', back: 'Back', today: 'Today', thisMonth: 'This month', lastMonth: 'Last month', empty: 'Nothing here yet',
    retry: 'Retry', language: 'Language', active: 'Active', inactive: 'Inactive', optional: 'optional', export: 'Export Excel',
  },
  login: {
    title: 'Sign in', username: 'Username', password: 'Password', submit: 'Sign in',
    disabled: 'This account is not active. Ask an admin to activate it.',
    notConfigured: 'Supabase is not configured yet. You can still preview the app in demo mode.',
    tagline: 'Gold & jewellery sales · inventory · expenses',
    or: 'or',
    demo: 'Preview demo UI',
    demoHelp: 'Uses sample stock from your Excel. Nothing is saved to a server.',
  },
  demo: {
    banner: 'Demo mode — data stays in this browser only',
  },
  gold: {
    current: 'Gold price', set: 'Set gold price', newPrice: 'New price per kyat (MMK)', history: 'Price history',
    notSet: 'Not set', setBy: 'Set by', updated: 'Gold price updated', confirmBig: 'This changes the price by {{pct}}%. Continue?',
    help: 'Price of 1 kyat of pure (16 pae) gold. All item prices update immediately.',
  },
  item: {
    code: 'Code', name: 'Item name', category: 'Category', purity: 'Purity (pae)', weight: 'Weight', grams: 'Grams',
    wastage: 'Wastage', totalWeight: 'Total weight', labour: 'Labour fee', price: 'Price', notes: 'Notes',
    status: { in_stock: 'In stock', sold: 'Sold', removed: 'Removed' },
    weightMode: 'Enter weight as', kpy: 'Kyat / Pae / Yway', gramsMode: 'Grams',
    pricePreview: 'Price at current gold price', gramsEquivalent: '≈ {{g}} g',
  },
  inventory: {
    title: 'Inventory', addItem: 'Add item', editItem: 'Edit item', import: 'Import Excel', itemsCount: '{{count}} items',
    stockValue: 'Stock value', searchPlaceholder: 'Search code or name…', saved: 'Item saved', markRemoved: 'Mark removed',
    deleteConfirm: 'Delete {{code}}? This cannot be undone.',
    deleted: 'Item deleted',
    deleteBlocked: 'This item is on a voucher and cannot be deleted.',
    printLabels: 'Print labels',
    printLabelsHelp: 'Barcode labels for the {{count}} items shown. Each barcode is the item code, so it scans at the POS. Cut along the dashed lines.',
    soldWarning: 'This item is sold. Changing it does not change the voucher.',
    importTitle: 'Import from Excel', importHelp: 'Choose the inventory workbook (same layout as “SPG Inventory.xlsx”). Items are matched by code: existing codes are updated, new codes are added. Sold items stay sold.',
    importPreview: '{{count}} items found', importRun: 'Import {{count}} items', importDone: 'Imported {{count}} items',
    importWarnings: 'Warnings', importPriceNote: 'Workbook gold price: {{price}} (not applied — set it from the gold price button).',
  },
  pos: {
    title: 'Point of Sale', scanPlaceholder: 'Scan or type item code, press Enter…', cart: 'Cart', emptyCart: 'Scan or tap an item to add it',
    customer: 'Customer', customerName: 'Name', customerPhone: 'Phone', customerAddress: 'Address',
    discount: 'Discount', tax: 'Tax', subtotal: 'Subtotal', grandTotal: 'Total', payment: 'Payment',
    checkout: 'Complete sale', confirmCheckout: 'Complete this sale for {{total}}?', notFound: 'No in-stock item with code {{code}}',
    alreadyInCart: '{{code}} is already in the cart', saleDone: 'Sale completed', newSale: 'New sale', clear: 'Clear cart',
    available: '{{count}} in stock', priceChanged: 'Gold price changed — prices in the cart were updated. Please confirm with the customer.',
  },
  payment: { cash: 'Cash', kbzpay: 'KBZPay', wavepay: 'WavePay', ayapay: 'AYA Pay', bank: 'Bank transfer' },
  sales: {
    title: 'Sales', voucherNo: 'Voucher no.', time: 'Time', items: 'Items', seller: 'Seller', void: 'Void sale',
    voidReason: 'Reason for voiding', voided: 'Voided', voidConfirm: 'Void this sale? Its items go back into stock.',
    completed: 'Completed', count: '{{count}} sales', reprint: 'Print voucher', goldUsed: 'Gold price used',
  },
  voucher: {
    name: 'Name', address: 'Address', phone: 'Phone', date: 'Date', no: 'No.', seller: 'Seller',
    goldPrice: 'Gold price', item: 'Item', amount: 'Amount', subtotal: 'Subtotal', discount: 'Discount', tax: 'Tax',
    total: 'Total', payment: 'Payment', staffSign: 'Staff signature', recorderSign: 'Recorded by', void: 'VOID',
  },
  expenses: {
    title: 'Expenses', add: 'Add expense', edit: 'Edit expense', category: 'Category', amount: 'Amount (MMK)',
    description: 'Description', receipt: 'Receipt photo', viewReceipt: 'View receipt', addedBy: 'Added by',
    saved: 'Expense saved', byCategory: 'By category', deleteConfirm: 'Delete this expense?',
  },
  dashboard: {
    title: 'Dashboard', salesTotal: 'Sales', salesCount: 'Vouchers', itemsSold: 'Items sold', expenses: 'Expenses',
    net: 'Sales − expenses', stock: 'In stock', stockValue: 'Stock value (current gold price)', stockWeight: 'Stock gold weight',
    salesByDay: 'Sales by day', salesByCategory: 'Sales by category', expensesByCategory: 'Expenses by category', discounts: 'Discounts given',
  },
  users: {
    title: 'Users', add: 'Add user', fullName: 'Full name', username: 'Username', password: 'Password', role: 'Role',
    resetPassword: 'Reset password', newPassword: 'New password', deactivate: 'Deactivate', activate: 'Activate',
    created: 'User created', you: 'you', functionHelp: 'User management needs the “admin-create-user” Edge Function deployed.',
  },
  settings: {
    title: 'Settings', general: 'Pricing', gramsPerKyat: 'Grams per kyat', taxPercent: 'Tax %', shop: 'Shop details (voucher)',
    shopName: 'Shop name', shopSubtitle: 'Subtitle', shopAddress: 'Address', shopPhone: 'Phone', shopTagline: 'Tagline',
    voucherTerms: 'Voucher terms', voucherFooter: 'Voucher footer', saved: 'Settings saved',
    expenseCategories: 'Expense categories', itemCategories: 'Item categories', prefix: 'Code prefix', nameMy: 'Name (Myanmar)', nameEn: 'Name (English)',
  },
  errors: {
    ITEM_NOT_AVAILABLE: 'One or more items were already sold or removed. The cart has been refreshed.',
    PRICE_CHANGED: 'The gold price changed while you were selling. Prices in the cart are updated — please check the new total.',
    EMPTY_CART: 'The cart is empty.', NO_GOLD_PRICE: 'Set the gold price before selling.',
    BAD_DISCOUNT: 'Discount must be between 0 and the subtotal.', FORBIDDEN: 'You do not have permission to do that.',
    REASON_REQUIRED: 'Please give a reason.', NOT_FOUND: 'Not found or already changed.',
    LAST_ADMIN: 'There must be at least one active admin.', DUPLICATE_CODE: 'That item code already exists.',
    BAD_LOGIN: 'Wrong username or password.', NETWORK: 'No connection to the server. Check the internet.', generic: 'Something went wrong',
  },
};

export default en;

type DeepStrings<T> = { [K in keyof T]: T[K] extends string ? string : DeepStrings<T[K]> };
export type Translation = DeepStrings<typeof en>;
