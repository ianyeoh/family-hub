# Today widgets: drag to size

Drafts: `screens/U6/widget-<type>-resize.png` for schedule, reminders, list, member-day, countdowns, notes, clock and month-calendar. Each strip shows the drag from small to large and marks where the layout changes.

## Resize

- In edit mode every widget has a corner grip on its bottom right: two short diagonal lines in a 44 px square hit area. Edges that help (right, bottom) also resize.
- Dragging resizes in whole grid cells (12, 8 or 4 columns, rows of the row unit). A soft outline in the accent colour shows the size the widget will take and snaps to the grid. A small hint below the outline shows the size in cells (`6 × 6`) during the drag only. The layout switches between S, M and L by itself as the size crosses the breakpoints below, as Apple widgets do.
- There is no size picker and no S, M or L control anywhere.
- Keyboard: each widget is focusable in edit mode and named `<widget>. Arrow keys move, Shift and arrow keys resize`. Arrow keys move it by one cell, Shift with an arrow key changes the size by one cell (Right and Left columns, Down and Up rows), Escape cancels, Enter confirms. A live region announces `Moved to row 2, column 7` or `5 columns by 4 rows, medium`. The remove badge is a button named `Remove <widget>`.

- Edit mode shows each widget's real content at full strength, as in iPadOS widget editing. There is no control strip and no size selector. Remove is a 24 px dark circle with a white minus on the top left corner, inside a 44 px hit area. Resize is a corner grip of two short diagonal lines on the bottom right, inside a 44 px hit area. Move is the whole widget: long press on touch, or press and drag with a mouse. The widget lifts with a shadow while it moves. The widget title stays one line with no control on it. The bottom bar (Reset layout, Add widget, Done) sits below the last widget and never overlaps one. Drafts: `screens/U6/widgets-edit-tablet.png` and `widgets-edit-phone.png`. Edit mode belongs to one view. The eyebrow reads `Editing Mine` or `Editing Everyone`; the Mine and Everyone switch is hidden until Done, and every change, Reset layout and Add widget act on that view only. Drafts: `screens/U25/today-edit-mine-*.png` (Weather lifted in a move, Reminders in a resize with the snap outline and size hint) and `today-edit-everyone-*.png`.

## Size classes

- Each widget declares a minimum and a maximum in cells and the breakpoints of its layouts, by cells and not by the viewport.
- One shared size-class helper reads the widget's own container size in cells and returns `S`, `M`, `L` or `XL`. It is a container query on the widget box, so one mechanism serves every widget. A widget supplies only its layouts.
- Default breakpoints on tablet and desktop: `S` below 5 columns, `M` from 5 columns and below 7 rows, `L` from 5 columns and 7 rows. Schedule declares `M` from 4 columns and 17 rows and `L` from 12 columns and 17 rows, and Month calendar declares its own (`L` from 10 columns and 14 rows).
- The layouts keep one content order. A size change adds or removes parts and never reorders the parts that stay.

## Conflicts and limits

- A resize that would overlap another widget pushes the widgets below it down. Nothing overlaps. Widgets move back up when the space frees, unless moved by hand.
- The minimum is 2 columns and 3 rows at 4 columns, else 3 columns and 4 rows. The maximum is the grid width and 18 rows. Schedule and Month calendar declare larger minimums.
- A drag past the minimum or maximum stops at the limit.
- Phone: one column, the width is fixed. The grip stays on the bottom right corner and only the height changes, in steps of 4, 6 and 8 rows (16 for Month calendar), which give the S, M and L layouts. S widgets pair in rows of two.

## Acceptance criteria

