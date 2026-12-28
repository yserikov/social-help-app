# Редизайн Social Help App

[Подборка экранов действующих сервисов](references.md)

Первый сценарий — найти волонтёрское дело рядом, открыть событие и подать заявку. В ленте человек должен быстро прочитать **что предстоит делать, когда и где**. Карточка события добавляет детали и показывает текущее состояние заявки.

## Основной визуальный референс

![Выбранный референс: лента волонтёрских событий, карта и карточка события с зелёными акцентами](preferred-reference.png)

- **Общий стиль.** Прохладный светлый фон, полупрозрачные панели, мягкие скругления, тёмная типографика и насыщенный зелёный для главных действий.
- **Лента.** Город и категории находятся над событиями. Главное событие раскрывается большой фотографией, остальные можно показывать компактными карточками.
- **Карта.** Цвет и иконка метки различают категории. Нижняя панель показывает выбранное событие, оставляя карту видимой.
- **Карточка.** Фотография, дата, адрес и организатор расположены перед описанием. Кнопка «Подать заявку» закреплена внизу.

[Открыть выбранный референс в полном размере](preferred-reference.png)

## Референсы

| Продукт | Что посмотреть | Как применить |
| --- | --- | --- |
| Idealist | Фильтры волонтёрских возможностей по месту, дате и формату участия | Оставить поиск и дату на виду, дополнительные фильтры собрать в одной панели. [Каталог](https://www.idealist.org/en/volunteer) · [Механика поиска](https://www.idealist.org/en/help/how-do-i-search-for-volunteer-opportunities-on-idealist) |
| Добро.рф | В выдаче рядом с названием видны дата, место и направление | Использовать привычные русскоязычные формулировки и одинаковый порядок метаданных во всех карточках. [Поиск мероприятий](https://dobro.ru/search) |
| Mobilize | Запись начинается со страницы выбранного события, за ней следует подтверждение | Держать «Подать заявку» рядом с ключевыми деталями. После отклика показать «Заявка на рассмотрении» и доступное действие. [Сценарий записи](https://help.mobilize.us/en/articles/1918673-find-and-sign-up-for-an-action) |
| AllTrails | Список и карта — два вида одной выдачи. Нажатие на метку открывает информацию об объекте | Сохранять выбранные фильтры при переходе между видами. Из метки можно открыть карточку события, а из карточки вернуться к той же области. [Поиск по карте](https://support.alltrails.com/hc/en-us/articles/360034969432-How-to-use-map-view-to-search-for-trails) · [Фильтры](https://support.alltrails.com/hc/en-us/articles/37227964040852-How-to-use-filters-to-find-trails) |

## Предыдущие эскизы

[Ранняя версия ленты и карточки](events-concept.png) · [Мобильный концепт с синими акцентами](mobile-concept.md)

Детали ранней версии:

- **Типографика.** PT Serif для главных заголовков, Inter для текста, метаданных и кнопок. На компактном экране название события может занять две строки, дата и место идут сразу под ним.
- **Палитра.** Тёплая подложка `#F8F4EC`, текст `#252922`, основное действие `#245443`, терракотовый акцент `#A15239` для отдельных деталей. Состояние заявки читается по текстовой подписи.
- **Лента.** Небольшие фотографии, простые строки с разделителями и понятная иерархия. Поиску, фильтрам и карте достаточно одной компактной группы. При отсутствии снимка используется спокойная заглушка той же высоты.
- **Карточка.** Фотография события, название, дата и место, затем описание задачи и организатор. Действие внизу меняется вместе со статусом заявки, а у длинного описания хватает отступа для прокрутки.
- **Фотографии.** В концепте показана стилистика репортажной съёмки. В интерфейсе используем фотографии самих мероприятий, когда они доступны.

Панель навигации на концепте схематична. Пункт «Мои заявки» показывает возможное направление для будущей навигации. Первый проход касается ленты и карточки при действующих маршрутах.

## Навыки в проекте

- `$frontend-design` помогает выстроить визуальное направление, типографику и иерархию для конкретного продукта. [Навык Anthropic](https://github.com/anthropics/skills/tree/719bc4d770751e89b8937629f83a2f87bcdef070/skills/frontend-design)
- `$playwright` помогает снять скриншоты на разных ширинах и проверить сценарии в браузере. Путь к скрипту настроен для установки в репозитории. [Навык OpenAI](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/playwright)

Оба навыка лежат в `.agents/skills/` и доступны Codex при работе с этим репозиторием.

## Заметки к ранней версии

1. Собрать общие токены поверх [темы Expo](../../apps/mobile/theme/) и упорядочить [фон экрана](../../apps/mobile/components/ScreenBackground.tsx). На ленте это заменит декоративный фон, размытие и повторяющиеся тени спокойной поверхностью.
2. Применить токены к [ленте событий](../../apps/mobile/screens/EventsScreen.tsx) и [карточке события](../../apps/mobile/screens/EventDetailScreen.tsx), сохранив поиск, избранное и действия с заявкой.
3. Проверить в браузере ширины около 390 и 1280 px. Пройти поиск, переход на карту, открытие события и отправку заявки. Отдельно посмотреть длинный заголовок, отсутствие фото, пустую выдачу, загрузку и ошибку.

<details>
<summary>Промпт визуального концепта</summary>

Концепт сгенерирован встроенным ImageGen.

> Use case: ui-mockup. Make one original, polished visual reference board for Social Help App, a Russian-language local volunteering app. Front-facing flat product design, landscape image. Exactly two phone-proportioned artboards side by side, both large and readable with 6–8% outer margins, on a warm neutral background. No device bezels, hand mockups, logos from existing services, gradients, glass, neon, decorative badges or annotations. Visual direction: quiet local civic noticeboard with an editorial sensibility, bone backgrounds, ink text #252922, forest green actions #245443, muted terracotta as a small secondary accent, hairline separators, modest corner rounding, one disciplined grid. Use a characterful but highly legible serif only for major headings and neutral sans-serif for metadata and buttons. Photos must look like honest photojournalism from a real neighborhood event: volunteers in work gloves collecting litter near a wooded river path, overcast natural light, no posing, no high-five, no pictograms in the shot. Use this same landscape photo in the first item on the list and the detail header. LEFT artboard: top heading exactly «События рядом», location «Волгоград», focused search field «Найти событие», small controls «Фильтры» and «На карте», section «Ближайшие события», compact vertical editorial rows with thumbnails, first event title «Уборка берега Волги», metadata «Сб, 16 мая · 10:00», «Волгоград, набережная», a second row «Помощь приюту», legible unobtrusive bottom navigation. RIGHT artboard: back icon, same photo in a wide rectangle, headline exactly «Уборка берега Волги», prominent date and location matching the list, text heading «Что будем делать», one short realistic copy line «Соберём мусор вдоль берега. Перчатки и мешки выдадим на месте.», anchored button «Подать заявку». Correct Cyrillic, real interface hierarchy, no surplus copy. Original composition. Output one landscape high-resolution design board, no headline outside the screens.

</details>
