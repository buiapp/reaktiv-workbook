# Data Workbook

A reactive Python workbook with notes, spreadsheet cells, plots, widgets, and a browser IDE.
Workbooks are ordinary `.workbook.py` files (older `.sheet.py` files open too). Python 3.12 or newer is required.

![A note with sliders, live numbers and a chart next to the cells it is computed from](https://raw.githubusercontent.com/buiapp/reaktiv-workbook/main/docs/screenshot.jpg)

```bash
pip install dataworkbook plotly
dataworkbook new --from welcome        # a guided tour of the ideas
dataworkbook edit analysis.workbook.py
```

`new` creates a workbook (blank, or a copy of a bundled example with `--from`) and opens it.
`edit` opens an existing workbook, or creates a new one if the path does not exist.
No Node installation or separately started server is needed.

```bash
dataworkbook new                          # create untitled.workbook.py and open it
dataworkbook new --from welcome           # start from a bundled example (the guided tour)
dataworkbook edit                         # open/create untitled.workbook.py
dataworkbook edit analysis.workbook.py --port 8765
dataworkbook run analysis.workbook.py        # interactive views, without authoring
dataworkbook run analysis.workbook.py --headless
dataworkbook check analysis.workbook.py
dataworkbook evaluate analysis.workbook.py --cell total
dataworkbook export analysis.workbook.py ./exports
```

The CLI owns the local server. Stop it with Ctrl+C. Closing the browser does not stop it.
Run mode accepts input/widget changes and exposed actions, but refuses authoring, console
code, and saving through the server. It is a local presentation mode, **not source-code
protection or a sandbox**; workbook definitions are sent to the browser.

Install workbook-specific packages into the same Python environment, for example:

```bash
pip install plotly pandas
```

Or let the CLI install the packages a workbook declares into an environment of its own
(requires [uv](https://docs.astral.sh/uv/)):

```bash
dataworkbook edit analysis.workbook.py --sandbox
```

Without `--sandbox`, a workbook that declares packages missing here names them; in a
terminal with uv installed, the command offers to run it in a sandbox instead (Enter
accepts). The package itself installs no data libraries: numpy, pandas, plotly and the
like are declared by the workbooks that use them.

Coding agents can work on the open workbook through MCP:

```bash
dataworkbook edit analysis.workbook.py --mcp
```

The server listens only on loopback, uses a per-session bearer token, and prints its
browser URL in the terminal. Open only workbooks you trust: workbook code runs as
ordinary Python, including enabled effects on startup. Requirements written in a
workbook are installed only with `--sandbox`.

`python analysis.workbook.py` continues to evaluate the workbook; it never launches the
server or IDE through its generated entry point. `dataworkbook FILE --check` and the
other evaluator options work as well.

Built on [`reaktiv`](https://pypi.org/project/reaktiv/) (0.25 or later), the signal library.

Data Workbook was called Reaktiv Workbook before. `pip install reaktiv-workbook` now
installs dataworkbook and keeps the earlier names working: `import reaktiv_workbook` and
the `reaktiv-workbook` commands. dataworkbook opens such workbooks either way and saves
them with the new names.

This is an early release (0.1). Keep important workbooks under version control.
