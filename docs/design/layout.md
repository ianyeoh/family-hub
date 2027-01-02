# Layout

One column of content on every screen and every size. The app chrome (side nav, rail, tab bar) is navigation, not content, and stays.

## Pattern

Single column, one task per screen, drill-down navigation.

- A list page and an edit page are two screens. Opening a row pushes the edit screen. A back link at the top left returns to the list. No list beside an editor.
- A form is one column of full-width fields. Label above the field. Fields keep the order of the task, top to bottom.
- A screen does not carry an aside. Something that needs a second panel gets its own screen or moves behind a row that opens it.
- A section is a heading and a divider, never a second column.
- Form width is capped at 40 rem. A list, detail or settings column is capped at 44 rem (704 px, `--column`). On tablet and desktop the page title and the column are centred together in the content area, like Todoist, Apple Reminders and AnyList. The column is full width only on a phone. Today is the exception: on tablet and desktop it uses the full content width as a grid of widgets that has 12 columns from 1024 px, 8 from 700 to 1023 px and 4 below 700 px (see the U6 widgets drafts). Every widget has sizes S, M, L and, for Schedule, XL, and each size has its own layout. Month calendar has S, M and L only, and its L is 12 columns wide. The Calendar week keeps its own layout.
- A sign-in, join or set-up screen is one centred card, 30 rem (480 px) wide on desktop and 36 rem (576 px) on a tablet. On a phone the card drops its border and fills the width.
- The primary action sits bottom right of the form on tablet and desktop and is full width at the bottom of the form on a phone, on every form including the join profile step and the event form. Cancel and the primary action stay on one row on tablet and desktop. The top bar never holds Save.
- Sign-in card screens (U1, U4 sign in and create account) keep a full-width button. All other forms put the primary action bottom right on tablet and desktop.

## Spacing

One scale, in `tokens.css`. Screens use these tokens and not raw pixel values.

| Token | Phone, below 700 px | Tablet, 700 px and up | Desktop, 1240 px and up |
|---|---|---|---|
| `--edge` (page side padding) | 16 px | 24 px | 24 px |
| `--pad-page-y` (page top and bottom) | 16 px | 24 px | 32 px |
| `--gap-section` (between sections) | 24 px | 32 px | 32 px |
| `--gap-field` (between fields and rows of a form) | 16 px | 16 px | 16 px |
| `--pad-card` (inside a card or panel) | 16 px | 24 px | 24 px |
| `--column` (list, detail and settings width) | 44 rem | 44 rem | 44 rem |

- Every row, button and field is at least 44 px high (`--target`); touch tablets use 56 px and the wall tier 72 px.
- Nothing is tighter than 16 px between two fields, at any size or viewport height.
- The wall tier and the hand-tablet Today keep compact page rules (16 px top, 12 px between sections) so the screen fits without scrolling.

## Sizes

| Size | Content | Primary action |
|---|---|---|
| Phone, below 700 px | One column, full width, scrolls | Full width, at the bottom of the form |
| Tablet, 700 px and up | One column, capped, centred with the title | Bottom right of the form, on one row with Cancel |
| Desktop, 1240 px and up | Same column beside the side nav | Bottom right of the form |

## Allowed inside a row

These are parts of one row, not columns:

- A leading icon or avatar, then the text of the row (Google Calendar event rows, list rows).
- A trailing control, count or chevron.
- The colour area with its hue slider, which reads as one field.

## Not allowed

- Two fields side by side, at any size. Date, start time and end time of an event are three full-width rows, one field per row.
- Two event cards side by side in one row, at any size. Events in a list, a day or a week stack vertically at full row width.
- A preview or summary floating beside a field.
- A list pane beside a detail pane.
- A marketing or progress panel beside a form. Progress is a step bar above the title.

## Apps this draws on

| App | What it does | Taken |
|---|---|---|
| iOS Settings, Contacts, Reminders | On iPhone each level is one full-screen list. A row pushes the next screen with a back title top left. Contact edit is one grouped column: photo, then fields one per row. | Drill-down, back link, one field per row |
| Google Calendar on web | Event edit is one column of icon-led rows with Save bottom right. | Icon rows, Save bottom right |
| Google Contacts on web | Create and edit is one column form with fields stacked. | Stacked fields |
| Todoist | Task and list views are one centred column with a capped width. Settings open as single pages. | Capped column |
| Cozi | Lists and calendar are separate screens reached from one nav. | One screen per list |
| Linear and Notion settings | A nav on the left and one column of 640 to 720 px for the page. Sections are headings with dividers. | Capped column, sections by heading |

