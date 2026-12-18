# Notes

A note is a page of Markdown that reads from your cells. Values, charts and controls
in it stay up to date, so the explanation never drifts from the numbers.

The **Notes** view edits a note like a document: Markdown shortcuts work as you type
(`# `, `- `, `**bold**`), selecting text shows a formatting toolbar, and `/` opens a
menu of blocks (headings, lists, tables, images, code, math, live values).

The notes list includes pages from every worksheet. Switching pages keeps your
place in **Cells**, so in **Split** you can read a report alongside any worksheet.

**New note** and **New subnote** put pages on a separate **Notes** worksheet.
You can see it in **Cells**. If the name is already in use for data or a cell
label, the workbook chooses a name like **Notes2**. Use the live value picker
to reference another worksheet, or type the worksheet name, as in
`{{ Sheet1.balance }}`. Bare names refer to the page's own worksheet.

## What you can write

| Write | Result |
| --- | --- |
| `{{ balance }}` | A live value. Any expression works: `{{ f"{balance:,.0f}" }}`, `{{ total / count }}` |
| `{{ chart }}` | A cell's chart, table, HTML or widget (only for a bare reference) |
| `{{ summary }}` | A cell holding a Markdown string, formatted like the note (bare reference; turn off with *Render text results as Markdown*) |
| `[Rate: {{ rate }}](#sheet-input:rate)` | The input `rate` with its control (slider, dropdown, …) |
| `[Add items](#sheet-action:add_items)` | A button that runs an [action](actions.md) |
| `[Chapter 2](#note-p2_free_fall)` | A link to another note, by its label |
| `[Budget](#cell-B2)` | A link to a cell |
| `$E = mc^2$`, `$$ … $$` | Math (LaTeX); `{{ }}` works inside |
| ```` ```mermaid ```` block | A diagram; `{{ }}` works inside |
| ```` ```python ```` block | Highlighted code (any language) |

While editing:

- Type `{{` to pick a cell. Click a live value to see the cells it reads.
- **Insert widget** adds a control for an input. Its type and settings come from the
  input cell, so it looks the same in every note and in the grid.
- Hover a value to make it **Normal**, **Wide** or **Full** width. Right-click an image
  or chart to resize it.
- In split view, drag a cell from the grid onto a note to insert it as a live value.

## Reading and editing

The **View / Edit** switch in the top bar (Ctrl/Cmd+Shift+E) applies to the whole
workbook. In View mode the text is locked, but controls, charts and links keep working.
Workbooks you open start in View mode; new ones in Edit mode.

## Present a note

Open a note and choose **Present**. Try the Monthly budget example and move
Housing on the second slide. With the kernel running, controls change the
actual workbook, so your changes are still there when you leave the presentation.

- Use **←** and **→** or Page Up and Page Down to move between slides.
  Home and End jump to the first and last slide. Controls keep their own keys.
- Choose **Fullscreen** to hide the browser frame where supported.
  **Exit** returns to the note. Escape may leave fullscreen first.
- Scroll a long slide to see the rest of its content.

Each level-one or level-two heading starts a slide. To choose the breaks
yourself, insert horizontal separators between slides. Once the note has a
separator, only separators start new slides. In Source, put a blank line
above and below each `---` so Markdown treats it as a separator.

### Present on two screens

Choose **Presenter view** in the presentation toolbar. Allow pop-ups if
prompted. Move the new window to your own screen and share only the original
slide window. The presenter sees the current title, speaker notes, the next
title and a timer. **Reset timer** starts the clock again. Use **A−** and **A+** to resize
your formatted cues.

Navigate with the arrow keys in either window. Closing the presenter window
keeps the slides open. Exiting the presentation closes both views. Without
a second window, **Speaker notes** shows the cues on the audience screen.

### Hold the numbers steady

Wait for calculations to finish, then choose **Freeze results** in either
window. Every slide uses the values captured at that moment. Controls on
the slides are disabled. The workbook keeps running in the background.

Choose **Resume live** to see the latest results and use the controls again.
Freezing lasts only for this presentation. It doesn't save a snapshot or
undo changes you made with the controls.

