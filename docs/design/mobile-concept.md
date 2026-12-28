# Social Help App — мобильный концепт

[Основной визуальный референс, выбранный пользователем](README.md#основной-визуальный-референс)

![Лента волонтёрских событий, карта с выбранным событием и карточка уборки берега Волги](mobile-concept.png)

[Открыть макет в полном размере](mobile-concept.png)

Три экрана показывают один сценарий. В ленте человек замечает уборку берега Волги, на карте проверяет место, в карточке читает условия и нажимает «Подать заявку».

- **Лента.** Дата выделена цветом, время и адрес видны сразу. Поиск, быстрые даты и переход на карту собраны сверху. За основу взяты решения Meetup и Golden.
- **Карта.** При выборе метки снизу открывается краткая карточка, а окрестности остаются видимыми. Это приём из AllTrails.
- **Карточка.** То же фото помогает узнать событие. Время, место, организатор и задача собраны над одной основной кнопкой. Структура опирается на Meetup, а обложка отвечает за индивидуальность события, как в Partiful.

Волгоград, пример события и схема карты используются для иллюстрации. Переключатель города и фильтр «Выходные» показаны как возможные элементы будущего интерфейса.

[Исходные мобильные референсы](mobile-references.md)

<details>
<summary>Промпт генерации</summary>

Макет создан встроенным ImageGen.

Use case: ui-mockup. Generate a single landscape, high-fidelity visual concept board for the actual Russian-language mobile volunteer-event app Social Help App in Volgograd. Three equally sized portrait application screens in one horizontal row, equal narrow gutters, aligning at top and bottom, presented straight-on as flat interface artboards. White or frosted-cool-gray board background, no device renders, no perspective, no decorative backdrop, no scene around them. Only text inside the three panels, no titles or numbers above the artboards. Show a cohesive original Russian civic product, not any existing product's branding or exact visual layout.
Visual direction: practical field guide for volunteer crews, with a distinctive blue date column visually connecting listings and participation. Precise modern Cyrillic humanist sans typography, comparable to Golos Text, heavy clear headings, readable medium-weight body, generous but useful spacing. Palette: clean paper #FFFFFF, cool canvas #F1F4F7, dark ink #17233B, sharply saturated ultramarine #2847DD, a limited signal yellow #FFE382 only for the selected map pin and small route cues. Avoid trendy startup boilerplate: no gradients, glass, shadows, floating stickers, oversize marketing slogans, gratuitous pills, repetitive card backgrounds, beige editorial serif, lavender theme or shiny 3D icons. Utility icons are thin simple strokes and sparse. Flat dividers and rows. High contrast at realistic mobile UI type sizes. One muted realistic documentary-style photograph showing volunteers actively collecting litter on a Volgograd riverside path with recognizably broad Volga water, muted overcast light, no posing; same exact photograph cropped for the same event across all 3 screens. Imagery never competes with logistics.
LEFT — discovery/feed. Top large «События», small nearby place selector «Волгоград» next to a simple map-pin icon. Wide shallow search field «Найти событие». Put «На карте» as a small compact text+map-icon control alongside it on the next line if needed. Date options «Все даты», «Сегодня», «Выходные» as a quiet underline group, not three floating pills. Main body: a date-led list. Left blue date rail with «17» above «окт», thin horizontal separators across the list. First listing has the documentary photograph, title «Уборка берега Волги», time «10:00», short place «Центральная набережная», organization «Чистый берег», small outlined bookmark in the corner. Below it a second, more compact row with small thumb «Помощь приюту», «12:00», «Краснооктябрьский район». Bottom restrained labelled navigation with exactly five items, «События», «Избранное», «Объявления», «Чат», «Профиль», first active. Prioritize readable Cyrillic and realistic mobile density.
CENTER — map. Top small back chevron and title «Карта». Map itself fills the major part of the screen and reads as an understated schematic map of Volgograd along the river: Volga blue river on right, city grid on left, pale cream parks and subtle fine street lines. No fake place text or logos, only geographic labels «Волга» and «Центральный район». Three sharply drawn blue pins and one visually selected signal-yellow marker along the embankment, map controls small. Docked white bottom sheet with a small drag handle, the same event thumbnail, «Уборка берега Волги», «17 октября, 10:00», «Центральная набережная», and visible tap target «Открыть событие». Map remains plainly visible. No nav at bottom on this immersive view.
RIGHT — event detail. Back button on left, bookmark on right. Framed documentary photo as a wide feature image using same photo as left and center. Under the photo: large title «Уборка берега Волги». Below, a single logistical section with a blue square date block «17» over «окт» on the left and neatly stacked «10:00–12:00» and «Центральная набережная» on the right, and an organizer line «Чистый берег». Section title «Что будем делать», one short paragraph «Соберём мусор вдоль берега. Перчатки и мешки выдадим на месте.» Bottom fixed solid blue action with white «Подать заявку». Correct exact Russian text and dates. Treat this as a visual design reference board, three screens of the same original app at comparable scale.

</details>
