# Roles

A household has two roles: admin and member. The household creator is the first admin.

## What each role can do

| Area | Member | Admin |
|---|---|---|
| Calendar, events, reminders | Create, edit and delete any | Same |
| Lists | Create, edit and delete any | Same |
| Layouts | Edit own and shared layouts | Same |
| Own sign-in, profile, calendar connections, agent connection | Yes | Yes |
| Other members | See them | Remove, change role, make a sign-in, reset a password or PIN, remove a PIN |
| Invites | No | Create and revoke |
| Household settings, screens, export | No | Yes |
| Delete the household | No | Yes |

- Any admin grants or revokes admin for another member. At least one admin always remains: the API refuses to remove or demote the last admin with `LAST_ADMIN`.
- The API enforces roles. The MCP server adds no role logic and inherits them.
- A server that reads a stored role it does not know grants nothing and answers 403.
- No age is stored. No permission depends on age.

## Members with no sign-in

A member can be a profile with no sign-in: a name, a colour and a picture. An admin can turn it into a sign-in by giving it a username and a one-time password, with no email. The member sets a password at first sign-in.

## Protecting a member's view

One model for every member. A member may protect their own Mine view with a PIN, a password, or nothing. On a shared device, opening a member's Mine view asks for the PIN or password only when that member set one. A password needs a sign-in, so a profile with no sign-in can use a PIN or nothing. An admin can reset or remove any member's PIN or password.

Admin actions on a shared device (settings, sign out, unpair) ask an admin to confirm with their PIN, or with their password when they have no PIN.

## Aside, future

Biometric unlock (fingerprint or face) could be offered later. Support on shared devices is unknown. It is not planned and has no issue.
