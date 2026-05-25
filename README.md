# To Be Magnetic Downloader

Десктопное приложение для **Windows** и **macOS (Apple Silicon)**: вход в аккаунт [To Be Magnetic](https://login.tobemagnetic.com/login), ссылка на урок и скачивание аудио в MP3. Опциональный SOCKS5. Интерфейс **RU / EN**.

**Скачать готовые сборки:** [GitHub Releases](https://github.com/Marfa/tobemagneticdownloader/releases/latest)

## Сборки для пользователей

| Платформа | Файл | Описание |
|-----------|------|----------|
| Windows | `ToBeMagnetic-Downloader-Setup-1.0.0.exe` | Установщик (NSIS) |
| Windows | `ToBeMagnetic-Downloader-1.0.0-win-x64-portable.exe` | Portable — без установки |
| macOS (Apple Silicon) | `ToBeMagnetic-Downloader-1.0.0-mac-arm64.dmg` | Образ для установки |
| macOS (Apple Silicon) | `ToBeMagnetic-Downloader-1.0.0-mac-arm64.zip` | Архив с `.app` |

На macOS при первом запуске может понадобиться: **Системные настройки → Конфиденциальность → «Всё равно открыть»** для приложения от неподписанного разработчика.

## Возможности

1. **Вход** — email и пароль, опционально «Запомнить».
2. **Прокси** — SOCKS5 (по умолчанию выключен).
3. **Урок** — полная ссылка `login.tobemagnetic.com/products/…/posts/…`.
4. **Аудио** — поиск на странице урока и «Сохранить как».

## Разработка

```bash
npm install
npm run sync:locale
npm start
```

Отладка входа (видимое окно браузера):

```powershell
$env:TBM_AUTH_VISIBLE="1"
npm start
```

Проверка (учётные данные только в переменных окружения):

```powershell
$env:TBM_EMAIL="your@email"
$env:TBM_PASSWORD="your-password"
$env:TBM_COURSE_URL="https://login.tobemagnetic.com/products/…/posts/…"
npm run test:auth
```

## Сборка из исходников

```bash
npm install
npm run dist:win    # Windows x64: установщик + portable → папка release-build/
npm run dist:mac    # macOS arm64: DMG + ZIP (только на Mac)
npm run dist:all    # обе платформы (macOS-сборка — на Mac)
```

Перед сборкой автоматически генерируются иконки (`npm run icons`) и синхронизуются переводы.

Проверка паритета RU/EN: `npm run check:i18n`

## Структура

| Путь | Назначение |
|------|------------|
| `src/auth.js` | Вход Kajabi, сессия Electron |
| `src/audio.js` | Поиск и скачивание аудио |
| `src/main.js` | Electron, IPC |
| `src/renderer/` | Интерфейс |

## Лицензия

[CC BY-NC-SA 4.0](LICENSE)
