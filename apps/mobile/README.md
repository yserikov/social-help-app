# Клиент Social Help App

Клиент на Expo и React Native поддерживает Android и браузер. Точка входа Expo загружает `App.tsx`, где настроена навигация React Navigation. Нативный Android-проект находится в `android/`.

Начните с [инструкции в корне репозитория](../../README.md), чтобы запустить API и установить зависимости. Команды ниже выполняются из `apps/mobile`.

| Команда | Назначение |
| --- | --- |
| `npm start` | Запустить Metro для Expo Go |
| `npm run web` | Запустить версию в браузере |
| `npm run android` | Собрать и запустить клиент через Android SDK |
| `npm run build` | Экспортировать веб-версию в `dist/` |

Настройки клиента можно задать в `.env` по образцу [`.env.example`](.env.example). Для браузера адрес API по умолчанию — `http://localhost:8000/`. На телефоне клиент определяет адрес по хосту Metro. Если автоопределение не сработало, задайте `EXPO_PUBLIC_API_URL` с адресом компьютера в локальной сети. Для другого адреса API в браузере задайте `EXPO_PUBLIC_WEB_API_URL`.

Для карты в браузере задайте `EXPO_PUBLIC_YANDEX_JSAPI_KEY`, для MapKit — `EXPO_PUBLIC_YANDEX_MAPKIT_KEY`. После изменения `.env` перезапустите Metro.
