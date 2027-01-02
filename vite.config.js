import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { createApp } from './server/app.js';
import { createLeadStore } from './server/leadStore.js';
import { createTelegramNotifier } from './server/telegram.js';
import { createBitrixNotifier } from './server/bitrix24.js';
import { createCatalogStore } from './server/configurator/catalog.js';
import { createSalesBot } from './server/salesBot.js';
import { buildSpecPdf } from './server/specPdf.js';
import { site } from './src/config.js';

// В режиме разработки API заявок работает внутри dev-сервера Vite:
// одна команда `npm run serve` — и сайт, и приём заявок (в data/leads.jsonl).
function leadsApi() {
  return {
    name: 'landing-leads-api',
    configureServer(server) {
      const envFile = path.resolve('.env');
      if (existsSync(envFile)) process.loadEnvFile(envFile);
      const env = process.env;
      const log = (msg) => server.config.logger.info(`[landing] ${msg}`);
      const store = createLeadStore(path.resolve(env.LANDING_DATA_DIR || 'data'));
      const makePdf = (lead, currency) => buildSpecPdf(lead, { site, currency });
      // В разработке бот по умолчанию НЕ опрашивает Telegram (иначе конфликт с рабочим сервером
      // на том же токене) — только строит ссылки. Включить опрос: LANDING_TG_POLLING=true.
      const salesBot = env.LANDING_TG_TOKEN
        ? createSalesBot({ token: env.LANDING_TG_TOKEN, managerChatId: env.LANDING_TG_CHAT_ID, store, buildPdf: makePdf, site, log })
        : null;
      salesBot?.start({ polling: env.LANDING_TG_POLLING === 'true' });
      server.httpServer?.once('close', () => salesBot?.stop());
      const app = createApp({
        store,
        salesBot,
        buildSpecPdf: makePdf,
        catalogStore: createCatalogStore(path.resolve(env.LANDING_CATALOG || 'data/configurator.json'), log),
        distDir: null,
        adminToken: env.LANDING_ADMIN_TOKEN || 'dev',
        notify: createTelegramNotifier({ token: env.LANDING_TG_TOKEN, chatId: env.LANDING_TG_CHAT_ID }),
        // В разработке тестовые заявки в CRM не уходят, пока не задано LANDING_B24_DEV=true.
        crm: env.LANDING_B24_DEV === 'true'
          ? createBitrixNotifier({ webhook: env.LANDING_B24_WEBHOOK, assignedById: env.LANDING_B24_ASSIGNED_ID, log })
          : null,
        log,
      });
      server.middlewares.use((req, res, next) => {
        if (req.url.startsWith('/api/')) return app(req, res);
        const section = req.url.match(/^\/(configurator|home|prom)(\?.*)?$/);
        if (section) {
          res.writeHead(301, { Location: `/${section[1]}/${section[2] || ''}` });
          return res.end();
        }
        return next();
      });
    },
  };
}

export default defineConfig({
  plugins: [vue(), leadsApi()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve('index.html'),
        home: path.resolve('home/index.html'),
        prom: path.resolve('prom/index.html'),
        configurator: path.resolve('configurator/index.html'),
      },
    },
  },
});
