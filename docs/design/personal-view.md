# Personal view

A Personal device is a member's own phone or tablet. It is signed in as that member, so it has no picker and no family view at rest. Drafts are in `design/screens/U25/`, at 390 px and 1180 px, light theme. Two roles exist: Admin and Member.

Every part below says what the person gets and whether it is personalised. Personalise only where the person gains clearly. Shared things stay the same for everyone.

## Today

Today shows one view at a time. A view is a named layout with an owner scope. The first build has two built-in views.

| View | Owner | Who opens it | Who edits it | Widget scope |
|---|---|---|---|---|
| Everyone | The household | Every member | Every member. The edit saves for the household | Household |
| Mine | The member | Only that member | Only that member. It never changes Everyone | Member |

- The Mine and Everyone switch sits at the top right of Today. It loads the matching view and sends its widget scope to every widget. It is the only control that changes the view.
- A shared device opens on Everyone. After a member picks themself (and enters the PIN or password, when one is set) it opens on Mine. Idle return goes back to Everyone. A Personal device opens on Mine, and Everyone is one tap away. The chosen view is not saved.
- Edit mode names the view it edits in the eyebrow, `Editing Mine` or `Editing Everyone`. The switch stays visible and is disabled until Done. Reset layout, Add widget and every size, move and remove act on that view only. Copy layout from applies to Mine.
- Drafts: `design/screens/U25/today-edit-mine` and `today-edit-everyone`, at 390 px and 1180 px.

### Widget scope

A widget declares one strategy. It receives the scope of the open view and nothing else. No screen and no widget reads a view name or a role.

| Strategy | What the widget does |
|---|---|
| `none` | Ignores the scope and looks the same in every view |
| `filter-member` | Receives rows already filtered to the member for a member scope, and all rows with a person chip for a household scope |
| `own-variant` | Draws a different layout for each scope |

| Widget | Strategy | Member scope (Mine) | Household scope (Everyone) |
|---|---|---|---|
| Next up | `filter-member` | The member's next event | The household's next event |
| Reminders | `filter-member` | The member's reminders | Member and household reminders, person chip on each |
| Assigned to me | `filter-member` | Items assigned to the member | Items assigned to anyone |
| Month calendar | `filter-member` | The member's events and family events | All events |
| My day | `own-variant` | One lane, the member's events and family events | One lane per member, as Schedule |
| Schedule | `own-variant` | One lane, the member's events and family events | One lane per member |
| Weather | `none` | Same | Same |
| Groceries and other lists | `none` | Same | Same |
| Clock, Countdowns, Notes | `none` | Same | Same |

- The switch is shown only when some view holds a widget that is not `none`. A layout of `none` widgets has no visible difference between views, and the switch still changes the layout.
- Next up shows the time large, the title, `In 2 h 19 min` and the place. Weather shows the temperature, the condition, the high and low and four hourly values. It is hidden until a location is set. My day is a timeline from 8 am to 9 pm with the now line and overlapping events side by side.
- A private event of the member shows its title with a lock in My day and the Calendar. It is the member's own detail and is never shown to anyone else.
- The header holds the date and the switch. It has no member chip and no Back to family, because the device is always the member's.

### Default widgets

Mine, in phone order: Next up, Reminders, My day, Assigned to me, Month calendar, Weather, Groceries. Everyone: Month calendar, Reminders, Schedule, Groceries. Sizes and editing follow `design/widget-resize.md`.

### Views

A view record holds `id`, `name`, `owner` (household or member), `layout` and `scope` (the widget scope sent to widgets, taken from the owner: household or member). Built-in views are Everyone (household) and Mine (member, the default for that member). A built-in view cannot be deleted.

| Record | Key | Fields |
|---|---|---|
| View | `HH#<hh>` / `VIEW#<viewId>` | `name`, `owner`, `builtIn` (`everyone`, `mine` or none), `order`, `scope`, `updatedAt` |
| Household layout | `HH#<hh>` / `LAYOUT#<viewId>` | `schemaVersion`, `widgets`, `updatedAt` |
| Member layout | `HH#<hh>` / `LAYOUT#<viewId>#<deviceId>` | `schemaVersion`, `widgets`, `updatedAt` |

- Everyone has one layout for the household. Mine has one layout per device of the member, so a phone and a tablet can differ. A device with no stored Mine layout shows the defaults until the member copies one.
- Built-in views are never stored until first edited. A read with no record returns the built-in view and the default layout.
- Read: any member reads Everyone and the household's shared views. Only the owner reads a member view or its layouts. Another member, an admin included, gets 404.
- Write: any member writes the household layout and household views. Only the owner writes a member view or its layouts. The API checks the role and the owner from the verified session. Ids in the path or body are never trusted.
- First build: the two built-ins only, and the switch. Adding, renaming, reordering, duplicating and deleting views come later and need no change to widgets (see Custom views).

