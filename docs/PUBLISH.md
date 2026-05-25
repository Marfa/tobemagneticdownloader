# Публикация на GitHub

Локально уже есть коммит `Initial release: To Be Magnetic Downloader v1.0.0`.

## Загрузить код

```powershell
cd C:\Users\HYPERPC\IdeaProjects\tobemagneticdownloader
git push -u origin main
git tag v1.0.0
git push origin v1.0.0
```

Если репозиторий на GitHub ещё пустой, создайте его без README (или выполните `git pull` с merge при необходимости).

## Релиз 1.0.0 с установщиками

После `npm run dist:win` файлы лежат в `release-build/`:

- `ToBeMagnetic-Downloader-Setup-1.0.0.exe` — установщик Windows
- `ToBeMagnetic-Downloader-1.0.0-win-x64-portable.exe` — portable Windows

Сборка macOS (DMG + ZIP) выполняется на Mac или в GitHub Actions при пуше тега `v*` (см. `.github/workflows/release.yml`).

На странице [Releases](https://github.com/Marfa/tobemagneticdownloader/releases) создайте **v1.0.0** и прикрепите эти файлы (и артефакты macOS после CI).
