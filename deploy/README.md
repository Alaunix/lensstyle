# LENS&STYLE — Веб-приложение для записи на фотосессии

Контейнеризованное веб-приложение с обратным прокси-сервером Nginx, поддержкой локального HTTPS (SSL/TLS) и облачной базой данных Firebase Firestore.

---

## 1. Архитектура проекта

```text
+------------------+          HTTPS (8443)          +-----------------------+

|                  | -----------------------------> |                       |
|     Браузер      |                                |         Nginx         |
|  (Клиент / UI)   | <----------------------------- |   (Reverse Proxy &    |
|                  |     HTTP (8080) -> 301 SSL     |    SSL Termination)   |
+------------------+                                +-----------+-----------+
                                                                |
                                    +---------------------------+---------------------------+

                                    | location /                                            | location /api/
                                    v                                                       v
                      +---------------------------+                           +---------------------------+

                      |         Frontend          |                           |          Backend          |
                      |   React + Vite (порт 80)  |                           | Node.js + Express (4000)  |
                      +---------------------------+                           +-------------+-------------+
                                                                                            |
                                                                                            | Firebase Admin SDK
                                                                                            v
                                                                              +---------------------------+

                                                                              |     База данных (БД)      |
                                                                              |  Cloud Firestore / Auth   |
                                                                              +---------------------------+
```

---

## 2. Таблица сервисов

| Название сервиса | Технология | Внутренний порт | Продакшен-сервер / Раздача |
| :--- | :--- | :--- | :--- |
| **nginx** | Nginx (Alpine) | `8080` (HTTP), `8443` (HTTPS) | Nginx Reverse Proxy (терминация SSL, маршрутизация `/` и `/api/`) |
| **frontend** | React, Vite | `80` (или `5173` в dev) | Nginx (раздача статической сборки `dist`) |
| **backend** | Node.js, Express | `4000` | Node.js runtime (REST API, работа с Firebase Admin SDK) |
| **database** | Firebase Firestore | — (облачный сервис) | Google Cloud / Firebase (управляемая NoSQL БД) |

---

## 3. Переменные окружения и секреты

### Backend (`backend/.env`)
* `PORT` — порт, на котором запускается Express-сервер внутри контейнера
* `FIREBASE_PROJECT_ID` — идентификатор проекта в Firebase
* `FIREBASE_CLIENT_EMAIL` — email сервисного аккаунта Firebase Admin SDK
* `FIREBASE_PRIVATE_KEY` — приватный ключ сервисного аккаунта для авторизации в Firestore
* `FIREBASE_OWNER_UID` — UID администратора/фотографа в системе
* `FRONTEND_ORIGIN` — разрешённый домен фронтенда для политики CORS

### Frontend (`frontend/.env` / build-аргументы)
* `VITE_API_URL` — базовый URL для обращения клиента к API через обратный прокси

### SSL-сертификаты (`certs/`)
* `lensstyle.localhost.pem` — публичный локальный SSL-сертификат
* `lensstyle.localhost-key.pem` — приватный ключ локального SSL-сертификата

### GitHub Actions (Secrets)
* `GITHUB_TOKEN` — автоматический токен для сборки и проверки образов в CI/CD

---

## 4. Команды для запуска и остановки проекта

Запуск всего стека (сборка образов и запуск контейнеров в фоновом режиме):
```bash
docker compose -f docker-compose.deploy.yml up -d --build
```

Проверка статуса запущенных контейнеров:
```bash
docker compose -f docker-compose.deploy.yml ps
```

Просмотр логов конкретного сервиса (например, `backend` или `nginx`):
```bash
docker compose -f docker-compose.deploy.yml logs -f backend
```

Остановка и удаление контейнеров:
```bash
docker compose -f docker-compose.deploy.yml down
```

---

## 5. Результаты проверки и скриншоты

### Вывод команды `docker compose ps`
![Вывод docker compose ps](./screenshots/1-compose-ps.png)

### Страница проекта по HTTPS с замком в адресной строке
![Страница проекта HTTPS](./screenshots/2-https-lock.png)

### Вкладка Network с запросом к API и заголовками ответа
![Вкладка Network и заголовки API](./screenshots/3-network-api.png)

