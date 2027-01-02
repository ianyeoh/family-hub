# Rich list items

Lists stay generic. Every item has a title and can carry optional standard fields. Each list chooses which fields it shows and how it groups and sorts. A Groceries list shows quantity, unit and category and groups by category. A Chores list shows assignee and due date. A Packing list shows quantity. A plain To-do shows none.

Every field is reachable through an MCP tool. The screens below are drafts for the hand-entry path. An agent sends the fields directly.

## Item fields

All fields are optional except `title`. A field is a single register in the item's Yjs map, so two people editing different fields of one item both keep their change. Two people editing the same field end on one value on every device.

| Field | Type | Limit | Shown as |
|---|---|---|---|
| `title` | string | 1 to 200 characters (`LIST_ITEM_TITLE_MAX_LENGTH`) | Row title |
| `notes` | string | 0 to 500 characters (`LIST_ITEM_NOTES_MAX_LENGTH`) | Note, second line of the row |
| `quantity` | number or null | above 0, at most 99,999, at most 3 decimals | Bold, right of the row |
| `unit` | string or null | 1 to 20 characters, free text | After the quantity |
| `category` | string or null | 1 to 40 characters | Group heading (aisle, section) |
| `assigneeId` | member id or null | `mem_` id format | Initial chip at the right |
| `dueDate` | `YYYY-MM-DD` or null | valid calendar date | Due line under the title |
| `url` | string or null | `http` or `https`, at most 2,000 characters | Link row in the item sheet |
| `price` | integer or null | minor units, 0 to 99,999,999 | Estimate for the line, summed in the total |
| `flagged` | boolean | | Flag icon, sorted first in its group |

A photo is not part of this design. It needs file storage and a size budget, and gets its own ADR when wanted.

Item JSON as the API and MCP return it:

```json
{
  "id": "itm_01J9Z6X7Q2M4N8R3T5V1W0AB2C",
  "title": "Oat milk",
  "done": false,
  "doneBy": null,
  "doneAt": null,
  "order": "a0",
  "notes": "Barista, no sugar",
  "quantity": 2,
  "unit": "L",
  "category": "Dairy and eggs",
  "assigneeId": null,
  "dueDate": null,
  "url": null,
  "price": 349,
  "flagged": false,
  "createdBy": "mem_01J9Z6X7Q2M4N8R3T5V1W0AB2D",
  "createdAt": "2027-01-02T09:10:00.000Z",
  "lastChangedBy": "mem_01J9Z6X7Q2M4N8R3T5V1W0AB2D",
  "lastChangedAt": "2027-01-02T09:10:00.000Z",
  "deleted": false,
  "deletedAt": null
}
```

## List settings

Settings belong to the list, not to the document. They live on the `LIST#` item and change over REST, so a change needs a connection.

```json
{
  "fields": ["quantity", "unit", "category", "notes"],
  "groupBy": "category",
  "sortBy": "manual",
  "categoryOrder": ["Produce", "Bakery", "Meat and fish", "Dairy and eggs", "Frozen", "Pantry", "Drinks", "Household"],
  "mergeDuplicates": true,
  "unitSuggestions": ["L", "mL", "kg", "g", "pack"]
}
```

- `fields` is any subset of `quantity`, `unit`, `category`, `notes`, `assigneeId`, `dueDate`, `url`, `price`, `flagged`. Turning a field off hides it. The stored values stay and return when the field is turned on.
- `groupBy` is `none`, `category`, `assigneeId` or `dueDate`. A group of `dueDate` reads Overdue, Today, This week, Later, No date.
- `sortBy` is `manual`, `title` or `dueDate`. Inside a group, a flagged item sorts first, then the chosen sort.
- `categoryOrder` orders the category groups. A category not in the list sorts after it by name. Items with no category sit in a last group named Other.
- `mergeDuplicates` is true only for the Groceries preset.
- Presets by list kind, applied once at creation: `todo` and `free` show no fields and group by none. `grocery` is the JSON above.
- Non-goal: a preset picker. A Chores or Packing list is a To-do list with fields turned on in List settings, or created by an agent with `fields`.

## Behaviours

- Quick add (hand entry only). `parseQuickAdd(text)` in `packages/core` reads a leading number (`3`, `1.5`, `1/2`), then an optional unit from the unit list, then an optional `of`. A trailing `x2` also sets the quantity. The rest is the title. The parser recognises any unit in the list's learned set plus its `unitSuggestions` and the built-in unit list, longest match first, singular and plural alike (`punnet` and `punnets`). After `punnet` has been used once on a list, `2 punnets strawberries` gives quantity 2, unit `punnets` and title Strawberries. The unit keeps the spelling the person typed. The parser runs only when the list shows Quantity. The preview shows the parsed fields as chips and a tap on a chip removes it and puts the text back into the title. An agent never goes through the parser.
- Merging duplicates. On a list with `mergeDuplicates`, adding an item whose normalised title (trimmed, lower case, single spaces) equals an open item's, with the same unit or no unit on either, adds the quantities on the open item. A missing quantity counts as 1 when the other item has one. If neither has a quantity, nothing is added and the existing item is returned. Different units stay two rows. Shortcut: two devices adding the same item at once leave two rows, and a quantity added on both ends as the later value. A periodic merge is not built. Revisit if households report it.
- Units. Free text, no conversion between units. Each list keeps a learned set of units: every unit on its items that are open, checked or cleared within the last 90 days, most used first. Units that differ only in case count as one and keep the most used spelling. `learnedUnits(items)` in `packages/core` derives the set from the document like Recent, with no table. The item sheet shows up to 5 chips: learned units first, then `unitSuggestions`, with no duplicates (case-insensitive). The field also accepts any text.
- Category. The category of a new item is, in order: the value given, the category of the most recent item with the same normalised title in this list (open, checked or cleared), else empty. A built-in word list is not part of this design. An agent sets the category itself.
- Suggestions. With the add field focused, Recent lists up to 8 titles from items checked or cleared in the last 90 days, most often first, not already open. A tap adds the item with its last quantity, unit and category. Typing filters by prefix.
- Checked items. A checked item moves to the Checked group at the bottom, collapsed, with a count. Unchecking returns it to its place. Clear checked marks every checked item deleted and shows an undo for 10 seconds. Cleared items stay 90 days so Recent works, then the compaction job removes them.
- Sharing and assigning. Every member sees every item. Any member sets any field, including the assignee. The assignee menu lists the household's members. An assignee who was removed shows as a neutral chip with no initial.
- Totals. The subtitle reads `8 items`. When Price is on and at least one open item has a price it reads `8 items, $23.50`. The total is the sum of the prices of open items and is not multiplied by the quantity. The currency is the household currency.
- Offline. Item edits of every field work offline and merge per field. List settings need a connection. A device uses the settings it last saw.

