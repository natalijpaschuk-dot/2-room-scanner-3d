# 2 room-scanner-3d

**3D Сканер комнаты v5.7** — одностраничное веб-приложение (HTML): сканирование комнаты камерой телефона + гироскопом + ИИ в браузере (three.js r128, transformers.js 3.7.5: SegFormer + Depth Anything V2).

Файл приложения: `room-scanner-v5.7.html` — см. Pull Request.

## Phone room scanner (KIRI Engine API)

`kiri-room-scanner.html` — самодостаточное веб-приложение для телефона: оно делает перекрывающиеся фотографии во время медленного обхода комнаты, загружает их в KIRI Engine Photo Scan API, ожидает статус обработки и скачивает ZIP с 3D-моделью.

Настройка:

1. Создайте KIRI Engine Developer account и получите API key.
2. Откройте `kiri-room-scanner.html` в Chrome на телефоне по HTTPS или через localhost.
3. Введите API key, запустите камеру и медленно обходите комнату. Авто-съёмка делает фото каждые 2 секунды.
4. Нажмите «Загрузить и получить модель». Когда модель будет готова, скачайте ZIP; ссылка действует 60 минут.

Нужно 20–300 фотографий, HTTPS для камеры и кредиты KIRI Engine API. Фотографии загружаются на сервер KIRI Engine.

Тесты: `node test/kiri-api.test.js`.
