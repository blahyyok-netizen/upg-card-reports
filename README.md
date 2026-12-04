# UPG Admin — звіти паливних карток

Адмінка для звітності UPG Card (Next.js 14.2.35, TypeScript, standalone). Показує 5 звітів із експортом CSV / XLSX / JSON і друкованою версією «Обіг по обслуговуванню».

> **Увага:** авторизація навмисно вимкнена за запитом користувача. Доступ до застосунку та даних має будь-хто в локальній мережі. Не публікуйте сервіс в інтернет без додаткового захисту (reverse proxy, firewall).

## Що вміє

- 5 звітів: залишки, картки, історія карток, купони, історія купонів.
- Період за заправками **за замовчуванням = поточний місяць сервера** (Europe/Kyiv): у листопаді — `2026-11-01 … 2026-11-30`, а не жовтень.
- Український календар із можливістю вибору дати з клавіатури.
- Пошук із урахуванням вкладених значень, пагінація з переходом на будь-яку сторінку.
- Експорт: CSV (UTF-8 BOM, захист від formula injection), XLSX (числові колонки), JSON, PDF-сторінка для друку.
- Демо-режим: якщо `UPG_LOGIN`/`UPG_PASSWORD` не задані, використовуються фейкові дані поточного місяця.

## Запуск

```bash
cp .env.example .env
# заповніть UPG_LOGIN/UPG_PASSWORD для реальних даних
npm ci
npm run dev
```

Сторінка `/login` тепер просто перенаправляє на `/reports`.

## Перевірки

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm start
```

`npm start` запускає `.next/standalone/server.js`. Застосунок слухає `HOSTNAME` із `.env`/systemd (`0.0.0.0` за замовчуванням).

## API UPG

Офіційний документ: `ClientReportAPI_Description2026.pdf` від 2026-09-15. Новішого документа на сайті не знайдено.

- Base URL: `https://paycontainer.upg.ua/api` (інші значення заборонені).
- `POST /login` (form-urlencoded) → `{"token","token_type":"bearer"}`, token кешується 24 год.
- Усі інші запити: `Authorization: Bearer <token>`, `Accept: application/json`.
- Методи: `GET /fuel-card-balance`, `GET /fuel-cards`, `POST /fuel-card-history`, `GET /coupons-info`, `POST /coupons-history`.
- History: Laravel pagination, 50 рядків на сторінку; збираються всі сторінки. Понад 100 сторінок — явна помилка, а не неповний звіт.
- Підтримка UPG: `upgcard_api@upg.ua`.

## PDF

API віддає JSON, тому PDF-сторінка генерується локально з `fuel-card-history` за обраний період. Кнопка відкриває друковану сторінку; збереження у PDF — через Ctrl+P.

## Деплой на Linux-сервер

### Варіант A — all-in-one (рекомендовано)

Одна команда на сервері (Debian/Ubuntu/Raspberry Pi OS) — поставить Node.js 20 LTS,
склонує репо, збере білд, встановить systemd-юніт і запустить сервіс:

```bash
curl -fsSL https://raw.githubusercontent.com/blahyyok-netizen/upg-card-reports/main/install.sh | sudo bash
```

Змінні (необовʼязково): `INSTALL_DIR`, `SERVICE_USER`, `PORT`, `REPO_URL`, напр.
`INSTALL_DIR=/srv/upg sudo -E bash install.sh`.

### Варіант B — інкрементальне оновлення з Windows-машини

```powershell
npm ci
npm run build
$env:DEPLOY_HOST='server.local'; $env:DEPLOY_USER='upgadminka'; $env:DEPLOY_DIR='/opt/upgadminka'
./deploy.ps1
```

Скрипт використовує `rsync`, не перезаписує `.env` на сервері і перевіряє
`GET /api/health` через `curl --fail`.

### Первинне налаштування через сайт

`.env` створювати вручну не треба: відкрийте `http://<server-host>:3000/settings`,
введіть `UPG_LOGIN`/`UPG_PASSWORD` (і за потреби Base URL) і натисніть «Зберегти в .env».
Файл створиться на сервері автоматично, токен UPG оновиться без перезапуску.
Доки логін не введено, сайт працює на вигаданих демо-даних.

Доступ у локальній мережі: `http://<server-host>:3000`.

Health-відповідь: `{"ok":true,"upgConfigured":true|false,"mode":"live|demo","auth":"disabled"}` з `Cache-Control: no-store`.
