# CINDY COACH V3 — PROJECT MEMORY & SHARED CONTEXT

> **Назначение файла:** Единый источник правды (Single Source of Truth) для всех диалогов и агентов, работающих над проектом CINDY Coach V3. Перед началом работы в новой сессии любой агент должен опираться на этот контекст.

---

## 1. Базовый профиль проекта
- **Продукт:** CINDY Focus / CINDY Coach V3 — прогрессивное веб-приложение (PWA) для интервальных тренировок (Cindy benchmark: подтягивания, отжимания, приседания) с адаптивным программным коучем.
- **Технологический стек:** 
  - Чистый **Vanilla JavaScript (ES6+)** и семантический HTML5/CSS3.
  - **Полное отсутствие внешних сборщиков и пакетных менеджеров:** никаких `npm install`, Webpack, Vite, Babel. Код исполняется непосредственно браузером.
  - **Локальный запуск:** `START_CINDY_LITE.bat` или `py -m http.server 8080`.
- **Документация для быстрого старта и процесса:** [`README.md`](README.md) и [`docs/DEVELOPMENT_PROCESS.md`](docs/DEVELOPMENT_PROCESS.md).
- **Связанный специализированный навык:** `.agents/skills/cindy-coach/SKILL.md`.

---

## 2. Архитектура и структура файлов
Приложение декомпозировано на строгие независимые слои (чистая архитектура без циклических зависимостей):

```
README.md                               ← Главная точка входа в репозиторий (V3.4)
docs/DEVELOPMENT_PROCESS.md             ← Регламент разработки, SHA-256 манифестов и сборки dist/
index.html                              ← Корневая оболочка и рантайм UI (V3.4)
styles/
  base.css                              ← Каркас, сетка, safe-area и базовая типографика
  theme.css                             ← 12 цветовых тем (Light/Dark), 3D-комната и шар
coach_core_v3/
  coach_core_v3.js                      ← Чистое детерминированное ядро коуча (правила, адаптация, скоринг)
  coach_integration_v3.js               ← Мост между CoachCore и рантаймом браузера
  program_pack_v3.js                    ← Базовые пакеты тренировочных программ (4-дневная ротация)
src/
  domain/
    exercises/exercise_catalog_v3.js    ← Каталог упражнений и прогрессий
    workout/session_contract_v3.js      ← Неизменяемый контракт тренировочной сессии
    history/history_provenance_v3.js    ← Учет происхождения и достоверности истории
  application/
    coach/coach_application_service_v3.js
    program/program_service_v3.js
    variety/variety_rotation_engine.js  ← Модуль ротации хватов и углов (Argon Matrix)
    workout/workout_history_service_v3.js
  infrastructure/
    browser/feedback_v3.js              ← Звуковые сигналы и вибрация (в т.ч. Telegram HapticFeedback)
    storage/local_storage_v3.js         ← Обёртка над localStorage
    storage/coach_state_repository_v3.js
    storage/coach_state_migration_v3.js ← Безопасная миграция схем (V2.8 → V3)
    storage/program_meta_repository_v3.js
    storage/repositories_v3.js
  presentation/
    components/leaf_components_v3.js
    components/progress_visuals_v32.js  ← SVG-графики активности, сетка 28 дней и PNG-шаринг
    navigation/screen_presenter_v3.js
    navigation/screen_router_v3.js
    screens/screen_hosts_v3.js
  composition/
    bootstrap_v3.js                     ← Финальная сборка и связывание модулей
docs/archive/v30_history/               ← Архив исторических логов и отчётов V3.0 (Sep-Oct 2026)
```

---

## 3. Критические инварианты (Что категорически нельзя ломать)
1. **Иммутабельность контрактов:**
   - Состояние тренировки управляется строго через `session_contract_v3.js` (`freeze`, `sanitize`, `apply`). Прямая мутация полей объекта сессии запрещена.
2. **Детерминированность ядра (`coach_core_v3.js`):**
   - Никаких сетевых вызовов, `Math.random()` или сторонних асинхронных зависимостей. Все решения коуча математически воспроизводимы по истории и правилам.
3. **Хеш-целостность релиза:**
   - Проект валидируется через `run_release_integrity_tests.cjs` и контрольные суммы `SHA256SUMS.txt`. При изменении состава файлов манифесты обновляются через `scripts/update_release_manifests.py`.
4. **CSS-токены:**
   - Использовать строго существующие переменные темы (`var(--paper)`, `var(--panel)`, `var(--ink)`, `var(--blue)`). Не хардкодить HEX/RGB цвета в компонентах, чтобы не ломать темную тему (`body.dark`).

---

