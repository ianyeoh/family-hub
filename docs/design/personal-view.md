# Personal view

A Personal device is a member's own phone or tablet. It is signed in as that member, so it has no picker and no family view at rest. Drafts are in `design/screens/U25/`, at 390 px and 1180 px, light theme.

Every part below says what the person gets and whether it is personalised. Personalise only where the person gains clearly. Shared things stay the same for everyone.

## Today

Default widgets, in phone order: Next up, Reminders, My day, Assigned to me, Month calendar, Weather, Groceries. The layout belongs to the device and is edited as in `design/widget-resize.md`.

| Widget | Personalised | Mine | Everyone |
|---|---|---|---|
| Next up | Yes | The member's next event | The household's next event |
| Reminders | Yes | The member's reminders | Member and household reminders, person chip on each |
| My day | Yes | One lane, the member's events and family events | One lane per member, as the Schedule timeline |
| Assigned to me | Yes | Items assigned to the member | Items assigned to anyone |
| Month calendar | Yes | The member's events and family events | All events |
| Weather | No | Same | Same |
| Groceries | No | Same | Same |

- One Mine and Everyone switch sits at the top right of Today and starts on Mine at every open. It is not saved. It is shown only when the layout holds a widget that is personalised. A family-only layout has no switch.
- Next up shows the time large, the title, `In 2 h 19 min` and the place. Weather shows the temperature, the condition, the high and low and four hourly values. It is hidden until a location is set. My day is a timeline from 8 am to 9 pm with the now line and overlapping events side by side.
- A private event of the member shows its title with a lock in My day and the Calendar. It is the member's own detail and is never shown to anyone else.
- The header holds the date and the switch. It has no member chip and no Back to family, because the device is always the member's.

## Screens that change

| Screen | Change |
|---|---|
| Calendar | Own calendars and Whole family are on. Other members are off. A Calendars button with a count opens the Apple Calendar style list: Mine, then Family, a tick per calendar, Show all, Done. Toggles are saved on the device |
| Lists | A For me group comes first: Assigned to me and My reminders, each with a count. Family lists follow |
| My reminders | Back link to Lists, filter All, Today, Scheduled, groups Overdue, Today, Later today. A household reminder carries a Whole family tag |
| Settings | Finish setup (only while steps were skipped), then You: My profile, Notifications, Calendars, PIN. Then This device, Family (adults), Sign out |
| My profile | Photo, name, colour, time zone, weather location, PIN, sign-in method |
| Notifications | Alerts on this phone, what to tell me about, quiet hours, a default alert per calendar, missed reminders |
| This device | Mode, device name, Lock after, Copy layout from, Reset layout, Hand over to family view, Reset this device |

## Notifications

- A member is alerted about their own reminders, items assigned to them, and changes to their events made by someone else. A morning summary is off by default.
- Each calendar has a default alert: Mine 10 minutes before, Whole family 1 hour before, other members none. All-day events alert at 9:00 am.
- Quiet hours are 10:00 pm to 7:00 am by default. Alerts in quiet hours are held and listed under Missed reminders. A child's default is 8:30 pm to 7:00 am.
- Quiet hours and alert defaults belong to the member and apply on every device. Whether this phone receives alerts is per device.

## Private events

The owner sees the title, place and notes of their private events on their own devices. Everyone else sees Busy with a lock. Handing over or locking the device removes the private details from memory until the member returns.

## First run

After sign-in the device asks Personal or Shared (U24). Personal then runs five steps with a step bar, each skippable except the profile: Your profile (photo, name, colour), Import your calendars, Notifications, Weather location, Set a PIN. A skipped step shows once under Finish setup in Settings and nowhere else. On day 2 the app opens on Today, Mine, from the local copy.

## Switching

| Case | Behaviour |
|---|---|
| Lend the phone | Hand over to family view shows the family view with a banner. Return to Ana asks for the PIN, or the sign-in when no PIN is set |
| Lock after | After the chosen idle time the device shows Return to Ana with no content behind it. Needs a PIN |
| Shared mode | Personal to Shared needs the member's PIN or password, as in `design/screens/U24/` |
| Sign out | Clears the local copy. If list changes are waiting, the member may sync first or discard them |
| Offline | Today opens from the local copy. The switch works. Calendar is read only. Lists are writable. Weather shows its last value with its time |
| Another account | Sign out, then sign in. One member and one household are active per device |

## Children

A child with a sign-in uses the same Personal view with the child role: no Family entry, no household settings, no calendar connection, 56 px targets on a phone, Add event for their own events, and their own Today layout. Settings hold My profile, Notifications, PIN, Password, This device and Sign out.

## How it stays simple

- One active-member context provides the member, the role and the Mine or Everyone mode. No widget or screen reads the role.
- Each widget declares its `scope` and receives rows already scoped by `applyMemberScope`. A widget that declares nothing is shared.
- Handed over and locked are two phases of the same view session, not new screens or roles.
- Member data is one preferences item. Mine and Everyone, and the Calendars toggles, are not stored on the server.