### Custom views (later)

A member can add, rename, reorder, duplicate and delete their own extra views, for example Work or Weekend. A household can add extra shared views. Each uses the same view record and the same scope rule, so no widget changes. When a member has more than two views the switch becomes a view picker: a dropdown with the views and an Add view row. Draft: `design/screens/U25/today-view-picker-future`. It is not part of the first build.

## Screens that change

| Screen | Change |
|---|---|
| Calendar | Own calendars and Whole family are on. Other members are off. A Calendars button with a count opens the Apple Calendar style list: Mine, then Family, a tick per calendar, Show all, Done. Toggles are saved on the device |
| Lists | A For me group comes first: Assigned to me and My reminders, each with a count. Family lists follow |
| My reminders | Back link to Lists, filter All, Today, Scheduled, groups Overdue, Today, Later today. A household reminder carries a Whole family tag |
| Settings | Finish setup (only while steps were skipped), then You: My profile, Notifications, Calendars, Protect my view. Then This device, Family (admins), Sign out |
| My profile | Photo, name, colour, time zone, weather location, Protect my view, sign-in method |
| Protect my view | None, PIN or Password. One secret, optional, for that member only. Draft `design/screens/U25/protect-view` |
| Notifications | Alerts on this phone, what to tell me about, quiet hours, a default alert per calendar, missed reminders |
| This device | Mode, device name, Lock after, Copy layout from (applies to Mine), Reset layout (resets the open view), Hand over to family view, Reset this device |

## Notifications

- A member is alerted about their own reminders, items assigned to them, and changes to their events made by someone else. A morning summary is off by default.
- Each calendar has a default alert: Mine 10 minutes before, Whole family 1 hour before, other members none. All-day events alert at 9:00 am.
- Quiet hours are 10:00 pm to 7:00 am by default. Alerts in quiet hours are held and listed under Missed reminders. 
- Quiet hours and alert defaults belong to the member and apply on every device. Whether this phone receives alerts is per device.

## Private events

The owner sees the title, place and notes of their private events on their own devices. Everyone else sees Busy with a lock. Handing over or locking the device removes the private details from memory until the member returns.

## First run

After sign-in the device runs six steps with a step bar. Only the profile is required. Every other step can be skipped. A skipped step shows once under Finish setup in Settings and nowhere else.

1. Device mode: Personal or Shared (`design/screens/U24/`).
2. Your profile: photo, name, colour.
3. Import your calendars.
4. Notifications.
5. Weather location. The device location is used when allowed and the town is set from it. When it is not allowed, a town search sets it. It is set once and changed in My profile. Drafts `first-run-location` and `first-run-location-search`.
6. Protect your view: None, PIN or Password. It guards only that member's Mine view on shared devices. Draft `first-run-protect`.

On day 2 the app opens on Today, Mine, from the local copy.

## Protect my view

- A PIN (4 to 6 digits) or a password is optional for every member. It protects only that member's Mine view on shared devices. It does not protect Everyone. Lock after and Return use it on a Personal device.
- On a shared device, picking a member who has a PIN or a password asks for it before Mine opens. A wrong entry shows `Wrong PIN` or `Wrong password` and keeps the member on the gate. Drafts `handed-over-pin`, `handed-over-pin-wrong`, `handed-over-password` and `handed-over-password-wrong`.
- Protect my view in Settings changes between None, PIN and Password. Setting a new one replaces the old one.

## Switching

| Case | Behaviour |
|---|---|
| Lend the phone | Hand over to family view shows the family view with a banner. Return to Ana asks for the PIN or password, or the sign-in when none is set |
| Lock after | After the chosen idle time the device shows Return to Ana with no content behind it. Needs a PIN or password |
| Shared mode | Personal to Shared needs the member's PIN or password when one is set, as in `design/screens/U24/` |
| Sign out | Clears the local copy. If list changes are waiting, the member may sync first or discard them |
| Offline | Today opens from the local copy. The switch works. Calendar is read only. Lists are writable. Weather shows its last value with its time |
| Another account | Sign out, then sign in. One member and one household are active per device |

## How it stays simple

- One active-member context provides the member, the role and the open view. No widget or screen reads the role or a view name.
- Each widget declares its strategy (`none`, `filter-member` or `own-variant`) and receives rows already scoped by `applyViewScope` from the open view's scope. A widget that declares nothing is `none`.
- Handed over and locked are two phases of the same view session, not new screens or roles.
- Views are one feature. Everyone and Mine are records like any later view, with no special case in a widget or a route.
- Member data is one preferences item. The open view and the Calendars toggles are not stored on the server.