## 4. Состояние тестов и верификация (Baseline 2026-12-13)
- Запуск всех 26 сьютов с Chromium:
  ```powershell
  $env:CHROMIUM_BIN = "C:\Program Files\Google\Chrome\Application\chrome.exe"
  node tests/run_regression_tests.cjs
  ```
- **Текущий факт (проверено 2026-12-13):** **26 PASS / 0 FAIL** (все модульные, контрактные, интеграционные, 102 приёмочных теста ядра, `Release artifact integrity` и 4 браузерных CDP-теста проходят полностью).
- Если запускать без `CHROMIUM_BIN`, 3 браузерных CDP-сьюта не смогут найти браузер (`Confirmed UX browser interactions`, `P0 TIME baseline UI/runtime`, `Plan pace-guidance DOM/runtime`).

---

## 5. Журнал текущих договоренностей и изменений
- **2026-10-26 (Bilingual RU/EN, Hardened Google GIS Sync, Native Telegram Mini App Integration):**
  - **Bilingual Interface:** Добавлен переключатель RU / EN в Профиль -> Настройки -> Интерфейс. Полная двуязычная локализация таймера, навигации, каталога упражнений, карточек тренера, настроек и голосовых команд (круг/round, пауза/pause).
  - **Google GIS Cloud Sync:** Интеграция с Google Identity Services (GIS) Web SDK. Режим наименьших привилегий (drive.appdata), хранение токенов исключительно в памяти процесса (Pattern C, OWASP compliant), безопасный отзыв (revoke) при отключении, авто-синхронизация.
  - **Telegram Mini App (TMA):** Безопасный динамический лоадер telegram-web-app.js, tg.ready(), tg.expand(), двунаправленная синхронизация темы оформления и цвета заголовка/фона (setHeaderColor, setBackgroundColor), защита от случайного закрытия во время подхода (enableClosingConfirmation/disableClosingConfirmation), автоподхват имени и языка профиля, прозрачное резервное зеркалирование в tg.CloudStorage.
  - **Верификация:** 100% PASS всех проверок (release integrity 69/69, Stage 1 regression 7/7, Stage 5 presentation 19/19, final html runtime smoke).
- **2026-10-22:**
  - **Умная биомеханическая ротация упражнений (Argon Engine):** В ядро коуча `coach_core_v3.js` интегрирован модуль умного жонглирования/ротации упражнений между тренировками (`smartBiomechanicalRotationCandidate`) на основе доказанной матрицы Аргона (`docs/ARGON_EXERCISE_ROTATION_SPEC.md`).
  - **Устранение блокировки Manus/ChatGPT:** Устранен барьер, при котором алгоритм днями находился в `COLLECTING_EVIDENCE` без предложений в UI. Теперь тренер выдает первую персонализацию **сразу после завершения вводного теста**, а далее на каждой ежедневной тренировке умно жонглирует хватами и углами (пронация $\rightarrow$ супинация $\rightarrow$ нейтраль; классический жим $\rightarrow$ узкий $\rightarrow$ ноги на возвышении; классические приседания $\rightarrow$ выпады назад $\rightarrow$ приседания с паузой).
  - **Защита суставов и учет профиля:** Встроено масштабирование объема тяг по весу тела (при весе $>80$ кг повторения масштабируются вниз во избежание перегрузки сухожилий), возрастная защита (для атлетов $45+$ исключаются отжимания от скамьи), защита хвата (при прямом хвате в тягах пресс переводится в партер на коврик).
  - **Синхронизация с UI (`index.html`):** Снято блокирующее скрытие карточки тренера при `COLLECTING_EVIDENCE`, если есть готовая рекомендация ротации. Кнопки «ПРИМЕНИТЬ» и «ПРИНЯТЬ И НАЧАТЬ» полностью активны.
  - **Комплексная верификация:** Создан скрипт `test_smart_coach.js` (5 комплексных тестов — 100% PASS), подтверждена полная совместимость с жизненным циклом и регрессионными тестами.
- **2026-10-13:**
  - Создан специализированный навык разработки `cindy-coach`.
  - Утвержден регламент: отказ от внешних тяжелых LLM внутри самого трекера в пользу сохранения ультралегкого оффлайн-PWA.
  - Зафиксирован файл общей памяти `PROJECT_MEMORY.md`.
