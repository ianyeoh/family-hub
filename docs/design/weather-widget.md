# Weather widget

The Weather widget follows Apple's Weather widget in layout, content order, wording of values and behaviour, with this app's own type, colour, radius and spacing. Drafts: `screens/U6/widget-weather-sizes` (tablet, S, M and L, light and dark), `screens/U6/widget-weather-sizes-phone` and `screens/U6/widget-weather-states` (loading, error, device location off, no location, alert, offline).

## What Apple does

Sources: Apple Support pages Use Weather widgets on iPhone and on iPad confirm the location choice (My Location or a named city), several widgets per Home Screen, and the sunrise, sunset and moon phase displays. They give no layout detail. Everything else below is recalled from using the widget and is tagged [K].

| Size | Apple layout |
|---|---|
| Small | Place name with a location arrow when it is the current location, a large current temperature, the condition symbol, the condition text, and `H:` and `L:` for today [K] |
| Medium | Place and temperature at the left, symbol, condition and `H:` `L:` at the right, and under them an hourly strip of about six hours, each with the time, symbol and temperature. Sunrise and sunset are inserted into the strip at their time [K] |
| Large | Medium, plus daily rows: day, symbol, rain chance under or beside the symbol when notable, low, a temperature range bar scaled to the whole forecast week, high. Today's bar carries a dot at the current temperature [K] |
| Extra large | iPad only, twice the width of Large. The search result for the iPad widget list confirms an extra large size on iPad. The layout is recalled [K] |

Behaviour [K]: the widget needs no taps and no settings to read; it follows the current location unless a city is chosen; the background is a gradient that changes with condition and time of day; a severe weather alert replaces the condition line; a tap opens the Weather app at that place.

## What we adopt

- The S, M and L content ladder and the order of parts above.
- Place name with a location arrow only when the place comes from the device.
- `H:26° L:16°` wording, `Now` as the first hour, sunrise and sunset inside the hourly strip.
- Range bars on one week scale, and the current-temperature dot on today's bar.
- The alert replacing the condition line.
- Hands-off behaviour: no controls on the widget, automatic location and refresh.

## What we skip

- The gradient background. Text on a colour that changes with the weather cannot keep the 7:1 tablet contrast rule in every condition. The symbol already changes with condition, and day or night by sun and moon symbols. Revisit only as a fixed, very low tint behind the symbol.
- Extra large. A Today widget is resized by dragging and the size class helper has S, M and L, with XL only for Schedule. An L widget dragged wider keeps the L layout. Revisit if a household asks for a wall-sized weather panel.
- Apple's temperature colour gradient on the range bars. The bar uses the accent colour, and the numbers carry the meaning.

## Sizes and layout

Sizes follow `widget-resize.md`: S below 5 columns, M from 5 columns and below 7 rows, L from 5 columns and 7 rows. Defaults are S 3 × 4, M 6 × 4, L 6 × 8 at 12 columns, and S 2 × 4, M 4 × 4, L 4 × 8 on a phone. The size comes from the widget's own cell size.

- Padding is 16 px on all four sides at every size. Content is one flex column that fills the height, and the last part ends exactly at the bottom padding. Weather text uses line height 1.25 so the visible bottom gap matches the top.
- The header row is 28 px and holds the place. It replaces the `WEATHER` eyebrow, because Apple's widget shows the place and not a title. Its accessible name is `Weather, <place>`.
- S: header, temperature, then at the bottom the condition symbol, the condition text and `H:` `L:`.
- M: header and temperature at the left, symbol, condition and `H:` `L:` at the right, then six hourly columns. M has no family line. At 240 px high it only fits by removing the space between parts, which is not Apple's M.
- L: the M content, then 5 daily rows on a tablet and 4 on a phone, then one family line. Rows fill the height and never scroll.
- The family line shows at L only, one line, one event: `Showers at 2:00 pm, Year 4 camp`. It is the widget's one addition to Apple's layout. It sits last, so removing it leaves Apple's L unchanged. It shows only for an event marked outdoor, with an umbrella symbol, the time first. With no match the row is absent and the space goes to the gaps.
- Hourly strip: six columns from `Now`. A sunrise or sunset inside the next six hours takes one column, shown as the time, the symbol and the word `Sunrise` or `Sunset`, and the last hour drops out. After 6 pm the strip runs to the early morning.
- Rain chance shows in the daily rows when it is 20 percent or more, in the info colour, as a number. It is not shown in the hourly strip.
- Long place names truncate with an ellipsis and a full-text tooltip. A condition longer than the width truncates the same way. An alert title wraps to two lines at S.

