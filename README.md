# CINDY / COACH V3.4

> **Offline-first PWA & Telegram Mini App для силовых тренировок со своим весом и детерминированным биомеханическим тренером.**
> Живая витрина / деплой: [GitHub Pages](https://laptev106-code.github.io/cindy-coach-v3/) · Бот: `@cindy_coach_v3_bot` · Поддержка: `@cindy_support_v3_bot` / `@cindy_support_v3`

Если вы ИИ-инженер (Claude, GPT / Astra, Gemini, Codex, Antigravity) или разработчик, открывший этот репозиторий впервые, начните отсюда. Этот документ даёт полную карту продукта, архитектуры, истории доработок, актуального статуса, открытых задач и правил работы без поломок.

---

## 1. Концепция и продуктовая философия

**CINDY / COACH** — это не приложение «для похудения» и не обычный секундомер, а **точный силовой инструмент калистеники и воркаута** без регистрации, подписок и зависимости от интернета.

За основу взят легендарный протокол **Cindy** (круговая работа на максимум раундов: **подтягивания / отжимания / воздушные приседания**, стандарт `5 / 10 / 15`), доведённый до адаптивной системы:
1. **Свобода или Умный тренер:** пользователь может собирать собственные тренировки и 4-дневные ротации, либо довериться встроенному **детерминированному биомеханическому тренеру (Argon / Coach Core V3)** — без облачных LLM и галлюцинаций.
2. **Учёт физиологии и инвентаря:** тренер анализирует фактические круги, индекс затухания темпа ($FI$), скачки усталости ($SI$), субъективную тяжесть (**RPE**), массу тела и возраст атлета, доступность турника/опоры и исключённые упражнения, подбирая вариации (хваты, углы, рычаги) из каталога.
3. **Эргономика реальной тренировки:** 100% оффлайн (`service-worker.js`), защита от сна таймера при блокировке экрана (`Date.now()` diffing), крупные зоны нажатия в зоне большого пальца, голосовой/хлопковый триггер круга (`WebAudio` + `SpeechRecognition`), мгновенный шаринг результата в PNG.

---

## 2. Текущее состояние проекта (Срез на `V3.4`)

### Что уже реализовано и работает
- **Декомпозированная архитектура Clean Architecture:** `src/domain/`, `src/application/`, `src/infrastructure/`, `src/presentation/`, `src/composition/`, `coach_core_v3/`.
- **Стек без сборщиков:** чистый Vanilla JS (ES6+) + HTML5 + вынесенные таблицы стилей (`styles/base.css`, `styles/theme.css`). Никаких `npm install`, Webpack или Vite.
- **Умный тренер и программа:** математика прогрессии (`coach_core_v3.js`), 4-дневная программа (`program_pack_v3.js`), биомеханическая ротация (`variety_rotation_engine.js`), детекция перегрузки, адаптация под инвентарь (`pullupBar`, `stableSupport`), RPE check-in в модалке результата.
- **Telegram Mini App Hardening:** `safeAreaInset` / `contentSafeAreaInset` (верхний клиренс под кнопки Telegram), `BackButton`, `HapticFeedback`, 4 КБ чанкинг для `Telegram.WebApp.CloudStorage`, двунаправленная тема, воронка из Reels (`?startapp=novice|test10|classic`).
- **Визуал и 12 тем (Светлая + Тёмная):** `flux`, `cobalt`, `pulse`, `spidey`, `cyber`, `miami`, `aurora`, `blue`, `forest`, `plum`, `glass`, `lava`, горизонтальная лента тем, фиксированный кокпит экрана тренировки, эффект матового стекла, 3-слойная «комната» таймера с интерактивным 3D-шаром (`#cindyOrb`), масштаб шрифта (`standard` / `large` / `huge`).
- **RU / EN локализация, прогресс и экспорт:** 28-дневная визуализация активности, PNG-карточки результата (`progress_visuals_v32.js`), анонимная телеметрия без cookies (`CINDYAnalyticsV3` / GoatCounter-ready), экспорт/импорт JSON, чистая сборка `dist/` (`scripts/build_release_dist.py`).
- **Регрессионные автотесты (проверено 2026-12-13):** при запуске с `CHROMIUM_BIN` все **26/26** тест-сьютов (включая 102 приёмочных теста ядра, браузерные CDP-проверки и `Release artifact integrity`) проходят **PASS (`0` падений)**.

### Что в работе / запланировано далее
1. **3D-сфера и физика движения (`docs/CINDY_ORB_3D_MOTION_SPEC.md`):** готовая к реализации спецификация (Tier 1 WebGL1 с кольцевым буфером волн `uWaves[4]`, `safeTextMask` под цифрами, пружинами 2-го порядка и 10 сценариями + Tier 2 CSS/WAAPI fallback).
2. **Оставшиеся продуктовые срезы (`docs/IMPROVEMENT_ROADMAP_NEXT.md`):**
   - Дозакрытие оставшихся EN-строк в динамических рендер-функциях `index.html`.
   - Защита несохранённых модалок редактирования и подсказка активного инвентаря.
   - Поэтапный вынос оставшихся inline CSS/JS блоков из `index.html` (~447 КБ) в внешние модули для отказа от `'unsafe-inline'` в CSP.

---

## 3. Структура репозитория

```text
├── README.md                        <- Точка входа в проект (вы здесь)
├── AGENTS.md                        <- Контракт и правила для всех ИИ-агентов
├── PRODUCT.md                       <- Продуктовое видение, Red-Team защита и дизайн-токены
├── PROJECT_MEMORY.md                <- Общая память, инварианты и хронология ключевых вех
├── CHANGELOG_WORK_HISTORY.md        <- Детальный журнал инженерных изменений (V3)
│
├── index.html                       <- Корневая оболочка и рантайм UI (V3.4)
├── styles/
│   ├── base.css                     <- Базовая типографика, сетка, safe-area и компоненты
│   └── theme.css                    <- 12 цветовых тем, светлый/тёмный режим, 3D-комната и шар
├── manifest.webmanifest             <- Манифест PWA
├── service-worker.js                <- Оффлайн-кэш APP_SHELL (генерируется скриптом манифестов)
├── icons/                           <- Иконки PWA
│
├── coach_core_v3/                   <- Неизменяемое детерминированное ядро коуча и адаптер
│   ├── coach_core_v3.js             <- Чистая математика без DOM и сети (SHA-256 закреплён)
│   ├── coach_integration_v3.js      <- Адаптер-мост с привязкой к V3_SOURCE_HASH / RELEASE
│   └── program_pack_v3.js           <- Программы и 4-дневная ротация
│
├── src/                             <- Модули приложения (Clean Architecture)
│   ├── domain/                      <- Каталог упражнений, контракт сессии, провенанс истории
│   ├── application/                 <- Сервисы тренера, программ, истории и Argon-ротации
│   ├── infrastructure/              <- Хранилище (localStorage + миграции) и звук/вибро
│   ├── presentation/                <- Навигация, роутер, PNG-постеры и графики прогресса
│   └── composition/                 <- Bootstrap и связывание слоёв
│
├── docs/                            <- Актуальные спецификации и карты доработок
│   ├── DEVELOPMENT_PROCESS.md       <- Как вести разработку, тестировать и собирать релиз
│   ├── ARGON_COACH_MATH_SPEC.md     <- Математическая модель прогрессии и закисления
│   ├── ARGON_EXERCISE_ROTATION_SPEC.md <- Биомеханическая матрица ротации упражнений
│   ├── CINDY_ORB_3D_MOTION_SPEC.md  <- Спецификация 3D-сферы (WebGL1 + WAAPI)
│   ├── PUBLIC_RELEASE_ROADMAP.md    <- План подготовки к публичному Reels-запуску (V3.1)
│   ├── PRODUCTION_LAUNCH_ROADMAP.md <- Воронка Reels, аудио-триггер и аналитика (V3.2)
│   ├── IMPROVEMENT_ROADMAP_V32.md   <- Реализованная карта полировки V3.2
│   ├── IMPROVEMENT_ROADMAP_NEXT.md  <- Карта дальнейших улучшений поверх V3.2/V3.4
│   ├── UI_AND_RELEASE_POLISH_ROADMAP.md
│   ├── REELS_AND_BOTFATHER_PACK.md  <- Конфиг Telegram-бота и канала поддержки
│   └── archive/v30_history/         <- Исторические логи и отчёты этапов V3.0 (Sep-Oct 2026)
│
├── scripts/                         <- Автоматизация целостности, сборки dist/ и бота поддержки
├── tests/                           <- 26 регрессионных наборов + 102 приёмочных теста ядра
├── .agents/                         <- Проектные правила и скиллы для AI IDE (Antigravity)
└── dist/                            <- (в .gitignore) Чистая статическая сборка для деплоя
```

---

## 4. Быстрый старт и проверка

```powershell
# 1. Запустить локальный сервер (порт 8080)
.\START_CINDY_LITE.bat
# либо: py -m http.server 8080

# 2. Запустить все 26 регрессионных тестов (указать путь к Chrome/Chromium для 4 браузерных сьютов)
$env:CHROMIUM_BIN = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node tests\run_regression_tests.cjs

# 3. После правки JS/CSS/HTML обновить SHA-256 манифесты и Service Worker cache key:
py scripts\update_release_manifests.py --regression-status PASS --zip-status PENDING

# 4. Собрать чистый статический дистрибутив в dist/:
py scripts\build_release_dist.py
```

---

## 5. Карта документации (Что и зачем читать)

| Документ | Когда читать |
|---|---|
| [`docs/DEVELOPMENT_PROCESS.md`](docs/DEVELOPMENT_PROCESS.md) | Перед любым изменением кода: пайплайн, криптографическая связка хешей, порядок сборки и тестов |
| [`AGENTS.md`](AGENTS.md) | Правила для ИИ-агентов, запреты, UI/UX стандарты и инварианты архитектуры |
| [`PRODUCT.md`](PRODUCT.md) | Продуктовая концепция, Red-Team матрица рисков и дизайн-конституция |
| [`PROJECT_MEMORY.md`](PROJECT_MEMORY.md) | Живой контекст проекта и журнал главных инженерных решений |
| [`docs/ARGON_COACH_MATH_SPEC.md`](docs/ARGON_COACH_MATH_SPEC.md) | Точные формулы расчёта нагрузки, закисления ($FI/SI$) и биометрии |
| [`docs/ARGON_EXERCISE_ROTATION_SPEC.md`](docs/ARGON_EXERCISE_ROTATION_SPEC.md) | Логика ротации хватов, углов и защиты суставов |
| [`docs/CINDY_ORB_3D_MOTION_SPEC.md`](docs/CINDY_ORB_3D_MOTION_SPEC.md) | Следующий крупный шаг: WebGL1 3D-шар, физика пружин и 10 сценариев |
| [`docs/IMPROVEMENT_ROADMAP_NEXT.md`](docs/IMPROVEMENT_ROADMAP_NEXT.md) | Бэклог открытых UX/архитектурных улучшений |
| [`CINDY_Adaptive_Coach_V3.0.0_NORMATIVE_SPECIFICATION.md`](CINDY_Adaptive_Coach_V3.0.0_NORMATIVE_SPECIFICATION.md) | Нормативная математическая спецификация ядра V3.0.0 |
| [`docs/archive/v30_history/`](docs/archive/v30_history/) | Архив ранних этапов декомпозиции и отладки V3.0 (для восстановления истории) |

> **Примечание по совместимости тестов:** несколько исторических файлов (`CINDY_V3_DECOMPOSITION_STAGE2.md`, `RELEASE_*.md`, `SHA256SUMS.txt`, `CINDY_Adaptive_Coach_V3.0.0_NORMATIVE_SPECIFICATION.md`, `CINDY_LITE_V1_RELEASE_NOTES.md`, `CINDY_V30_*_20261004.md`) намеренно оставлены в корне, так как их наличие и SHA-256 проверяются автотестами `tests/run_release_integrity_tests.cjs` и `tests/run_decomposition_stage2_tests.cjs`.
