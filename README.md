# Social Help App

Приложение для поиска и организации волонтёрских мероприятий. Участники могут находить события на карте, подавать заявки и общаться в чатах.

## Структура репозитория

```text
apps/
  api/                 FastAPI, модели SQLAlchemy, миграции и статика
  mobile/              Expo, React Native и веб-версия
docs/
  architecture/        Схема базы данных и диаграммы
  archive/thesis/      Дипломные материалы и архив экранов
compose.yaml           Базовая конфигурация API и PostgreSQL
compose.dev.yaml       Перезагрузка API при правках кода
dev.sh                 Запуск API, PostgreSQL и веб-клиента
```

## Локальный запуск

Для запуска на Linux понадобятся Bash, Node.js с npm, Python 3.10–3.13 для API, `python3-pip`, `curl` и PostgreSQL. Из корня репозитория выполните:

```bash
bash dev.sh
```

На первом запуске скрипт установит зависимости API и клиента, создаст виртуальное окружение и отдельную базу PostgreSQL в `.dev/`. Если передать `DATABASE_URL` через окружение, API подключится к указанной базе. Веб-клиент откроется на [localhost:8081](http://localhost:8081), а эндпоинты можно проверить в [Swagger UI](http://localhost:8000/docs).

В браузере на localhost скрипт автоматически входит под одним тестовым пользователем из локальной базы. Для проверки экрана входа запустите `DEV_AUTO_LOGIN=0 bash dev.sh`. При использовании собственного `DATABASE_URL` или Docker действует обычный вход.

Expo подхватывает правки клиента, Uvicorn перезагружает API при изменениях в `apps/api/app`. Логи видны в терминале запуска. В DevTools браузера откройте **Network** для запросов к API или **Sources** для точек останова в клиентском коде. `Ctrl+C` останавливает локальные процессы, данные сохраняются в `.dev/postgres`.

## Запуск через Docker

Docker нужен только для контейнерного режима API и PostgreSQL. Если Docker установлен из пакета `docker.io` на Ubuntu, добавьте Compose командой `sudo apt install docker-compose-v2`.

```bash
bash dev.sh --docker
```

Для Docker, доступного только через `sudo`, используйте `bash dev.sh --sudo-docker`. Expo запускается от вашего пользователя. Логи API можно смотреть через `docker compose logs -f web`.

Чтобы заполнить справочник интересов после первого запуска API, выполните:

```bash
docker compose exec web python -m app.scripts.seed_interests
```

Нажмите `Ctrl+C`, чтобы остановить Expo. Контейнеры останавливаются через `docker compose down` или `sudo docker compose down` после запуска с `--sudo-docker`. Compose использует том PostgreSQL `backend_db_data`.

Команды для Android, Expo Go и настройки карты описаны в [README клиента](apps/mobile/README.md).

В [документации по редизайну](docs/design/README.md) собраны референсы и визуальный концепт ленты и карточки события.
