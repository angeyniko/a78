// Каталог конфигуратора ⇄ Excel из терминала.
//   npm run catalog:export [-- файл.xlsx]   → data/configurator.xlsx (по умолчанию)
//   npm run catalog:import -- файл.xlsx     ← проверка, резервная копия в data/backups/, замена каталога
// Путь к каталогу — LANDING_CATALOG (по умолчанию data/configurator.json).
// Работающий сервер подхватит новый каталог сам, перезапуск не нужен.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { catalogToXlsx, xlsxToCatalog } from '../server/configurator/excel.js';
import { createCatalogStore, countTodo } from '../server/configurator/catalog.js';

const [cmd, fileArg] = process.argv.slice(2);
const catalogFile = path.resolve(process.env.LANDING_CATALOG || 'data/configurator.json');
const store = createCatalogStore(catalogFile);

if (cmd === 'export') {
  const out = path.resolve(fileArg || 'data/configurator.xlsx');
  await writeFile(out, await catalogToXlsx(await store.get()));
  console.log(`Каталог выгружен: ${path.relative(process.cwd(), out)}`);
} else if (cmd === 'import') {
  if (!fileArg) {
    console.error('Укажите файл: npm run catalog:import -- data/configurator.xlsx');
    process.exit(1);
  }
  const base = await store.get().catch(() => ({}));
  const { catalog, errors } = await xlsxToCatalog(await readFile(path.resolve(fileArg)), { base });
  if (errors.length) {
    console.error('В файле есть ошибки — каталог не изменён:');
    for (const e of errors) console.error(`  • ${e}`);
    process.exit(1);
  }
  const result = await store.replace(catalog);
  if (!result.ok) {
    console.error('Каталог не изменён:', result.errors.join('; '));
    process.exit(1);
  }
  const todo = countTodo(catalog);
  console.log(`Каталог обновлён: пакетов ${catalog.packages.length}, устройств ${catalog.devices.length}, функций ${catalog.functions.length}.`);
  if (result.backup) console.log(`Прежняя версия: ${path.relative(process.cwd(), result.backup)}`);
  if (todo) console.log(`Условных цен: ${todo} (подробно: npm run check-catalog)`);
} else {
  console.error('Команды: export [файл.xlsx] | import <файл.xlsx>');
  process.exit(1);
}
