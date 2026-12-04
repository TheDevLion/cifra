# Cifra

A guitarist with the phone in one hand and the guitar in the other. They pick a chord, tap the rhythm themselves, and drop that chord on a lyric letter. The page is a paper sheet, not a dashboard.

## Direction

Paper on a wood table. Warm, quiet, one job per band: rhythm on top, lyric in the middle, chord palette under the thumb. Desktop parks the palette on the left and the sheet on the right, on the wood (`--table`).

Signature, in five places:

- Chord name in `--brass`, Atkinson, sitting on the lyric letter (hidden prefix in Newsreader 22).
- Nylon fretboard beside the armed chord. 64px wide on the phone, 96px from 960px.
- Rhythm pad in `--pearl` with a brass ring when it is the chord that will land on the lyric.
- Selected palette key filled `--ink`, not a second accent color.
- Pick-colored pill only for "nova cifra".

Reject: a card grid, a bottom tab bar, an icon font, a filmstrip of every chord, instruction paragraphs, a tiny remove control on the rhythm face.

## Color

One hue, lightness only. Accent is scarce.

| Token | Value | Use |
| --- | --- | --- |
| `--table` | `#3c2618` | Desktop wood around the sheet |
| `--paper` | `#f4ecdd` | Sheet |
| `--paper-2` | `#efe4d2` | Palette rail |
| `--paper-inset` | `#e4d8c2` | Fields you type into |
| `--pearl` | `#f7f1e6` | Pads and chord keys, a step above the paper |
| `--ink` | `#2c2118` | Primary text, selected key, pressed pad |
| `--ink-2` | `#5c4a38` | Secondary |
| `--ink-3` | `#6f5b45` | Kickers |
| `--ink-4` | `#a08c74` | Placeholder |
| `--brass` | `#7a4e1e` | Chord names on the lyric, armed ring |
| `--pick` | `#8a3b12` | The one primary action |
| `--pick-ink` | `#fff4e8` | Text on that action |
| `--danger` | `#8f3a2a` | Delete |
| `--line` | `rgba(44, 33, 24, 0.1)` | Hairline between bands |

## Type

Newsreader for the title, the lyric, and the italic "cifra" stamp. Atkinson Hyperlegible for chord names, controls, and kickers. Do not swap either for a default sans.

Ratio about 1.25 from a 16px body. Weight and color do the rest.

- Title 28 / 600 / serif / tracking -0.03em
- Lyric and chord-on-lyric 22 / 500 / serif
- Pad face 32 / 700 / sans
- Chord name on the word 16 / 700 / sans / brass
- Key 16 / 700 / sans
- Hint 14 / ink-2
- Kicker 11 / 700 / tracking 0.08em / ink-3
- UI copy in Portuguese, short, no dash used as a comma

## Depth and spacing

Base unit 4. Gaps are 6, 8, or 12. Section padding is 16 on the phone, 32 on the sheet from 960px.

Depth is a 1px ring, not a border and not a drop shadow. Pads and keys: `0 0 0 1px rgba(44, 33, 24, 0.08)`. Armed pad adds a 4px brass halo. The dialog is the only layered shadow. Press is `scale(0.97)` on `transform` only. The lyric mark does not scale, or the letter hit moves.

Radius: 10 keys and small controls, 12 icon buttons, 14 pads, 20 dialog and the desktop shell, 999 the pill and the group chips.

Hit targets stay at least 44px, except the lyric mark at 40px (the word button sits under it). The remove control is a separate 44px button under the pad, never on the face.

## Layout

Phone: header, scrolling sheet, palette docked at the bottom. Safe area on the header and the rail. Nothing scrolls the page sideways.

From 960px: shell `min(1080px, 100% - 48px)`, radius 20, rail 300px on the left, sheet on the right. Group chips stick to the top of the rail. The chord grid drops its max-height.

## Components

- Icon button: 44×44, radius 12, 22px stroke icon, `currentColor`, stroke 1.75. Icons are inline SVG: stacked sheets, plus, x, trash. No icon package.
- Text button: 44px tall, 15/700, icon plus one word ("nova linha"). "cifras" is this, in the header.
- Primary pill: 48px tall, radius 999, pick fill, plus icon, horizontal padding 18. One per screen.
- Rhythm pad: min 84×76, radius 14, pearl, name 32/700. `aria-pressed` is the brass ring. Remove is the x underneath, 16px icon inside 44×44, label "tirar {nome}".
- Group chip: 36px tall, radius 999, padding 0 12, 14/700. Pressed chip is ink fill. Labels: maior, menor, com 7, sus. They filter. They do not play.
- Chord key: 48px tall, radius 10, 16/700. Phone grid is 4 columns, max three rows (`48*3 + 8*2`), then the grid scrolls. Desktop grid is 3 columns and does not clip. Pressed key is ink. Choosing a key adds a pad and does not strum.
- Lyric mark: the dashed brass slot above the word. The chord name sits on that line, 14px, tight to the letter. Armed and empty gets a faint brass wash. Placed chord hides the dash. Tap maps to a letter. Same chord on the same letter removes it and does not strum. Tapping the word edits the word.
- Kicker: "letra", "braço". One short hint only while a chord is armed and the line has words.
- Cifras is a page of the sheet, not a native dialog. Back chevron returns. Escape returns. The open song has a 7px pick dot. Delete asks `window.confirm`. Rows are 56px, serif 22, hairline between them. "nova cifra" is the pick pill, left aligned. "abrir arquivo" reads .txt and ChordPro (.cho, .pro, .crd), several at once. "colar cifra" is the same parser in a monospace field. No URL fetch. One chord per word. A file name becomes the title when the text has none.

## Product rules that are also visual

The person supplies the rhythm. Library picks are silent. The pad strums. Placing a chord strums once. There is no BPM control on the sheet. One chord per word, stored as a letter index. Do not add capo, transpose, or a sampled guitar unless asked.