1. Dragging the corner grip resizes the widget in whole cells with a live outline that snaps to the grid.
2. The grip and the remove badge each have a hit area of at least 44 px. A focused widget shows a focus ring.
3. With a widget focused, each arrow key moves it by one cell and each Shift and arrow key changes its size by one cell, and the result is announced.
4. The layout switches when the widget crosses a breakpoint, during the drag, with no jump in content order.
5. The size class depends on the widget's cell size and not on the viewport width.
6. All widgets use one size-class helper and supply only their layouts.
7. A resize that would overlap pushes the widgets below down, and no two widgets overlap at any moment.
8. Dragging below the minimum or above the maximum stops at the limit.
9. On a phone the width stays full and the height steps by drag only. No S, M or L control exists in edit mode at any width.
10. The size is saved and restored per device and per household layout.
11. Month titles show the month name only and the year only when it is not the current year.
12. The month name sits in the header above the weekday row, between previous and next month arrows, and Today is a separate button that is not between the arrows. The widget shows one month in a fixed grid of 6 week rows, with no scrolling; faded days of the neighbouring months fill the first and last rows, and a swipe changes the month on touch.
13. The selected day reads `Wed 30 Dec`, with no year in the current year.
14. A Schedule lane header is avatar and name with no rule under it.
15. Tapping the month title opens the Calendar screen, and the month widget has no Open in Calendar row.
16. A month day bar shows every event as a segment, spans the cell, and has no `+N`. Segments shrink from 6 px to 3 px together, then the shortest adjacent same-person segments merge.
17. Today shows no `Last updated` stamp while synced. Offline or unsynced it shows an `Offline` or `Not synced` chip with `Last updated <relative time>`.
18. Reminders: tick circles are round and at least 44 px to touch, overdue items are first and in the warning colour as text only, with no icon on the Overdue heading, and completing a reminder shows Undo.
19. Reminders L groups Overdue, Today and Later today, offers quick add and a list filter, and shows a person chip only on household reminders.
20. There is no Next up and no People widget in the picker, the default layouts or any draft.
21. Schedule S shows the next event with time, title, `In <duration>` and person.
22. A Schedule lane header shows avatar, name and `Free until <time>` or `Busy until <time>`. Tapping it filters Schedule to that person.
23. The Schedule timeline covers 8 am to 9 pm at M and L with no scrolling, at least 48 px per hour. The all-day row sits above the hours.
24. A whole-family event is one block across all lanes at its time, and an event for some people spans only those lanes. There is no footer banner at any size.
25. The Schedule plain list view shows time range, title, a person chip with name in the person colour, a `Whole family` chip for household events, a Now line and the next event tinted. It has no clash text.
26. Events that clash in the timeline sit side by side in equal-width columns inside the person's lane, and every person lane keeps the same width. When a block would be under 64 px wide, the lane shows 2 blocks and a `+1` block that opens the clash list. Blocks are sized by duration and coloured by person. A whole-family or all-day event keeps a full-width block. A block in a column under 44 px wide opens the event card on tap.
27. A list checkbox shows its full border and a visible focus ring, its box is at most 32 px, and its tap area is at least 44 px.
28. Person chips drop to a wrapped title on a container narrower than 360 px and never truncate the time.
29. A count beside a list states the full number, and the list shows every row it counts: rows that do not fit scroll inside the widget, a cut-off row and a fade at the bottom edge show more below, and nothing is dropped silently. The resize handle in edit mode sits below the preview and never covers a row.
30. The Overdue heading is red text with no icon. An empty list widget shows `No items` above the same `Add an item` row used at M and L: plus icon and label left-aligned, pill radius.
31. Loading, empty and error states keep the same header and padding as the loaded widget. The error state uses the approved Lists pattern: a cloud-off icon (hidden at S), `Could not load <thing>`, `Check your connection.` and a primary `Try again` button with a sync icon.
32. A person chip in a row puts the avatar in a fixed-width column on the right, so avatars in one widget share one vertical line at every size.
33. In edit mode a widget shows a dark minus badge on its top left corner and a diagonal grip on its bottom right, and no other control. Its title stays on one line.
34. Moving a widget lifts it with a shadow. Resizing shows a snap outline and a size hint in cells, which hides when the drag ends.
35. The Schedule filter bar, popover and sheet show people and calendar groups, multi-select, a `Clear filters` action and an active-filter count on the S and phone button; filters are per view and per session.
36. The Schedule list groups by day, shows a Now marker and a tinted next event, and keeps avatars in one fixed column.
37. Tapping `+1` opens the clash list as a popover on tablet and a bottom sheet on a phone, each with one close X.

## Schedule filters, list view and clash list

Drafts: `screens/U6/widget-schedule-filters.png` (tablet), `widget-schedule-filters-phone.png` and `widget-schedule-clash.png`.

- The header holds the eyebrow, the List and Timeline switch and a Filter button. At M and L on tablet and desktop, Filter opens a compact bar under the header: people chips (All, then one chip per member with a small avatar) and, after a thin divider, calendar chips with a colour dot (Work, School, Family, Health in the fixture; the real list is the household's calendars). Chips are multi-select. All clears the people group. `Clear filters` shows at the end of the bar only while a filter is on.
- At S and on a phone there is no bar. Filter is an icon button that carries the number of active filters, and it opens a popover on tablet or a bottom sheet on a phone with the same two groups as checkbox rows. The popover and the sheet have one close X, a live count of matching events and `Clear filters`. Changes apply at once, so there is no Save or Cancel.
- People and calendars combine: an event shows when its person is selected (or no person is) and its calendar is selected (or no calendar is). A whole-family event matches any person filter.
- Filters belong to the open view (Mine or Everyone) and last for the session on that device. They are not saved to the server. The widget scope still applies first: Mine never shows another member's events.
- At L the timeline shows one equal-width lane per selected person.
- No filter result: `No events match`, `Try fewer filters.` and a `Clear filters` button. S shows the heading and the button only.
- A `Hide declined` toggle is left out: events carry no reply state yet. Private events already show as Busy to others.
- List view: grouped by day (`Today Wed 30 Dec`, `Tomorrow Thu 31 Dec`). A count row stands for the events that already ended today. All-day events sit at the top of their day. A `Now` marker with a dot sits before the next event, and the next event is tinted in its person colour. Each row has the start time in bold, the end time below it, the title, a location line when there is one, and on the right a fixed-width column with the avatar and name (avatar only on a phone), so avatars line up. Whole-family events show the family icon and `Family`. Overlapping events show their time range only, with no clash text. At L the list shows Today and Tomorrow side by side.
- Clash list: tapping `+1` in a narrow lane opens the clashing events of that person, with the heading `<name> · <start> - <end>`. It is a popover on tablet and desktop and a bottom sheet on a phone, with one close X. Each row opens the event card.