### Список контейнеров в Docker Desktop с открытыми портами
![Контейнеры в Docker Desktop](./screenshots/4-docker-desktop.png)

### Выполнение CI/CD pipeline в GitHub Actions
![GitHub Actions](./screenshots/5-github-actions.png)

---

## 6. Возникшие ошибки и способы их устранения

1. **Ошибка `ERR_CONNECTION_REFUSED` при переходе на `https://lensstyle.localhost`**
   * **Причина:** В базовом `docker-compose.yml` отсутствовал сервис `nginx`, а в `nginx.conf` был прописан нестандартный HTTPS-порт `8443`.
   * **Решение:** Создан отдельный файл `docker-compose.deploy.yml` с подключением сервиса `nginx`, пробросом портов `8080:8080` и `8443:8443` и монтированием сертификатов из папки `certs/`.

2. **Ошибка `404 Not Found` по адресу `/api/api/services`**
   * **Причина:** В клиентском коде фронтенда пути уже содержали префикс `/api/`, а в переменную `VITE_API_URL` было передано значение `/api`, что привело к дублированию пути.
   * **Решение:** В `docker-compose.deploy.yml` задано значение `VITE_API_URL: https://lensstyle.localhost:8443` и выполнена пересборка контейнера `frontend`.

3. **Ошибка `502 Bad Gateway` / несоответствие портов между Nginx и контейнерами**
   * **Причина:** В шаблоне `nginx.conf` проксирование было настроено на `backend:8000`, тогда как Node.js-сервер слушал порт `4000`.
   * **Решение:** В блоке `location /api/` файла `nginx.conf` адрес проксирования изменён на `http://backend:4000`.

4. **Ошибка `500 Internal Server Error` (`Error: Origin is not allowed by CORS`)**
   * **Причина:** Бэкенд отклонял запросы с нового локального HTTPS-домена, так как в `backend/.env` в переменной `FRONTEND_ORIGIN` был указан только старый дев-сервер `http://localhost:5173`.
   * **Решение:** Обновлена переменная `FRONTEND_ORIGIN=https://lensstyle.localhost:8443` в `backend/.env` и пересоздан контейнер `backend`.

5. **Ошибка `denied: permission_denied: write_package` в GitHub Actions**
   * **Причина:** При переносе проекта в новый репозиторий (`lensstyleFINAL`) пакеты в GHCR остались привязаны к старому репозиторию, из-за чего шаг публикации образа отклонялся.
   * **Решение:** В `.github/workflows/build.yml` добавлены права `packages: write` и отключена автоматическая публикация в реестр (`push: false`) с сохранением полной проверки сборки образов.

---

## 7. Что нужно изменить для публикации проекта на реальном сервере (Production)

Чтобы развернуть проект на боевом VPS/сервере с публичным доменом, необходимо выполнить следующие шаги:
1. **Домен и DNS:** Купить доменное имя и создать A-запись в панели управления DNS, указывающую на публичный IP-адрес сервера.
2. **Боевые SSL-сертификаты:** Заменить самоподписанные локальные сертификаты (`lensstyle.localhost.pem`) на доверенные сертификаты от **Let's Encrypt** (выпускаются через `certbot`) и настроить их автоматическое продление.
3. **Стандартные порты и `nginx.conf`:** В `docker-compose.deploy.yml` и `nginx.conf` перевести Nginx на стандартные веб-порты **`80`** (HTTP) и **`443`** (HTTPS), а в директиве `server_name` указать реальный домен вместо `_`.
4. **Переменные окружения и секреты:**
   * Обновить `VITE_API_URL` и `FRONTEND_ORIGIN` на реальный адрес сайта (`https://ваш-домен.ru`).
   * Перевыпустить приватный ключ сервисного аккаунта Firebase (`FIREBASE_PRIVATE_KEY`) и хранить продакшен-секреты только на сервере или в GitHub Secrets (не загружая `.env` и `.pem` в репозиторий).
5. **Безопасность сервера (Firewall):** Закрыть прямой внешний доступ к портам `4000` и `5173` через фаервол (`ufw`), оставив открытыми только порты `22` (SSH), `80` (HTTP) и `443` (HTTPS).