### Download the slides

During a presentation, choose **Export → PDF** or **Export → PowerPoint**.
Both downloads include the entire deck, even if you started in the middle.
They use the current layouts and theme, with the frozen results if active,
or a single set of results taken when you start the export.

Each page contains a static image in the deck’s aspect ratio. Speaker notes and presentation
controls are excluded. Charts and workbook controls appear as pictures.
Sandboxed anywidgets show a placeholder in frozen and exported slides.
Check external images and long slides before sharing. For an interactive
version, share the workbook itself.

### Design slides visually

With the kernel running, choose **Edit** in Notes, then **Slides**. If
Source is active, turn it off first. Try the **Live presentations** example.

- Pick a thumbnail to edit that slide. Drag thumbnails to reorder them.
  Right-click a thumbnail or choose **…** beside the slide number to
  duplicate, move, present or delete a slide.
- Click the slide to write. Type `/` or use the icons above the slide to
  add a paragraph, a value or chart, a widget, an image or a link.
- Open **Layout** to choose a layout by its preview. For **Split**, choose
  equal columns or give one side twice the space. **Slide background**
  overrides the deck theme on this slide.
- Expand **Speaker notes** below the slide. Use the formatting bar for
  headings, emphasis, lists and inline code, or switch to **Markdown**.
  Links and images appear as text. Cues are saved with the workbook.
  Anyone with the source can read them.
- Choose **Preview** to rehearse from here or **Present** to start at
  the beginning. During the talk, use the gear for layout and theme.
- Toggle **Slides** off to return to the note, or open **Source** to see
  the Markdown. Save the workbook as usual.

Opening the designer leaves your note unchanged. Your first design edit
adds explicit slide breaks and settings to the note. Adding headings
inside a slide then keeps them together. Use **New slide** for a new page.

### Make a theme

In **Edit → Slides**, choose **Theme**. Name your theme and set
its colors, heading and body fonts, type size and padding. Choose 16:9
or 4:3, add a gradient or backdrop, and put a logo and footer on the slides.
Chart colors apply to automatic Plotly series colors. A color you picked
for a specific trace in Python still wins.

Each note keeps one custom theme. Switch the **Theme** menu to a built-in
preset and back to compare. Set a slide's **Background** to **From deck theme**
to include it in the design. Save the workbook to share the deck, including
its images. Under **My themes & files**, **Save to browser** adds a reusable copy to **My themes**.
Use **Export JSON** and **Import JSON** to move a theme with its images
between browsers.

### Animate live results

In the **Live presentations** example, preview slide 2 and change the
ticket price from €18 to €21. Watch the break-even point fall from 80 to
67 tickets. On the chart slide, change ticket sales to move the orange dot.

Choose **Animate → Live updates** in the designer. **Automatic** counts
between numbers, marks increases in green and decreases in red, fades
changed text and transitions compatible Plotly scatter and bar charts.
The charts need matching traces and point counts. Other charts update
immediately. Choose **Count up**, **Highlight**, **Rise / fall** or **Fade**
for a single effect, or **Off** to return to instant updates.

**Duration** controls live effects, transitions and block animations.
**Apply settings to all slides** copies timing, transition and live updates.
Each slide keeps its own block sequence. In Source, put `reactive: auto`
inside a slide block. Other choices are `count`, `highlight`, `direction`,
`fade` and `off` (the default).

Only live presentation playback animates results. Calculations run
immediately. Reduced motion skips effects, and freezing or exporting
uses the actual results even during a count.

### Reveal an answer in stages

Choose **Animate**. A transition plays as the slide opens. Choose
**Animate a block** to reveal a heading, paragraph, list, chart or control.
Use the arrows beside an effect to change the order. **Preview animation**
opens the presentation at this slide. Escape returns to the designer.

- **On click** waits for Next, →, Space or Page Down. **With previous**
  starts at the same time as the preceding effect. **After previous**
  waits for it to finish. A first automatic effect starts on slide entry.
