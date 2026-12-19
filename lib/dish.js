// Shared by the server (export, state) and the browser (cards, summary).
const L = (s) => new RegExp('\\b(?:' + s + ')', 'i');
const CATS = [
  { id: 'sweet', label: 'Sweet', emoji: '🍮', en: L('mishti|misti|payesh|firni|rosh|malai|cake|pitha|pudding|sweet|dessert|halua|halwa|sandesh|rasgulla|jilapi|jalebi|ice ?cream|chocolate|kheer|doi|brownie|cookie|custard|cupcake'), bn: /মিষ্টি|পায়েস|ফিরনি|রসমালাই|পিঠা|হালুয়া|দই|কেক/ },
  { id: 'fish', label: 'Fish', emoji: '🐟', en: L('mach|fish|ilish|hilsa|chingri|prawn|shrimp|rui|katla|pabda|bhetki|shutki|pomfret|koi|tuna|crab|kakra'), bn: /মাছ|ইলিশ|চিংড়ি|রুই|কাতলা|পাবদা|ভেটকি|শুটকি|কাঁকড়া/ },
  { id: 'rice', label: 'Rice', emoji: '🍚', en: L('polao|pulao|biryani|biriyani|tehari|khichuri|khichdi|bhat|rice|pasta|noodle|paratha|porota|ruti|naan|roti|luchi|kacchi|fried rice'), bn: /পোলাও|পোলাউ|বিরিয়ানি|তেহারি|খিচুড়ি|ভাত|কাচ্চি|পরোটা|রুটি|নান/ },
  { id: 'meat', label: 'Meat', emoji: '🍖', en: L('mangsho|mansho|gosht|beef|mutton|khasi|chicken|murgi|morog|kebab|kabab|bhuna|roast|rezala|korma|kofta|steak|burger|sausage|duck|hash|chap|tikka|bbq|grill'), bn: /মাংস|গোশত|গরু|খাসি|মুরগি|মুরগী|কাবাব|ভুনা|রেজালা|কোর্মা|কালা ভুনা|হাঁস/ },
  { id: 'veg', label: 'Veg', emoji: '🥗', en: L('sobji|sabji|shobji|veg|salad|bhorta|bharta|shak|dal|daal|aloo|alu|begun|lau|potol|korola|vaji|bhaji|chorchori|labra|fuchka|chotpoti|soup'), bn: /সবজি|সবজী|ভর্তা|ভর্তি|শাক|ডাল|আলু|বেগুন|লাউ|পটল|করলা|ভাজি|চচ্চড়ি|ফুচকা|চটপটি/ },
];
export const OTHER = { id: 'other', label: 'Other', emoji: '🍽️' };
export const CATEGORIES = [...CATS.map(({ id, label, emoji }) => ({ id, label, emoji })), OTHER];

export function dishCat(text) {
  const s = String(text || '');
  for (const c of CATS) if (c.en.test(s) || c.bn.test(s)) return { id: c.id, label: c.label, emoji: c.emoji };
  return OTHER;
}

// "Payesh, kebab" becomes two wishes. Up to 5 per person.
export function splitWishes(text) {
  const seen = new Set();
  const out = [];
  for (const raw of String(text || '').split(/[,،;\n]+/)) {
    const label = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
    const key = wishKey(label);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(label);
    if (out.length >= 5) break;
  }
  return out;
}

export function wishKey(label) {
  return String(label || '').trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 40);
}