These pattern notes come from product knowledge. Only the Google Calendar help page was fetched.

## Colour picker

The picker is one column: the colour area, the hue slider, a full-width Hex field, with the same gap between the three. A colour that was adjusted for contrast shows one line under the field: `Adjusted from #f2d94e for contrast.` The Hex field holds the stored colour. There is no second swatch, no arrow and no avatar preview beside the field. The avatar in the page shows the result.

## Screens

| Screen | Layout |
|---|---|
| U1 sign in | One centred card |
| U2 create household | One centred card, step bar above the title at every size |
| U3 people | People list, then one edit screen per person. On a phone the add and edit form has no border and no card padding: fields sit on the page edge, full width |
| U4 join by invite | One centred card |
| U8 calendar | Day list, week and month. Week is one column: each day is one row and its events stack at full row width, never two cards side by side. `tablet.png` is the hand tablet, `wall.png` the wall tier. The rail shows no People key |
| U9 event form | One column of icon rows. Rows shrink to the card at 320 px, with no sideways scroll |
| U11 lists | One column list, capped at 44 rem at every size |
| U12 one list | One column list, back link to Lists |
| U13 connect a calendar | One column, 40 rem |
| U23 calendar feeds | Feed list, then one screen per feed. Copy link sits below the link field at every size. Fields, buttons and the Subscribe segments fit inside the card at 320 px |
| U5 set up this tablet | Title, then one centred card with the screen name field. Use as household screen is bottom right on tablet and desktop, full width on a phone. No explainer list |
| U10 event detail | One column of detail rows, capped at 44 rem, Delete event at the end |
| U15 settings | One column list, capped at 44 rem. The PIN dialog is one column, 40 rem, and the six PIN boxes shrink to fit at 320 px |
| U18 reminder alerts | One column, 44 rem: This phone, Your reminders, Missed reminders. Quiet hours From and To stack. No explainer lines |
| U19 reminder banner | Reminder cards over Today, one column. Reminders board lists Tablet, then Phone. Edit event and Back to today are bottom right on tablet and desktop, full width on a phone |
| U24 device mode | Mode choice, picker and PIN are one centred column under a top bar, as U5. The picker is a list of 88 px rows, one person per row, never a grid of tiles. Member views are U6 Today with the member chip beside the eyebrow and Back to family as the first action. Today has one Mine and Everyone switch, at the top right of the header row beside Edit and Add event, 44 px high, with a tick and bold text on the selected side and reachable by keyboard; on a phone it sits on its own full-width row under the title. It drives every widget at once: Mine shows that member's events, reminders and lists plus whole-family items, Everyone shows all members, with a Schedule lane per person and month marks in every colour. The choice is remembered per device until idle return. The default is Mine on a personal device and after a person is picked on a shared device. In Mine, Reminders hides the member's own chip. Settings > This device is the U15 column |
| U25 personal view | Personal device screens in `design/personal-view.md`. Today is the U6 grid with Next up, Weather, My day and Assigned to me, the Mine and Everyone switch at the top right (a view picker later), no member chip and no Back to family. Calendar, Lists, Settings, My profile, Notifications and This device are one column, 44 rem. The Calendars list opens as a bottom sheet on a phone and a centred 32 rem dialog on a tablet. First-run steps are one centred card, 36 rem on a tablet, full width on a phone, with a step bar above the title. Today holds two views, Mine and Everyone, chosen by the switch. Edit mode names the open view in the eyebrow, `Editing Mine` or `Editing Everyone`, and the switch stays visible but disabled until Done |
| U6 today | Widgets on a grid of 12 columns (1024 px and wider), 8 (700 to 1023 px) or 4 (below 700 px), 16 px gap (12 px on a phone), row unit 40 px (48 px on a touch tablet from 700 to 1239 px). S is 3 columns × 4 rows at 12 columns, 4 × 4 at 8 and 2 × 4 at 4. M is 6 × 4, 8 × 4 and 4 × 4. L is 6 × 8, 8 × 8 and 4 × 8. Schedule differs: S is the next-event list, M is a timeline at 6 × 17, 8 × 17 and 4 × 17, and L is a timeline at 12 × 17, only at 12 columns and 1100 px and wider, with a lane per member. Schedule has no XL. A lane header is the avatar and the name with no rule under it; the person colour stays on the avatar and the event blocks, and lanes are separated by the grid gap. A widget keeps its chosen size and steps down in a fixed order when its width is below the size minimum: Schedule L to M below 1100 px of viewport, L to M below 300 px of widget width, M to S below 280 px of widget width. Padding 16 px, radius 16 px, header is a 28 px eyebrow with at most one control on the right. Today shows no sync stamp while data is in sync. When offline or not synced it shows a small `Offline` or `Not synced` chip at the top right with `Last updated <relative time>` beside it, as in `docs/steering/ui-ux.md`. Widgets are resized by dragging in edit mode and change layout by their own size, see `design/widget-resize.md`. Drafts: `U6/widgets-*` for pages, `U6/widget-<type>-sizes` for each type at each size with its empty, loading and error states. Phone: S widgets pair in rows of two, M and L are full width, in the member's order. Month calendar: S and M follow the iPhone Calendar month screen. The header is the month name between previous and next month arrows, with Today as a separate button at the right, and the weekday row sits under the header and stays fixed. The widget shows one month at a time and does not scroll (owner decision, 2 Jan, overriding Apple phone parity). The previous and next arrows beside the month name change the month, Today returns to the current month, and a left or right swipe changes the month on touch. The grid always has 6 week rows, so the widget keeps one height in every month. Days of the previous and next month fill the first and last rows in a faded colour, as in the Apple Calendar month grid on Mac and iPad, so no week is drawn twice. The visible month is named by the header, so its block has no label, and each later month carries its name at its start. Days outside the month are muted and are not buttons. Under each day number sits one thin horizontal bar (5 px, pill radius) that spans the cell width, like the iPhone Calendar month screen. The bar is split side by side into one segment per event in the member colour, earliest first from left to right. Each segment's width follows the event's length, with a 6 px minimum (see below for crowded days), and an all-day event takes its share like any other. A day with no events has no bar. The bar always shows every event and spans the full cell width unbroken. When segments would fall under the 6 px minimum they shrink together, in proportion, down to 3 px, and beyond that the shortest adjacent segments of the same person merge into one. A cell holds no text besides the day number, and there is no `+N`; the selected day's list shows the full count. Its rows show the time range only. Clashing events are drawn side by side in the day view and in the L panel. Cells carry no initials; the agenda carries the chip and name. Every day is a button at least 48 px high and 44 px wide (56 px on a touch tablet), as `docs/steering/ui-ux.md` requires, so S is 6 × 9 (8 × 9 at 8 columns, 4 × 9 at 4) and uses the same 14 px type as M. Tap selects a day (accent outline and tint; today is a filled accent pill); tapping the selected day opens its day view. M is 6 × 12, 8 × 12 and 4 × 12, with the selected day's agenda beneath. S has a single row beneath with the selected day and its count (`9 events`, `1 event`, nothing for 0) that also opens the day view. L is 12 × 16, only at 12 columns and 1100 px and wider, and follows the macOS Calendar month view: the grid fills the widget with hairline cell borders, the day number sits top right, the month is a large title with the previous and next month arrows either side of it, and Today is a separate button top right. Events are full-width pill bars in the member colour with the initial chip: all-day solid, timed tinted with time and title; a full cell shows `+2 more`. A slim row of people filter chips sits under the title; the selected day's agenda sits beside the grid at 1040 px widget width and up, else beneath. Day view: tapping a day opens it in the widget (full screen from S). It has a Back control named for the month, Today when another day is shown, Add event top right, a strip of the 7 days of that week with previous and next week (swipe moves a week), the date as the title with the event count, an all-day row of solid pills, and a timeline of hours that scrolls, opening at the current time on today and at the first event on other days. Events are blocks in the member colour with the initial chip, top and height from start and length; overlapping events sit side by side in equal lanes. The now line is the accent with the time; the hour label under it hides. Tapping an event opens its summary (time, person, place, Open event) over the day. An empty day says `No events` with Add event. Controls: previous and next month around the title, a separate Today button, tap a day to select it. Month names show the month only, and the year only when it is not the current year (`January 2027` in 2026, `January` in 2027), in the inline labels, the L title and the selected-month control. The header always holds the visible month name between the arrows, above the weekday row, and Today stays a separate button. The selected day is `Wed 30 Dec`, with no year in the current year. Tapping the month title opens the Calendar screen. There is no Open in Calendar row at any size. Keyboard: arrow keys move between days, Home and End go to the start and end of the week, Page Up and Page Down change month, Enter selects and Enter on the selected day opens the day view, Escape goes back. A household of one person has no filter chips and no initial chips. Rule: a scope (Mine or Everyone) is set once in the page header and never per widget. Personal views (U24 member, idle) follow that switch, set to Mine, and no widget carries a switch of its own. There is no Next up and no People widget. Schedule S shows the next event: its time, the title, `In 49 minutes` and who. In the timeline each lane header is the avatar, the name and a status line with a dot, `Free until 3:15 pm` or `Busy until 12:00 pm`, and tapping a header filters Schedule to that person with the same filter as the month calendar's people chips. In the list every event carries its person chip. The timeline is time-scaled and shows the whole day from 8 am to 9 pm with no scrolling, at least 48 px per hour (60 px at 40 px row units). Blocks take their top and height from start and length, in the person's colour, with the start time and the title inside. The title wraps and truncates with an ellipsis only when the block is too short. Events that clash share the span in equal-width columns (two or three per cluster, in start order, each event keeping its column until it ends), as in Apple Calendar's day view. Person lanes always have equal widths. Clashes split inside the person's own lane, as in resource day views of Apple, Google and Outlook calendars. When a block would be under 64 px wide, the lane shows at most 2 blocks side by side and a `+1` block in the last slot, which opens the list of clashing events; tapping any block opens its event card. The Now marker is one dot at the left end and one 2 px line across all lanes, with no dot per lane. The `Now` label and each hour label are centred vertically on the line they name. A block in a column under 44 px wide keeps its place and a tap opens the event card. The all-day row sits above the hours. The Now line and its label cross every lane. An event for the whole family is one block across every lane, at its time (`7:00 pm Family dinner`), and an event for some people spans just those lanes; there is no footer banner. The list shows events in time order: time on the left, the title, then a chip with each person's name in their colour, a `Whole family` chip for household events, a Now line and the next event tinted. Each row shows the full time range (`2:00 - 3:00 pm`) and no clash text; clashes are drawn only in the timeline. Drafts: `U6/widget-schedule-sizes` (S next event, M timeline, L timeline with lanes, the plain list view, and the empty, loading and error states). Reminders replaces Due today and follows Apple Reminders: round tick circles, the time under the title, overdue in the warning colour and first, as text only with no icon. S is the count due with the next reminder (`3 due`, `1 overdue`). M lists the due items, each with its time; L groups them Overdue, Today and Later today, with `Add a reminder` and a filter (All, Today, Scheduled or a named list) beside the title. Ticking completes a reminder and shows `Reminder completed` with Undo for a few seconds. A reminder belongs to one person or to the household. The person chip shows only on household reminders and on the family view; a person's own list shows no chips. On a shared tablet the family view shows household reminders and a person's view shows theirs first. The tick circle is at least 44 px to touch with the visible circle inside it. List checkboxes follow the same rule: the visible box is at most 32 px and sits fully inside its row with room for the focus ring, and the 44 px tap area extends beyond it. Draft: `U6/widget-reminders-sizes`. On the default Today page the month calendar sits at the left, 6 × 12, with Reminders (L) and Groceries in the right half. Drafts: `U6/widget-month-calendar-sizes` for every size and state, `U6/widget-month-calendar-day-view` for the day view flow |
| U6 today, earlier single-column drafts (`U6/redesign-*`) | Agenda, then the Groceries panel below it, one column at every width. `tablet.png` is the hand tablet: the week strip and all but two list rows drop so the screen fits. `wall.png` is the wall tier: the agenda fills the screen and there is no Groceries panel. The rail shows Today, Calendar, Lists and Family |
| U6 week | One column at every width: each day is one row, its events stack vertically at full row width, never two cards side by side. Where the rows do not fit (touch tablet, wall), the later events of a day drop and the day shows `+N`. `week-tablet.png` is the hand tablet, `week-wall.png` the wall tier |