- **←** undoes a step before moving to the preceding slide. The presenter
  window follows the same steps. Reduced motion keeps the steps and skips
  the movement.
- Effects target block positions, counting the heading as block 1. Check
  the targets after inserting or moving text. Each block takes one effect.
  PDF and PowerPoint include all blocks, even those hidden during playback.

For example, try this in Source. The first advance reveals both figures
and then highlights the profit. In a Python workbook, put the same Markdown
in the string returned by the note's `@markdown` method.

````markdown
## Did we cover costs?

Sales €900

Costs €750

Profit €150

```slide
theme: custom
custom: {"name":"Midnight","background":"#101828","text":"#ffffff","accent":"#a3e635","aspect":"16:9"}
transition: fade
duration: 400
easing: ease-out
animate: 2 fade-in click
animate: 3 slide-up with
animate: 4 highlight after
```
````

Transitions are `none`, `fade`, `slide`, `zoom`, `push` and `wipe`.
Block effects are `appear`, `fade-in`, `slide-up`, `scale-in`, `highlight`
and `fade-out`. Duration in milliseconds (0–5000) and easing apply to
the transition and effects on that slide. Put settings before `notes:`.

### Choose a layout and add speaker notes

The layout selector changes the current slide. The theme selector changes
the whole presentation. These choices last until you exit. To keep them,
add a fenced `slide` block at the end of a slide in Source.

````markdown
# Monthly budget

```slide
theme: graphite
layout: title
Ask everyone to suggest a rent increase.
```

---

## Where the money goes

[Housing: {{ housing }}](#sheet-input:housing)

{{ spending_chart }}

```slide
layout: split
Move Housing and compare the totals.
```
````

Choose **paper**, **graphite** or **ocean** for the theme. Use **default**
for ordinary text, **title** for an opening, **statement** for a large
number, or **full** for a chart with minimal margins. **Split** places
successive blocks side by side below the heading. **Dashboard** gives each
block a card. Both stack on narrow screens.

Optional `background: ocean` sets one slide’s palette. Use `columns: left`
or `columns: right` for a wider column on a split slide.

Other lines in the block become plain-text speaker notes. The designer
uses a `notes:` line so subsequent lines are always treated as cues.
The block is hidden in reading mode but visible when editing. It can
appear in exports of the original note. Keep confidential information out
of the workbook.

## Images

Paste, drop or upload images (**Image…** or `/image`). They are shrunk and stored as
files in an `assets/` folder next to the workbook, so the Python file stays small.
Keep `assets/` with the workbook when you move or share it.

In the browser app, saving a workbook with images downloads a `.workbook.py.zip`
containing the file and its images. Open the ZIP directly in the app.

## Organizing notes

Opening a workbook leaves all pages in place. To gather existing pages on the
Notes worksheet, start the workbook and open **Notes list options**. Choose
**Move … pages to Notes**. This moves all pages outside the destination,
including subnotes, and updates references. Grid text and headings stay in place.
You can undo the whole move in one step. If two pages have the same cell label,
rename one before moving them.

- **+** in the notes list adds a page. Drag notes to reorder them, or onto another note
  to nest them.
- To give a note an icon, hover it in the notes list, click **…** and choose **Icon…**.
  The icon is the emoji at the start of the note's title (`# 🚛 Container`), so typing
  one there works too. On a note with subnotes, hover the icon to collapse or expand
  them.
- The notes list's options button turns **Show previews** off to list titles only.
- Markdown cells created in the grid are text and headings for the sheet, not pages.
  **Show in Notes** in the cell panel turns one into a page.
- The **Contents** button lists the note's headings.

## Print and export

The export button in the notes list prints notes or exports them as Markdown or a
standalone HTML file, with the current values, tables and charts. Controls become plain
text. From the command line, `reaktiv-workbook evaluate FILE --note plan` prints a note
and `reaktiv-workbook export FILE out/` writes every note and chart.

## Writing good notes

- Lead with the result, then the controls, then the explanation.
- Format numbers in the note (`{{ f"{x:,.0f}" }}`); keep the cell's value a number.
- Bind controls to input cells so readers can explore without touching formulas.
