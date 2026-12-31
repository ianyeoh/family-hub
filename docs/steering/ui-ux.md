---
mode: match
globs: ["apps/web/**", "packages/ui/**", "e2e/**"]
description: Screenshot gate, layout, type, touch, colour, motion, states
---

# UI and UX

First users: a wall tablet read from about 2 m, phones, and desktop. Add a rule here each time the repository owner finds a UI problem that could come back.

## Screenshot gate

Any new or changed UI is drafted as screenshots and approved by the repository owner before it is built.

1. Write a static HTML and CSS mock with fake data, the real tokens and the real theme.
2. Render it with a headless browser after fonts and the main heading are ready. Never shoot early.
3. Sizes: desktop 1280x800, phone 390x844, tablet landscape 1180x820. Check the tablet at 1024x768 too.
4. Save to `docs/ui-drafts/<change>/` as `desktop.png`, `phone.png`, `tablet.png`. For a change to an existing screen, add `before-*.png`.
5. Draft every state: empty, loading, error, offline or stale. Draft dark and light when colour changes.
6. Show the repository owner the images with one line per screen. Build only after the owner says agreed. Record `UI agreed: <date>` in the issue.
7. After building, screenshot the real app at the same sizes and compare with the drafts. A visible difference is fixed or explained to the repository owner.
8. Draft data is fake. Never use a real family's names or events.

## Principles

- One primary action per screen, visibly the main one.
- Show detail inline. Never open a modal from a modal.
- Reuse a shared component from `packages/ui` before making a new one.
- Never use colour alone to carry meaning. Add an icon or text.
- A UI bug on a screen you touch is fixed in the same change, test first.
- Judge layout in a real rendered browser, not from code.
- UI text is plain, friendly and professional: "Sign-in failed", "could not". No slang, no emoji. Text rules: `ui-copy.md`.

## Layout and type

- Design phone first, then widen. No horizontal scroll from 320 to 1280 px wide.
- Spacing scale is 4, 8, 12, 16, 24, 32 px. Nothing else.
- Edge padding: 16 px on phone, 24 px on tablet and wall.
- Keep a 24 px safe margin on wall displays.
- Wall and tablet show the whole day and the week with no scrolling in landscape, and survive rotation.
- Long names truncate with an ellipsis and a full-text tooltip. Test with the longest realistic name and 20 events in a day.
- One font family, at most 5 type sizes, all tokens, sized in rem. Body is 16 px or more on phone and desktop, 20 px or more on tablet. Event titles are 24 px or more on tablet.
- Line height 1.4 to 1.6 for body, 1.2 to 1.3 for headings. Headings use sentence case.

## Touch and distance

- Tap targets are 44x44 px or more, and 56x56 px or more on tablet. Keep 8 px between targets.
- Today's events, who and when show without any tap.
- No hover-only action. No gesture without a visible button.
- Delete needs a confirm step or an undo, and sits away from the primary action.
- Wall display never goes to a black screen: it dims and shows a clock.
- Tablet key text has 7:1 contrast.

## Colour

- All colours are tokens. No hex in components. The one exception is a sign-in provider's own mark and button colours, which follow that provider's branding rules.
- Light and dark themes. Follow `prefers-color-scheme`, with a manual override. The wall dims at night.
- Text contrast 4.5:1, large text and icons 3:1, in both themes. Dark theme uses dark grey and off-white, never pure black on pure white.
- Danger colour appears on an icon or a thin accent, never on a paragraph.
- Each member has one free colour (`Profile.colour`, CONTRACTS section 4.2), an avatar (photo when set, else the initial) and a name. Members have no shape. The stored colour is the ring and name colour on every screen. On touch devices the avatar fill may be lightened or darkened to reach 7:1 for the initial. Family-wide items use a neutral token.
- A member colour has 3:1 contrast against `--surface` and `--bg` in light and dark (WCAG 2.2 SC 1.4.11). The picker adjusts lightness until it does and shows the adjusted value. Never store an unadjusted colour.
- Initial text on a member colour is black or white, whichever has the higher contrast. Elsewhere it reaches 4.5:1 on the stored colour. On tablet and wall the fill lightness moves until the initial reaches 7:1, and the ring keeps the stored colour.
- Drafts and components set member colours only through the `--m`, `--m-soft`, `--m-ink`, `--m-on` and `--m-fill` variables from `memberTokens`, never as a hex in markup or CSS.
- A colour within CIEDE2000 10 of another member's shows a one-line warning. It is still allowed.
- Colour never marks a member alone (WCAG 2.2 SC 1.4.1). Chips and dots show the initial in the member colour, or the photo where there is room, and the name where there is room.
- The member colour picker has a saturation and brightness area, a hue slider and a hex field. The area is a 2D slider: arrow keys move 1 %, Shift with an arrow moves 10 %. The hue slider is a native range input. Pointer events cover mouse, pen and touch; the area sets `touch-action: none`.

## Form actions

Follows Material 3 (dialogs and full-screen forms: [m3.material.io/components/dialogs/guidelines](https://m3.material.io/components/dialogs/guidelines)) and the Apple Human Interface Guidelines (buttons: [developer.apple.com/design/human-interface-guidelines/buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)): the primary action sits at the trailing end, after the secondary actions.

- Tablet and desktop (700 px wide and up): the actions row sits at the bottom of the form, aligned right. The primary button is last, on the right. Secondary actions (Cancel) sit to its left. A destructive action sits at the far left, away from the primary.
- Phone (under 700 px): the actions sit at the bottom of the form, full width, stacked. The primary is first, Cancel below it, a destructive action last.
- One primary per form. A pending primary shows a spinner and blocks a second submit.
- Applies to every form screen: create household (U2), add and edit person (U3), invite and join (U4), and any later form.

## Motion

- Honour `prefers-reduced-motion`: no animation, instant change.
- Size changes animate 150 to 250 ms, ease-out. Nothing moves for over 5 seconds unless the user started it. No flashing. No tickers or autoplay carousels on the wall.

## States

Every screen and list has all four, drafted and built:

- Empty: says what belongs here, offers the one action to add it.
- Loading: a spinner and one short label. A full-page load is a blank page with a centred spinner and one line.
- Error: sentence-case heading saying what happened, one line on what to do, detail in a muted callout or a "Details" disclosure, a primary "Try again", at most one quiet link. Never a bare red sentence.
- Offline or stale: keep showing the last data with "Offline" or "Last updated <time>". On the wall, data older than 15 minutes gets a warning style.

More state rules:

- A failed save keeps the input and says so.
- A pending save disables double submit.
- Reconnect refreshes by itself.
- Browser Back never loses entered data or reopens a finished action.
