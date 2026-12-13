# Алгоритм и процесс разработки CINDY / COACH V3

Этот документ описывает строгий инженерный цикл работы с проектом. Его задача — чтобы любой разработчик или нейросеть не сломали криптографическую целостность ядра коуча, оффлайн-кэш PWA и мобильную вёрстку.

---

## 1. Неприкосновенные инварианты

1. **Ноль внешних runtime-зависимостей и сборщиков:** приложение обязано открываться статически через `index.html` (GitHub Pages / локальный Python HTTP-сервер / Service Worker). Запрещено добавлять `node_modules` в рантайм, CDN-скрипты и сборщики (Vite/Webpack).
2. **Детерминированность и хеш-печать ядра (`coach_core_v3/coach_core_v3.js`):**
   - Внутри `coach_core_v3.js` зашиты нормативные константы `EXPECTED_SOURCE_HASH` и `EXPECTED_BUILD_HASH`.
   - Адаптер `coach_core_v3/coach_integration_v3.js` дублирует их в `V3_SOURCE_HASH` / `V3_BUILD_HASH` и дополнительно хранит проектные `V3_RELEASE_SOURCE_HASH` / `V3_RELEASE_BUILD_HASH`.
   - **Никогда** не меняйте `coach_core_v3.js` без осознанного пересмотра нормативной спецификации и обновления 102 приёмочных тестов (`tests/run_v3_acceptance_tests.cjs`).
3. **Иммутабельность контрактов:** состояние тренировки всегда проходит через `src/domain/workout/session_contract_v3.js`.
4. **Секреты вне Git:** `.env` (токены релей-бота поддержки) строго в `.gitignore`. Для примера существует `.env.example`. Папка `scratch/` также в `.gitignore` и не должна индексироваться.

---

## 2. Пошаговый алгоритм внесения изменений

### Шаг 1. Подготовка и анализ (До правки кода)
- Прочитайте [`README.md`](../README.md), [`AGENTS.md`](../AGENTS.md) и релевантный документ в `docs/`.
- Проверьте `git status` и базовый прогон тестов, чтобы зафиксировать точку отсчёта:
  ```powershell
  $env:CHROMIUM_BIN = "C:\Program Files\Google\Chrome\Application\chrome.exe"
  node tests\run_regression_tests.cjs
  ```
- Если меняете UI — соблюдайте правила [`AGENTS.md`](../AGENTS.md): никаких микро-шрифтов `<11px`, тач-таргеты `>=44×44px` (`48px` для главных кнопок), `:hover` строго внутри `@media (hover: hover) and (pointer: fine)`, табличные цифры (`tabular-nums`), проверка на ширинах `320×568` и `390×844` в Светлой и Тёмной темах.

### Шаг 2. Хирургическая реализация (по слоям)
- **Доменная логика / прогрессия:** `src/domain/` или `src/application/`.
- **Хранилище / Telegram / звук / вибро:** `src/infrastructure/` (`feedback_v3.js` с поддержкой `Telegram.WebApp.HapticFeedback`, 4 КБ чанкинг для `CloudStorage`).
- **Стили и 12 тем:** `styles/base.css` (каркас) и `styles/theme.css` (палитры и визуальная глубина). При добавлении новых CSS-переменных проверяйте совместимость со всеми 12 темами (`flux`, `cobalt`, `pulse`, `spidey`, `cyber`, `miami`, `aurora`, `blue`, `forest`, `plum`, `glass`, `lava`) и светлым/тёмным режимом.
- **Новые JS/CSS файлы в приложении:** если добавили новый подключаемый файл, проверьте:
  - подключён ли он в `index.html`,
  - попадает ли он автоматически в `RUNTIME_SOURCE_PATHS` или `SHELL_PATHS` внутри `scripts/update_release_manifests.py` и `tests/run_release_integrity_tests.cjs`,
  - копируется ли он в `dist/` скриптом `scripts/build_release_dist.py`.

### Шаг 3. Синхронизация манифестов и Service Worker (Обязательно!)
После изменения любого отслеживаемого runtime-файла (`index.html`, `styles/*`, `src/*`, `coach_core_v3/*`, `tests/*.cjs`) **обязательно** выполните:
```powershell
py scripts\update_release_manifests.py --regression-status PASS --zip-status PENDING
```
Что делает этот скрипт:
1. Пересчитывает `V3_RELEASE_SOURCE_HASH` и `V3_RELEASE_BUILD_HASH` в `coach_core_v3/coach_integration_v3.js`.
2. Обновляет `APP_SHELL` и хеш кэша `CACHE_NAME` в `service-worker.js` (без этого клиенты PWA и Telegram WebView застрянут на старой версии!).
3. Переписывает `release-manifest.json`, `decomposition-manifest.json` и `SHA256SUMS.txt`.

### Шаг 4. Сборка статического дистрибутива `dist/`
```powershell
py scripts\build_release_dist.py
```
Скрипт очищает и собирает в `dist/` только боевые файлы (`index.html`, `manifest.webmanifest`, `service-worker.js`, `styles/`, `src/`, `coach_core_v3/`, `icons/`) и проверяет, что каждый ассет из `APP_SHELL` физически существует в `dist/`.

### Шаг 5. Полная верификация (Closed-Loop Gate)
```powershell
$env:CHROMIUM_BIN = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node tests\run_regression_tests.cjs
```
- Все модульные, интеграционные, контрактные, integrity и браузерные сьюты должны быть в статусе **PASS**.
- При правках UI дополнительно проверяйте в headless Chrome/DevTools на `320×568` и `390×844`:
  - `document.documentElement.scrollWidth <= window.innerWidth` (нулевой горизонтальный скролл),
  - отсутствие наезда текста в шапке и зоне кокпита `#practiceCard`,
  - отсутствие ошибок в консоли браузера и нарушений CSP.

### Шаг 6. Чистый Git-коммит
Используйте Conventional Commits (`feat:`, `fix:`, `perf:`, `docs:`, `test:`, `chore:`):
1. `git status --short` — убедитесь, что в индекс не попали `.env`, `dist/`, `scratch/` или логи.
2. Точечный `git add` + осмысленный commit message.
3. Резервные точки фиксируйте тегами (`git tag v3.x-...`), не плодя брошенные ветки без причины.
4. `git push` выполняется только по явной команде владельца репозитория.

---

## 3. Устройство ключевых тестов (`tests/`)

| Группа тестов | Что проверяет |
|---|---|
| `run_v3_acceptance_tests.cjs` | 102 нормативных кейса математического ядра `coach_core_v3.js` |
| `run_release_integrity_tests.cjs` | 8 криптографических проверок совпадения хешей, манифестов, PWA-иконок и `service-worker.js` |
| `run_stage1..stage7_*_tests.cjs` | Границы слоёв Clean Architecture и отсутствие регрессий после декомпозиции |
| `run_coach_cold_start_tests.cjs`, `run_inprocess_e2e.cjs`, `run_real_post_test_browser_lifecycle.cjs` | Полный цикл от холодного старта и теста до адаптации и выключения/включения тренера |
| `run_confirmed_ux_dom_tests.cjs`, `run_time_baseline_ui_runtime_tests.cjs`, `run_pace_guidance_dom_runtime_tests.cjs` | Реальные проверки в headless Chromium (требуют `CHROMIUM_BIN`) |
