# LENS&STYLE — простой Full-stack

Стек:
- Frontend: React + Tailwind
- Backend: Node.js + Express
- База: Firebase Firestore

## 1. Backend

```bash
cd backend
npm install
```

Создай файл `.env` по примеру `.env.example`.

В Firebase Console создай Firestore и Service Account.
Скопируй данные Service Account в `.env`.

Запуск:
```bash
npm run dev
```

Backend: http://localhost:4000

## 2. Frontend

В другом терминале:

```bash
cd frontend
npm install
```

Создай `.env` по примеру `.env.example` и вставь настройки Firebase Web App.

Запуск:
```bash
npm run dev
```

## Что работает

Клиент:
Главная → услуги → квиз → дата → время → контакты → подтверждение → бронирование.

Фотограф:
вход → кабинет → список заказов → изменение статуса.

## Важно

Firebase-конфигурация не включена в архив. Это специально: ключи и секреты проекта не стоит публиковать в ZIP.

## Структура frontend

Теперь `main.jsx` только запускает React. Основной App и страницы разделены:

- `src/App.jsx` — состояние и переходы
- `src/components/Header.jsx` — шапка
- `src/components/UI.jsx` — кнопки, поля и варианты
- `src/pages/Home.jsx` — главная
- `src/pages/Services.jsx` — услуги
- `src/pages/Quiz.jsx` — квиз
- `src/pages/Date.jsx` — дата и время
- `src/pages/Contacts.jsx` — контакты
- `src/pages/Confirm.jsx` — подтверждение
- `src/pages/Success.jsx` — успех
- `src/pages/Photographer.jsx` — кабинет фотографа

## Запуск через Docker

1. Установи Docker Desktop и запусти его.
2. Если есть папка `backend`, создай `backend/.env` на основе `.env.example` и внеси данные Firebase.
3. В терминале из корневой папки проекта выполни:

```bash
docker compose up --build
```

4. Открой http://localhost:5173. Backend, если есть, будет на http://localhost:4000.

Остановить:

```bash
docker compose down
```

Docker не создаёт Firebase-проект автоматически. Для Firestore по-прежнему нужны корректные credentials.


## SEO (практическая работа 70–71)

- Базовые метатеги находятся в `frontend/index.html`.
- `frontend/public/robots.txt` и `frontend/public/sitemap.xml` публикуются Vite из корня сайта.
- API отдаёт `X-Robots-Tag: noindex, nofollow`; backend также отдаёт собственный `robots.txt` с запретом сканирования API-origin.
- Заголовки основных экранов приведены к одному H1 на отображаемый экран.
- `docs/seo/README.md` содержит инструкции для замеров до/после и известные ограничения. Скриншоты Lighthouse нужно добавить самостоятельно.

Для замера production-сборки: `cd frontend`, `npm run build`, затем `npm run preview`; открыть `http://localhost:4173`.