- **2026-10-31 (Mobile Pro UX/UI Standards Integration & Zero Micro-Text Policy):**
  - **Интеграция глобальных дизайн-скиллов:** В проект интегрированы и зафиксированы скиллы `mobile-ui-ux-pro-max`, `ui-ux-design-system-2026` и обновлен `cindy-coach`.
  - **Запрет микро-шрифтов:** Запрещены размеры шрифтов 8px, 9px, 10px. Вся типографика переводится на стандарт Apple HIG: базовый текст 15–16px, интерактивные кнопки 14–16px, навигация 12–13px, бейджи >= 11px. Устраняется эффект «сжатой веб-страницы».
  - **Очистка вкладки «Прогресс» от инфомусора:** Исключены абстрактные метрики («Сила 1440 ед.», «Скорость круга», «Нагрузка/мин», «Ритм пауз», «Регулярность», «Личные рекорды», «Цель 20 кругов», «Динамика»). Во вкладке «Прогресс» остаются только два понятных блока: 1) Честный **Журнал тренировок**, 2) **Достижения** на плотном белом фоне (`var(--panel)`) в виде карточек с прогресс-барами.
  - **Нативные мобильные анимации (120 FPS):** Выезд настроек, профиля и модалок снизу вверх (Apple Bottom Sheet: `translateY(100%) -> translateY(0)` с пружиной `cubic-bezier(0.16, 1, 0.3, 1)`). Плавный анимированный переключатель минут (10/20/30 мин), упругое тактильное вдавливание `:active { transform: scale(0.96); }`.
- **2026-11-01 (Universal AGENTS.md Standard, Anti-AI Slop Design System & Superpowers Swarm Integration):**
  - **Universal AGENTS.md Established:** В корне проекта развернут межплатформенный стандарт `AGENTS.md` (совместим с Claude Code, Cursor, Antigravity, Codex).
  - **Манифест Anti-AI Slop:** Зафиксирован строгий запрет на синтетический "AI-дизайн" (фиолетовые светящиеся блобы, плоские безжизненные карточки, стерильный Inter-only текст, микротекст 8–10px, одинаковые карточки без глубины).
  - **Тактическая спортивная эргономика:** Зона большого пальца (Thumb-Zone) для всех ключевых кнопок (Add Round, Pause, Stop), зоны клика $\ge 48\times 48$px, оптическая концентричность скруглений $R_{inner} = \max(4px, R_{outer} - P)$, Zero Layout Shift (CLS = 0) с `tabular-nums` на всех секундомерах и счетчиках, многослойные диффузные тени с физическим откликом `:active { transform: translateY(3px) scale(0.97); }`.
  - **Superpowers 7-Step Discipline & Ruflo Swarm:** Внедрен строгий инженерный пайплайн (Brief -> Architecture -> TDD First -> Surgical Edit -> Closed-Loop Verification -> Manifest Sync -> Human Summary) и роевая команда из 4 ролей (Product Designer, Senior Frontend, SecOps, QA).
- **2026-12-12 — 2026-12-13 (Публичный релиз V3.2 → V3.4, TMA Hardening, 3D-сцена и порядок в репозитории):**
  - **Вынос CSS и сборка `dist/`:** `styles/base.css` и `styles/theme.css` вынесены из `index.html`, убраны внешние шрифтовые CDN, добавлен `scripts/build_release_dist.py` для чистой статической сборки без тестов и черновиков.
  - **Подготовка к Reels и Telegram Mini App:** добавлены `safeAreaInset` / `contentSafeAreaInset` (верхний клиренс под нативные кнопки Telegram), 4 КБ чанкинг для `Telegram.WebApp.CloudStorage`, диплинки `?startapp=novice|test10|classic`, оффлайн WebAudio clap/peak триггер, анонимная аналитика без cookies (`CINDYAnalyticsV3` / GoatCounter-ready), канал поддержки `@cindy_support_v3` и релей `scripts/cindy_support_bot_relay.py`.
  - **V3.2 → V3.4 UI/UX и Pro-режим:** переработан 3-шаговый онбординг (RU/EN) и итоги RPE, добавлены SVG-графики активности 28 дней и PNG-карточки результата (`progress_visuals_v32.js`), 12-темная горизонтальная лента, унифицирован единый Pro-режим, улучшен эффект матового стекла (включая нижнюю панель), зафиксирован верхний топбар и кокпит тренировки со скруглённым диссолвом скролла.
  - **3D-сфера `#cindyOrb`:** восстановлена интерактивная сфера и спроектирована следующая итерация студийного WebGL1/WAAPI рендера (`docs/CINDY_ORB_3D_MOTION_SPEC.md`).
  - **Гигиена GitHub-репозитория:** создан корневой `README.md`, вынесен регламент `docs/DEVELOPMENT_PROCESS.md`, 18 устаревших логов V3.0 перемещены в `docs/archive/v30_history/`, а папка `scratch/` выведена из Git-индекса.
