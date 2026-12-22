# 2 room-scanner-3d

**3D Сканер комнаты v5.7** — одностраничное веб-приложение (HTML): сканирование комнаты камерой телефона + гироскопом + ИИ в браузере (three.js r128, transformers.js 3.7.5: SegFormer + Depth Anything V2).

Файл приложения: `room-scanner-v5.7.html` — см. Pull Request.

## Visual odometry demo

`visual-odometry.html` — самодостаточная двухкадровая demo визуальной одометрии: детекция признаков, template matching, восстановление глубины при известном прямом смещении камеры D и фильтрация по reprojection error. JS-модуль встроен прямо в HTML. Отдельный `visual-odometry.js` остаётся для Node-тестов и повторного использования.

Для камеры нужен HTTPS или localhost. Метрический масштаб возможен только при калибровке камеры и известном D; без них глубина определена с неопределённостью масштаба.

Тесты: `node test/visual-odometry.test.js`.
