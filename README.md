# DRPP — Discord Presence Pro

Минималистичный редактор Discord Rich Presence для Windows: свой текст, тип активности,
картинки, кнопки, таймер и «наиграно часов» — с живым превью, которое показывает ровно то,
что увидят друзья.

<p align="center">
  <img src="build/logo-1024.png" width="140" alt="DRPP">
</p>

## Как выглядит

<p align="center">
  <img src="docs/screenshot-dark.png" width="860" alt="DRPP — Dark Obsidian">
</p>

<p align="center">
  <img src="docs/screenshot-light.png" width="420" alt="DRPP — Soft Pink-White">
  <img src="docs/screenshot-glass.png" width="420" alt="DRPP — Glass">
</p>

<p align="center">
  <img src="docs/screenshot-settings.png" width="860" alt="DRPP — настройки">
</p>

## Что умеет

- **Rich Presence без ботов** — приложение общается с локальным Discord по IPC-пайпу
  (`\\.\pipe\discord-ipc-*`), никаких токенов и сторонних серверов.
- **Профили-пресеты** — сохранение, переименование, дублирование, импорт/экспорт JSON,
  переключение статуса в один клик.
- **Текст** — Activity Name, Details и State (до 128 символов), тип активности:
  играет / слушает / смотрит / соревнуется.
- **Переменные** — `{time}`, `{cpu}`, `{ram}`, `{active_window}` подставляются на лету.
- **Время** — счётчик с запуска, «наиграно 148 ч 35 мин» (таймер продолжает тикать),
  обратный отсчёт и режим без таймера.
- **Картинки** — asset key из Developer Portal (список подгружается по Bot Token) или
  прямая ссылка `https://…`; отдельные подписи для большого и маленького изображения.
- **Кнопки** — до двух ссылок с валидацией.
- **Компания** — Party Size вида «1 из 5».
- **Настройки 1.1** — отдельный экран: тема, стиль интерфейса, акцент, плотность, анимации,
  поведение в трее, автозапуск, always-on-top, интервал обновления и переподключение.
- **Три стиля интерфейса** — Liquid Glass (мягкое стекло и пружины), Fluent (Windows 11,
  акрил и подчёркнутые поля) и Material 3 с настоящим морфингом форм при нажатии.
- **12 акцентных цветов** — от нежно-розового до графита; весь интерфейс перекрашивается.
- **Три темы** — Dark Obsidian, Soft Pink-White и Glass; frameless-окно, стеклянные карточки,
  spring-анимации и тосты вместо системных диалогов.
- **Трей и автозапуск** — сворачивается в трей с меню «Показать / RPC / Выход»,
  умеет стартовать вместе с Windows.

## Установка

1. Скачай **DRPP-Setup.exe** из [Releases](https://github.com/cleveroze/DRPP/releases).
2. Запусти — установщик в том же стиле: выбор папки, ярлыки, автозапуск, живой лог.
3. Открой [Developer Portal](https://discord.com/developers/applications), создай приложение,
   скопируй **Application ID** и вставь в DRPP. Готово.

Установка идёт в `%LocalAppData%\Programs\DRPP` и не требует прав администратора.
Удаление — через «Приложения и возможности» или «Удалить DRPP» в меню Пуск.

## Сборка

Нужны Node.js 20+ и Windows (для иконок и установщика).

```bash
npm install
npm run build          # рендерер в dist/
npm start              # запуск в dev-режиме
node scripts/build-installer.mjs   # → installer/release/DRPP-Setup.exe
```

`scripts/build-installer.mjs` делает всё сразу: собирает рендерер, пакует приложение
(`release/win-unpacked`), складывает его в `installer/build/app.zip` и собирает
portable-установщик `DRPP-Setup.exe` (Electron + NSIS-обёртка).

Иконки пересобираются из исходного маскота:

```bash
python scripts/gen_icons.py
```

## Структура

```
electron/           главный процесс: окно, трей, IPC, Discord RPC, переменные
  main.cjs          жизненный цикл, трей, настройки, обработчики IPC
  rpc.cjs           прямой клиент Discord IPC (handshake, SET_ACTIVITY, реконнект)
  activity.cjs      сборка payload активности (типы, таймстампы, ассеты, кнопки)
  store.cjs         хранение пресетов в %APPDATA%\DRPP\drpp.json
  vars.cjs          {cpu}, {ram}, {time}, {active_window}
  preload.cjs       contextBridge-API для рендерера
src/                React + TypeScript рендерер (Vite)
  components/       тайтлбар, сайдбар, форма, превью, модалки, тосты
installer/          кастомный установщик (Electron, отдельный UI)
  electron/install.cjs  распаковка, ярлыки, реестр, автозапуск
  ui/                стеклянный интерфейс установщика (RU/EN)
  build/uninstall.ps1    деинсталлятор с диалогом
scripts/            иконки и сборка
```

## Как это работает

Discord принимает активность только от приложения с известным `client_id`, поэтому DRPP
отправляет `SET_ACTIVITY` в запущенный Discord по локальному пайпу. Имя приложения в статусе
берётся из Developer Portal, а Details/State/Assets/Buttons задаются здесь.

Если Discord перезапустился, клиент сам переподключается к пайпу и повторяет активность.
Обновления ограничены 5 запросами в 20 секунд — DRPP шлёт статус только при изменениях.

## Лицензия

MIT