## Non-goals

- Units conversion, recipes, stores and per-store prices, barcode scan, multiple currencies in one list.
- A learned word list shared across households.
- Subtasks, repeating items and list templates.
- Photos.
- Per-field permissions. Any member edits any field.
- Moving an item between lists.

## MCP tools

All tools call the same routes and document updates as the app, with the member's own identity. The API enforces access, and both roles, Admin and Member, may use every tool below. The tools return `VALIDATION_FAILED` with the list's enabled fields when a call sets a field the list does not show.

| Tool | Scope | What it does |
|---|---|---|
| `add_list_items` | write | Adds up to 50 items. Each item is an object with `title` and any field. Returns each item with `merged` when it was added to an existing one |
| `update_list_item` | write | Changes any field of one item. `null` clears a field |
| `check_list_items` | write | Checks or unchecks up to 50 items by id, with `done` true or false |
| `clear_checked_items` | write | Clears every checked item of a list and returns the count |
| `get_list_items` | read | Returns items in display order with the list settings, group headings, counts and the estimated total. Filters: `checked`, `assigneeId`, `category`, `dueBefore`. Paged at 100 |
| `search_list_items` | read | Finds items by text in the title and note across the household's lists, with the same filters |
| `set_list_fields` | write | Sets `fields`, `groupBy`, `sortBy`, `categoryOrder`, `mergeDuplicates` and `unitSuggestions` of a list. Fields not named stay as they are |
| `create_list` | write | Takes optional `fields` and `groupBy` |

An agent asked to add three apples to the grocery list calls `add_list_items` with `{ listId, items: [{ title: "Apples", quantity: 3 }] }`. An agent asked what is on the list calls `get_list_items`.

## Screens

Drafts are in `docs/design/screens/U12/` and use the prefix `rich-`. Each has `-phone` and `-tablet` PNGs with a matching `.html`. The Groceries list also has `-desktop`. The widget is one file.

| Draft | Shows |
|---|---|
| `rich-groceries` | Groceries list, quantity on the right, grouped by category, Checked group |
| `rich-menu` | List options menu with List settings |
| `rich-add` | Add row with `3 apples` parsed into Quantity and Category chips |
| `rich-suggest` | Add row focused with Recent items |
| `rich-item` | Edit item sheet for a Groceries item: Title, Quantity, Unit (learned chips), Category, Note, Delete item row, Save |
| `rich-item-add` | New item sheet for Groceries: the same fields empty, no Delete item, Add item |
| `rich-item-delete` | Delete item confirm: Delete Oat milk?, Cancel and Delete |
| `rich-item-chores` | Edit item sheet for a Chores item: Title, Assignee, Due date with Remove, Note, Delete item row, Save |
| `rich-item-chores-add` | New item sheet for Chores, no Delete item |
| `rich-item-options` | Comparison of the two Delete placements: a row at the bottom (chosen) and a header menu (`rich-item-option-menu`, not used) |
| `rich-chores` | Chores list grouped by due date, assignee chip and due line |
| `rich-settings` | List settings: fields on and off, group by, sort, checked items |
| `rich-empty`, `rich-error` | Empty and error states of a list |
| `rich-widget-groceries` | Groceries widget at S, M and L with the same data |

Layout follows `layout.md`: one column, full-width fields with the label above, no two fields side by side. The item sheet is a bottom sheet on a phone and a centred dialog on a tablet. The header holds the title (`Edit item` or `New item`) and a close button (X). That is the only way to close besides Escape and a tap on the scrim, so the sheet has no Cancel button. Save is the only primary action: full width at the bottom on a phone, bottom right on a tablet. An edit sheet ends with a Delete item section above Save: a full-width row on a sunk background with centred text in the destructive colour, no icon, after a larger gap than the one between fields. A new item sheet has no Delete item row and its primary action reads Add item. Tapping Delete item replaces the sheet content with `Delete <title>?`, Cancel and Delete. A confirm never opens over the sheet; it takes its place. On a tablet the dialog sets the control height to 48 px so the whole sheet fits at 820 px high.

Delete placement was compared against a More menu in the header (`rich-item-options`). The row wins: it follows Delete event at the end of the event detail, is visible without a tap, and the destructive action stays out of the header beside Close, where a mis-tap would open it.