## Data

| Field | Use |
|---|---|
| Place name, coordinates rounded to 2 decimals | Header and request |
| Current temperature, condition code, is-daytime | Temperature, symbol, text |
| Today high and low | `H:` `L:` |
| Hourly: time, temperature, condition code, rain chance | Hourly strip |
| Sunrise, sunset | Strip insert |
| Daily, 5 days: date, condition code, rain chance, high, low | Rows and bar scale |
| Alerts: title, issuer, valid period, text | Alert line and sheet |
| Today's outdoor events | Family line |

The browser never calls Open-Meteo. It asks the family-hub API, which calls Open-Meteo. Open-Meteo has no alert feed, so an alert needs a national adapter and the widget shows no alert surface where none exists. Alert text is third-party text and is rendered as plain text.

## Location

- When the device allows location, it is used automatically and the place shows with the arrow. The coordinates are rounded to 2 decimals on the device before the request.
- When it is not allowed, the saved town is used and the arrow is absent. There is no message.
- With neither, the widget shows the no location state: `No location set` and a `Set location` button that opens the weather location in My profile.
- The town is set once, from a search box, and kept. No repeated prompts.

## Refresh

- The widget refreshes by itself every 30 minutes while visible and on return to the foreground. Hours already passed leave the strip at each hour change without a request.
- Nothing on the widget refreshes by hand. The error state has `Try again`.
- Data older than 90 minutes offline shows the `Offline` chip with `Last updated <relative time>` as in `steering/ui-ux.md`. At S the chip sits beside the temperature and the time is in the accessible name. Alerts and the family line hide when older than 3 hours. Data older than 24 hours is shown as the error state.

## Units

Temperature shows in Celsius or Fahrenheit from the device locale, whole numbers with the degree sign and no unit letter. Wind and rain amounts follow the same region. A member can change units in My profile. Stored values are metric and converted at render. Times follow the device clock setting.

## Tap

The widget is one button named `Weather, <place>`. A tap opens a sheet with the full forecast: the current conditions, the hourly forecast for 24 hours, the daily forecast for 7 days, wind, UV peak, sunrise and sunset, and any alert with its issuer and valid period. The sheet is a bottom sheet on a phone and a centred 32 rem dialog on a tablet, as the Calendars list in `personal-view.md`. The sheet is not drawn yet. An alert tap opens the sheet at the alert. In Today edit mode a tap does nothing, and the edit controls apply.

## States

| State | Widget |
|---|---|
| Loading | Same header row and padding, skeleton blocks in the layout of the loaded widget, the word `Weather` in the header |
| Error | `Could not load weather`, `Check your connection.`, a primary `Try again`, as every widget in `screens/U6/widget-*-sizes` |
| Device location off | Saved town, no arrow |
| No location | `No location set` and `Set location` |
| Alert | The condition line becomes a warning symbol and the alert title, bold, ink colour. The symbol carries the danger colour. Temperature and `H:` `L:` stay |
| Offline or stale | `Offline` chip, `Last updated <relative time>` at M and L |

## Accessibility

- The widget region is named `Weather, <place>` and reads one sentence first: `Now 21 degrees, sunny. High 26, low 16.` With an alert the sentence starts with the alert title.
- Each hourly and daily item has an accessible name: `2 pm, 23 degrees, rain` and `Thursday, low 17, high 24, 80 percent chance of rain`. Symbols are hidden from assistive technology and have visible text or a label beside them.
- Rain chance is a number. An alert has text and a symbol. No meaning is carried by colour alone.
- Temperature text is the ink colour on the surface colour. There is no background tint.
- Icons do not animate. Reduced motion changes nothing because nothing moves.
- The widget is one control of at least the widget size, far over 44 px. `Try again` and `Set location` are 56 px high on a tablet.

## Acceptance criteria

1. S, M and L layouts show the parts listed under Sizes and layout, in that order, at the grid sizes of `widget-resize.md`.
2. Padding is 16 px on all four sides at every size, with no extra space under the last part.
3. The place shows an arrow only when the device location is used.
4. The hourly strip shows six columns from `Now`, with sunrise or sunset inserted at its time.
5. The daily rows show a range bar on the week scale and a dot on today's bar at the current temperature.
6. An alert replaces the condition line and opens the sheet at the alert.
7. The family line shows at L only, for one outdoor event.
8. Units follow the device locale.
9. Every state in the table above is built.
10. The region and items have the accessible names above.
