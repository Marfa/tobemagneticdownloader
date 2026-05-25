/**
 * Проверка: у каждого ключа ru есть перевод en (и наоборот), в en нет кириллицы.
 */
const { messages } = require('../src/i18n-messages');

const cyrillic = /[А-Яа-яЁё]/;
const ruKeys = Object.keys(messages.ru).sort();
const enKeys = Object.keys(messages.en).sort();
let failed = false;

const onlyRu = ruKeys.filter((k) => !messages.en[k]);
const onlyEn = enKeys.filter((k) => !messages.ru[k]);

if (onlyRu.length) {
  failed = true;
  console.error('Keys missing in en:', onlyRu);
}
if (onlyEn.length) {
  failed = true;
  console.error('Keys missing in ru:', onlyEn);
}

for (const key of ruKeys) {
  const en = messages.en[key];
  if (en && cyrillic.test(en)) {
    failed = true;
    console.error(`Cyrillic in en[${key}]:`, en);
  }
}

if (failed) {
  process.exit(1);
}

console.log(`OK: ${ruKeys.length} keys in ru and en`);
