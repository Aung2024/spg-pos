import type { Translation } from './en';

const my: Translation = {
  app: { name: 'ရွှေပင်ကြီး POS', short: 'ရွှေပင်ကြီး' },
  unit: { mmk: 'ကျပ်', kyat: 'ကျပ်', pae: 'ပဲ', yway: 'ရွေး', kyatFull: 'ကျပ်', paeFull: 'ပဲ', ywayFull: 'ရွေး', gram: 'ဂရမ်', perKyat: '၁ ကျပ်သား (၁၆ ပဲရည်) နှုန်း' },
  role: { admin: 'အက်ဒမင်', account: 'စာရင်းကိုင်', sales: 'အရောင်း' },
  nav: { dashboard: 'ခြုံငုံသုံးသပ်ချက်', pos: 'အရောင်း (POS)', sales: 'ဘောင်ချာများ', inventory: 'ပစ္စည်းစာရင်း', expenses: 'အသုံးစရိတ်', users: 'အသုံးပြုသူများ', settings: 'ဆက်တင်', logout: 'ထွက်မည်' },
  common: {
    save: 'သိမ်းမည်', cancel: 'မလုပ်တော့ပါ', close: 'ပိတ်မည်', edit: 'ပြင်မည်', delete: 'ဖျက်မည်', add: 'ထည့်မည်', search: 'ရှာမည်',
    loading: 'ဖွင့်နေသည်…', saving: 'သိမ်းနေသည်…', all: 'အားလုံး', none: 'မရှိ', yes: 'ဟုတ်', no: 'မဟုတ်', confirm: 'အတည်ပြုမည်',
    total: 'စုစုပေါင်း', date: 'နေ့စွဲ', from: 'မှ', to: 'အထိ', note: 'မှတ်ချက်', actions: 'လုပ်ဆောင်ချက်', status: 'အခြေအနေ',
    print: 'ပရင့်ထုတ်မည်', back: 'နောက်သို့', today: 'ယနေ့', thisMonth: 'ဤလ', lastMonth: 'ယခင်လ', empty: 'မရှိသေးပါ',
    retry: 'ပြန်ကြိုးစားမည်', language: 'ဘာသာစကား', active: 'အသုံးပြုနေ', inactive: 'ပိတ်ထား', optional: 'မဖြစ်မနေမဟုတ်', export: 'Excel ထုတ်မည်',
  },
  login: {
    title: 'အကောင့်ဝင်ရန်', username: 'အသုံးပြုသူအမည်', password: 'စကားဝှက်', submit: 'ဝင်မည်',
    disabled: 'ဤအကောင့်ကို ပိတ်ထားပါသည်။ အက်ဒမင်ကို ဖွင့်ပေးရန် ပြောပါ။',
    notConfigured: 'Supabase မချိတ်ရသေးပါ။ Demo ဖြင့် UI ကို ကြည့်နိုင်ပါသည်။',
    tagline: 'ရွှေရောင်းချမှု · ပစ္စည်းစာရင်း · အသုံးစရိတ်',
    or: 'သို့မဟုတ်',
    demo: 'Demo UI ကြည့်မည်',
    demoHelp: 'Excel မှ နမူနာပစ္စည်းများသုံးသည်။ ဆာဗာသို့ မသိမ်းပါ။',
  },
  demo: {
    banner: 'Demo mode — ဤဘရောက်ဇာတွင်သာ ရှိသည်',
  },
  gold: {
    current: 'ရွှေဈေး', set: 'ရွှေဈေး သတ်မှတ်မည်', newPrice: '၁ ကျပ်သား ဈေးနှုန်းအသစ် (ကျပ်)', history: 'ရွှေဈေး မှတ်တမ်း',
    notSet: 'မသတ်မှတ်ရသေး', setBy: 'သတ်မှတ်သူ', updated: 'ရွှေဈေး ပြောင်းပြီးပါပြီ', confirmBig: 'ဈေးနှုန်း {{pct}}% ပြောင်းလဲမည်။ ဆက်လုပ်မလား?',
    help: 'အခေါက်ရွှေ (၁၆ ပဲရည်) ၁ ကျပ်သား ဈေးနှုန်း။ ပစ္စည်းဈေးအားလုံး ချက်ချင်း ပြောင်းပါမည်။',
  },
  item: {
    code: 'ကုတ်', name: 'ပစ္စည်းအမည်', category: 'ပစ္စည်းအမျိုးအစား', purity: 'ပဲရည်', weight: 'အလေးချိန်', grams: 'ဂရမ်',
    wastage: 'အလျော့တွက်', totalWeight: 'ပေါင်းချိန်', labour: 'လက်ခ', price: 'တန်ဖိုး', notes: 'မှတ်ချက်',
    status: { in_stock: 'လက်ကျန်ရှိ', sold: 'ရောင်းပြီး', removed: 'ဖယ်ရှားပြီး' },
    weightMode: 'အလေးချိန် ထည့်ပုံ', kpy: 'ကျပ် / ပဲ / ရွေး', gramsMode: 'ဂရမ်',
    pricePreview: 'လက်ရှိရွှေဈေးဖြင့် တန်ဖိုး', gramsEquivalent: '≈ {{g}} ဂရမ်',
  },
  inventory: {
    title: 'ပစ္စည်းစာရင်း', addItem: 'ပစ္စည်းအသစ်', editItem: 'ပစ္စည်းပြင်ရန်', import: 'Excel မှ ထည့်မည်', itemsCount: 'ပစ္စည်း {{count}} ခု',
    stockValue: 'လက်ကျန်တန်ဖိုး', searchPlaceholder: 'ကုတ် သို့မဟုတ် အမည်ဖြင့် ရှာပါ…', saved: 'သိမ်းပြီးပါပြီ', markRemoved: 'ဖယ်ရှားမည်',
    deleteConfirm: '{{code}} ကို ဖျက်မလား? ပြန်မရပါ။',
    deleted: 'ဖျက်ပြီးပါပြီ',
    deleteBlocked: 'ဤပစ္စည်း ဘောင်ချာတွင် ပါနေသောကြောင့် ဖျက်၍ မရပါ။',
    printLabels: 'တံဆိပ် ပရင့်ထုတ်မည်',
    printLabelsHelp: 'ယခုပြထားသော ပစ္စည်း {{count}} ခုအတွက် ဘားကုဒ်တံဆိပ်။ ဘားကုဒ်သည် ပစ္စည်းကုတ်ဖြစ်၍ POS တွင် scan ဖတ်နိုင်သည်။ မျဉ်းကြောင်းအတိုင်း ဖြတ်ပါ။',
    soldWarning: 'ဤပစ္စည်း ရောင်းပြီးပါပြီ။ ပြင်ဆင်ခြင်းသည် ဘောင်ချာကို မပြောင်းပါ။',
    importTitle: 'Excel မှ ထည့်သွင်းရန်', importHelp: 'ပစ္စည်းစာရင်း Excel ဖိုင် (“SPG Inventory.xlsx” ပုံစံ) ကို ရွေးပါ။ ကုတ်တူလျှင် ပြင်ဆင်မည်၊ ကုတ်အသစ်ဖြစ်လျှင် ထည့်မည်။ ရောင်းပြီးပစ္စည်းများ မပြောင်းပါ။',
    importPreview: 'ပစ္စည်း {{count}} ခု တွေ့ပါသည်', importRun: '{{count}} ခု ထည့်မည်', importDone: '{{count}} ခု ထည့်ပြီးပါပြီ',
    importWarnings: 'သတိပေးချက်များ', importPriceNote: 'ဖိုင်ထဲမှ ရွှေဈေး: {{price}} (အလိုအလျောက် မပြောင်းပါ — ရွှေဈေးခလုတ်မှ သတ်မှတ်ပါ)။',
  },
  pos: {
    title: 'အရောင်း', scanPlaceholder: 'ကုတ်ကို scan ဖတ် သို့မဟုတ် ရိုက်ပြီး Enter နှိပ်ပါ…', cart: 'ရောင်းမည့်ပစ္စည်း', emptyCart: 'ပစ္စည်းကို scan ဖတ်ပါ သို့မဟုတ် နှိပ်ပါ',
    customer: 'ဝယ်သူ', customerName: 'အမည်', customerPhone: 'ဖုန်း', customerAddress: 'လိပ်စာ',
    discount: 'လျှော့ဈေး', tax: 'အခွန်', subtotal: 'ပေါင်း', grandTotal: 'စုစုပေါင်း', payment: 'ငွေပေးချေမှု',
    checkout: 'ရောင်းမည်', confirmCheckout: '{{total}} ဖြင့် ရောင်းမည်လား?', notFound: 'ကုတ် {{code}} ဖြင့် လက်ကျန်ပစ္စည်း မရှိပါ',
    alreadyInCart: '{{code}} ထည့်ပြီးသားဖြစ်သည်', saleDone: 'ရောင်းပြီးပါပြီ', newSale: 'အရောင်းအသစ်', clear: 'ရှင်းမည်',
    available: 'လက်ကျန် {{count}} ခု', priceChanged: 'ရွှေဈေး ပြောင်းသွားပါပြီ — ဈေးနှုန်းအသစ်ကို ဝယ်သူနှင့် အတည်ပြုပါ။',
  },
  payment: { cash: 'ငွေသား', kbzpay: 'KBZPay', wavepay: 'WavePay', ayapay: 'AYA Pay', bank: 'ဘဏ်လွှဲ' },
  sales: {
    title: 'ဘောင်ချာများ', voucherNo: 'ဘောင်ချာနံပါတ်', time: 'အချိန်', items: 'ပစ္စည်း', seller: 'ရောင်းသူ', void: 'ပယ်ဖျက်မည်',
    voidReason: 'ပယ်ဖျက်ရသည့် အကြောင်းရင်း', voided: 'ပယ်ဖျက်ပြီး', voidConfirm: 'ဤအရောင်းကို ပယ်ဖျက်မလား? ပစ္စည်းများ လက်ကျန်သို့ ပြန်ရောက်ပါမည်။',
    completed: 'ပြီးစီး', count: 'ဘောင်ချာ {{count}} စောင်', reprint: 'ဘောင်ချာ ပရင့်ထုတ်မည်', goldUsed: 'အသုံးပြုသည့် ရွှေဈေး',
  },
  voucher: {
    name: 'အမည်', address: 'လိပ်စာ', phone: 'ဖုန်း', date: 'နေ့စွဲ', no: 'ဘောင်ချာနံပါတ်', seller: 'ရောင်းသူ',
    goldPrice: 'ရွှေဈေးနှုန်း', item: 'ပစ္စည်း', amount: 'တန်ဖိုး', subtotal: 'ပေါင်း', discount: 'Discount', tax: 'TAX',
    total: 'စုစုပေါင်း', payment: 'ငွေပေးချေမှု', staffSign: 'တာဝန်ခံလက်မှတ်', recorderSign: 'စာရင်းသွင်းသူလက်မှတ်', void: 'ပယ်ဖျက်ပြီး',
  },
  expenses: {
    title: 'အသုံးစရိတ်', add: 'စရိတ်ထည့်မည်', edit: 'စရိတ်ပြင်မည်', category: 'အမျိုးအစား', amount: 'ပမာဏ (ကျပ်)',
    description: 'အကြောင်းအရာ', receipt: 'ပြေစာဓာတ်ပုံ', viewReceipt: 'ပြေစာကြည့်မည်', addedBy: 'ထည့်သူ',
    saved: 'သိမ်းပြီးပါပြီ', byCategory: 'အမျိုးအစားအလိုက်', deleteConfirm: 'ဤစရိတ်ကို ဖျက်မလား?',
  },
  dashboard: {
    title: 'ခြုံငုံသုံးသပ်ချက်', salesTotal: 'အရောင်း', salesCount: 'ဘောင်ချာ', itemsSold: 'ရောင်းပြီးပစ္စည်း', expenses: 'အသုံးစရိတ်',
    net: 'အရောင်း − စရိတ်', stock: 'လက်ကျန်', stockValue: 'လက်ကျန်တန်ဖိုး (လက်ရှိရွှေဈေး)', stockWeight: 'လက်ကျန်ရွှေ အလေးချိန်',
    salesByDay: 'နေ့အလိုက် အရောင်း', salesByCategory: 'အမျိုးအစားအလိုက် အရောင်း', expensesByCategory: 'အမျိုးအစားအလိုက် စရိတ်', discounts: 'လျှော့ဈေးပေးမှု',
  },
  users: {
    title: 'အသုံးပြုသူများ', add: 'အသုံးပြုသူ ထည့်မည်', fullName: 'အမည်အပြည့်', username: 'အသုံးပြုသူအမည်', password: 'စကားဝှက်', role: 'ရာထူး',
    resetPassword: 'စကားဝှက် ပြောင်းမည်', newPassword: 'စကားဝှက်အသစ်', deactivate: 'ပိတ်မည်', activate: 'ဖွင့်မည်',
    created: 'အသုံးပြုသူ ထည့်ပြီးပါပြီ', you: 'သင်', functionHelp: 'အသုံးပြုသူ စီမံရန် “admin-create-user” Edge Function ကို deploy လုပ်ထားရန် လိုသည်။',
  },
  settings: {
    title: 'ဆက်တင်', general: 'ဈေးနှုန်းတွက်ချက်မှု', gramsPerKyat: '၁ ကျပ်သား ဂရမ်', taxPercent: 'အခွန် %', shop: 'ဆိုင်အချက်အလက် (ဘောင်ချာ)',
    shopName: 'ဆိုင်အမည်', shopSubtitle: 'ဆိုင်အမည် (ခွဲ)', shopAddress: 'လိပ်စာ', shopPhone: 'ဖုန်း', shopTagline: 'ဆုတောင်းစာ',
    voucherTerms: 'ဘောင်ချာ စည်းကမ်းချက်', voucherFooter: 'ဘောင်ချာ အောက်ခြေစာ', saved: 'သိမ်းပြီးပါပြီ',
    expenseCategories: 'စရိတ် အမျိုးအစားများ', itemCategories: 'ပစ္စည်း အမျိုးအစားများ', prefix: 'ကုတ် အက္ခရာ', nameMy: 'အမည် (မြန်မာ)', nameEn: 'အမည် (English)',
  },
  errors: {
    ITEM_NOT_AVAILABLE: 'ပစ္စည်းတစ်ခု သို့မဟုတ် အများ ရောင်းပြီး/ဖယ်ရှားပြီး ဖြစ်နေပါသည်။ ပြန်စစ်ပေးပါ။',
    PRICE_CHANGED: 'ရောင်းနေစဉ် ရွှေဈေး ပြောင်းသွားပါသည်။ စုစုပေါင်းအသစ်ကို စစ်ပါ။',
    EMPTY_CART: 'ပစ္စည်း မထည့်ရသေးပါ။', NO_GOLD_PRICE: 'မရောင်းမီ ရွှေဈေး သတ်မှတ်ပါ။',
    BAD_DISCOUNT: 'လျှော့ဈေးသည် ၀ နှင့် ပေါင်းငွေကြား ဖြစ်ရပါမည်။', FORBIDDEN: 'ဤလုပ်ဆောင်ချက်ကို ခွင့်မပြုပါ။',
    REASON_REQUIRED: 'အကြောင်းရင်း ထည့်ပါ။', NOT_FOUND: 'မတွေ့ပါ သို့မဟုတ် ပြောင်းပြီးသား ဖြစ်သည်။',
    LAST_ADMIN: 'အနည်းဆုံး အက်ဒမင် တစ်ယောက် ရှိရပါမည်။', DUPLICATE_CODE: 'ဤကုတ် ရှိပြီးသားဖြစ်သည်။',
    BAD_LOGIN: 'အသုံးပြုသူအမည် သို့မဟုတ် စကားဝှက် မှားနေပါသည်။', NETWORK: 'ဆာဗာနှင့် ချိတ်ဆက်မှု မရှိပါ။ အင်တာနက် စစ်ပါ။', generic: 'အမှားတစ်ခု ဖြစ်ပွားခဲ့သည်',
  },
};

export default my;
