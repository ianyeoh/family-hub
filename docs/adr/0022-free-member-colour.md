# 0022. Let each member pick any colour

Status: proposed
Date: 2026-12-31
Decided by: the repository owner

## Context

#21 gave members one of eight preset colours (`MEMBER_COLOURS`), each with a light and a dark token and a shape. Households want colours of their own choosing. A free colour must still be readable on both themes and must not be the only cue for a member (WCAG 2.2 SC 1.4.1 and 1.4.11).

## Options

| Option | For | Against |
|---|---|---|
| Keep the eight presets | Tested tokens, colour-blind checked | No personal choice, nine or more people share colours |
| Free colour, store as picked | Any colour | Pale or very dark colours vanish on one theme |
| Free colour, adjusted for contrast, initial or photo as the second cue | Any hue, always 3:1 on both themes, one stored value | Runtime token maths, two close colours are possible |

## Decision

Members pick any colour with a free picker. The picker adjusts lightness until the colour has 3:1 on the card surface and page background in both themes, and the adjusted `#rrggbb` is stored. A colour within CIEDE2000 10 of another member's shows a warning and is still allowed. Members have no shape: colour always shows with the avatar (photo or initial) and, where there is room, the name. Rules are in CONTRACTS section 4.2.

`MEMBER_COLOURS`, the `--member-<name>` tokens, `.m-<name>` classes, `resolveMemberColour` and the `MemberBadge` shape badge are removed. The default colour comes from `suggestMemberColour`, which picks the hue farthest from the existing members.

## Consequences

- Soft, ink and touch fill are computed by `memberTokens` in `core`, tested with fixed vectors and random colours.
- Two members can have near colours. The warning, the initial and the name keep them apart.
- Stored preset colours stay valid when they pass. The ones that fail on dark are adjusted on the next save.
- Revisit if family testing shows close colours confuse people on the wall.
