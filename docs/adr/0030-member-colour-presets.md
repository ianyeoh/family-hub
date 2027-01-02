# 0030. Member colour presets

Status: proposed
Date: 2027-01-02
Decided by: the repository owner

## Context

The eight member colour presets held a red and a pink that were hard to tell apart at chip size. The approved drafts use a purple and an orange instead. Raised in #262. ADR 0022 (free member colour) sits on the `design/member-colour-picker` branch and does not record this change.

## Options

| Option | For | Against |
|---|---|---|
| Swap only the red and the pink | Smallest change | Other pairs stay close under colour vision deficiency |
| Swap them and test every pair, moving the fewest other presets | Every pair is checked and stays apart | Three more base values move |
| Lower the separation threshold for colour vision deficiency | No further change | No source supports a lower value at 14 px |

## Decision

- The presets are orange `#b4560a`, ochre `#c57800`, cobalt `#124279`, sky `#2f86c4`, purple `#7b3fb0`, slate `#677a99`, violet `#6739cb` and teal `#227b62`. The dark values are in `tokens.css`.
- Orange `#b4560a` and purple `#7b3fb0` are the drafts' sample colours and stay as drawn. They replace the red and the pink.
- Separation rule: every pair of base colours is at least 12 apart in CIELAB (CIE76) in each theme, for normal vision and for the protan, deutan and tritan simulations of `colour-distance.ts`. The rule is one value for all four visions.
- To reach 12 for every vision, light cobalt, violet and ochre and dark cobalt moved. With the drafts' orange and purple fixed, light needs all three to move and dark needs cobalt only. The smallest pair distance now is 12.1 (dark, protan, cobalt and purple). The ink and soft shades did not change, and `member-contrast.test.ts` still holds in both themes.
- The chips are shown at 14 px side by side in both themes by `e2e/tests/member-chips.spec.ts`.

ADR 0022 removes the preset list when it lands and supersedes the list above. Stored colours stay valid there.

## Consequences

- A stored profile colour of a retired value (red, pink, old violet, old ochre or old cobalt) no longer reads. A read-only scan of the dev table found no profile with the retired red, pink, violet or ochre, and one profile with the old cobalt `#2d5d9a`. Prod does not exist.
- The metric is CIE76. CIEDE2000, used in ADR 0022, suits small chips better and can replace it later.
- Purple and violet are 12.0 apart in light for normal vision, the smallest margin in that theme.
- `docs/design/theming.md` lists the presets and the checks.
