"""Files saved under the earlier `reactive_sheet` name still open and save with the new name."""

import importlib
from pathlib import Path

import pytest

import dataworkbook
from dataworkbook.model import CellDefinition, SheetDocument


FIXTURES = Path(__file__).parents[1] / "fixtures/workbooks"
# The `reaktiv_workbook` alias ships in the `reaktiv-workbook` distribution (packages/).
ALIAS_ROOT = str(Path(__file__).parents[2] / "packages/reaktiv-workbook/src")


@pytest.fixture
def alias_path(monkeypatch: pytest.MonkeyPatch) -> dict[str, str]:
    """`reaktiv_workbook` importable here and in child processes (their environment)."""
    import os
    import sys

    monkeypatch.syspath_prepend(ALIAS_ROOT)
    return {**os.environ, "PYTHONPATH": os.pathsep.join([ALIAS_ROOT, *sys.path])}


def test_files_saved_before_the_rename_open_and_save_with_the_new_name():
    """`reactive_sheet` was the package's earlier name: such files are read statically
    (the package itself is gone) and saved with `dataworkbook` imports."""
    path = FIXTURES / "legacy-pre-rename/coordinates.app.sheet.py"
    assert "from reactive_sheet import" in path.read_text()
    loaded = SheetDocument.load(path)
    assert loaded.cells == SheetDocument.loads(written).cells if (written := loaded.dumps()) else False
    assert not any("reactive_sheet" in line for line in loaded.imports)
    written = loaded.dumps()
    assert "from dataworkbook import" in written and "reactive_sheet" not in written
    with pytest.raises(ModuleNotFoundError):
        importlib.import_module("reactive_sheet")


@pytest.mark.asyncio
async def test_legacy_core_action_header_opens_and_resaves_without_core_actions():
    from dataworkbook import ActionDefinition, ReactiveWorkbook

    document = SheetDocument(
        name="Legacy actions",
        cells=[CellDefinition(id="A1", kind="input", source="1", name="count")],
        actions=[
            ActionDefinition(
                "increment",
                "def increment(self):\n    self.count.set(self.count() + 1)",
                references={"count": "A1"},
            )
        ],
    )
    canonical = document.dumps()
    legacy = (
        canonical.replace(
            "from reaktiv import ReactiveModel, computed, effect, field, resource",
            "from reaktiv import ReactiveModel, computed, effect, field, resource, action",
        )
        .replace("sheet, action", "sheet")
        .replace("dataworkbook", "reactive_sheet")
    )
    loaded = SheetDocument.loads(legacy)
    workbook = ReactiveWorkbook()
    try:
        await workbook.load_document_async(loaded)
        await workbook.run_action_async("increment")
        assert workbook._last_values["A1"] == 2
        assert (
            "from reaktiv import ReactiveModel, computed, effect, field, resource, action"
            not in loaded.dumps()
        )
        assert "from dataworkbook import" in loaded.dumps()
    finally:
        workbook.close()


def test_handwritten_legacy_core_action_imports_preserve_aliases():
    from dataworkbook.model import normalize_imports

    imports = normalize_imports(
        ["from reaktiv import Signal, action as command, BoundAction"]
    )
    assert imports == (
        "from reaktiv import Signal",
        "from dataworkbook.action import action as command, BoundAction",
    )
    namespace = {}
    for statement in imports:
        exec(statement, namespace)
    assert namespace["command"] is dataworkbook.action


def test_plain_imports_of_earlier_package_names_keep_their_binding_without_the_alias():
    from dataworkbook.model import normalize_imports

    imports = normalize_imports(
        [
            "import reaktiv_workbook",
            "import reaktiv_workbook.tables as tables",
            "import reactive_sheet as rs, json",
            "import reaktiv_workbook.model",
        ]
    )
    assert imports == (
        "import dataworkbook as reaktiv_workbook",
        "import dataworkbook.tables as tables",
        "import dataworkbook as rs, json",
        "import reaktiv_workbook.model",
    )
    namespace = {}
    for statement in imports[:3]:
        exec(statement, namespace)
    assert namespace["reaktiv_workbook"] is dataworkbook
    assert namespace["tables"] is dataworkbook.tables
    assert namespace["rs"] is dataworkbook


def test_legacy_script_requirements_are_read_without_becoming_user_packages():
    source = SheetDocument(name="Legacy requirements").dumps()
    source = source.replace('"reaktiv>=0.25.0"', '"reaktiv>=0.24"').replace('#   "dataworkbook>=0.2.0",\n', '')
    loaded = SheetDocument.loads(source)
    assert loaded.packages == ()
    assert '"dataworkbook>=0.2.0"' in loaded.dumps()


def test_files_declaring_the_previous_workbook_minimum_upgrade_it_without_a_user_package():
    for previous in ("reaktiv-workbook>=0.1.0a1", "reaktiv-workbook>=0.1.0"):
        source = SheetDocument(name="Old minimum").dumps().replace('"dataworkbook>=0.2.0"', f'"{previous}"')
        loaded = SheetDocument.loads(source)
        assert loaded.packages == ()
        assert '"dataworkbook>=0.2.0"' in loaded.dumps() and "reaktiv-workbook" not in loaded.dumps()


def test_reaktiv_workbook_is_an_alias_of_the_same_modules(alias_path: dict[str, str]):
    """`reaktiv_workbook` is the name before Data Workbook: one module per name pair."""
    import reaktiv_workbook
    import reaktiv_workbook.model
    from reaktiv_workbook.action import action as old_action

    from dataworkbook.action import action

    assert reaktiv_workbook.Workbook is dataworkbook.Workbook
    assert reaktiv_workbook.model is dataworkbook.model
    assert reaktiv_workbook.model.SheetDocument is SheetDocument
    assert old_action is action
    # Importing the submodule `reaktiv_workbook.action` must not replace the exported decorator.
    import reaktiv_workbook.action  # noqa: F401
    assert dataworkbook.action is action and reaktiv_workbook.action is action
    assert dataworkbook.model.__spec__ is not None and dataworkbook.model.__spec__.name == "dataworkbook.model"


def test_files_saved_as_reaktiv_workbook_open_run_and_save_with_the_new_name(tmp_path: Path, alias_path: dict[str, str]):
    import shutil
    import subprocess
    import sys

    path = tmp_path / "old.workbook.py"
    shutil.copy(FIXTURES / "format2-initial/sheets.app.sheet.py", path)
    assert "from reaktiv_workbook import" in path.read_text()
    loaded = SheetDocument.load(path)
    assert loaded.packages == ()
    written = loaded.dumps()
    assert "from dataworkbook import" in written and "reaktiv_workbook" not in written and "reaktiv-workbook" not in written
    # As plain Python, through its own entry point (`from reaktiv_workbook.cli import main`).
    result = subprocess.run([sys.executable, str(path), "--check"], capture_output=True, text=True, timeout=120, env=alias_path)
    assert result.returncode == 0, result.stderr
    old_imports = SheetDocument(name="Imports", imports=("from reaktiv_workbook.html_output import HTML",))
    assert old_imports.imports == ("from dataworkbook.html_output import HTML",)


def test_python_m_runs_under_both_names(alias_path: dict[str, str]):
    import subprocess
    import sys

    for name in ("dataworkbook", "reaktiv_workbook"):
        result = subprocess.run([sys.executable, "-m", name, "--version"], capture_output=True, text=True, timeout=60, env=alias_path)
        assert result.returncode == 0 and result.stdout.startswith("dataworkbook "), (name, result.stderr)


@pytest.mark.parametrize("name", ["model-actions", "sheets", "types"])
def test_current_files_saved_before_data_workbook_upgrade_exactly(name: str, tmp_path: Path, alias_path: dict[str, str]):
    """Files as the app wrote them before the rename: same document, new names on save."""
    import shutil
    import subprocess
    import sys

    old = FIXTURES / f"before-dataworkbook/{name}.app.sheet.py"
    assert "from reaktiv_workbook import" in old.read_text() and '"reaktiv-workbook>=0.1.0"' in old.read_text()
    loaded = SheetDocument.load(old)
    assert loaded.packages == ()
    assert loaded.dumps() == (FIXTURES / f"{name}.app.sheet.py").read_text()
    path = shutil.copy(old, tmp_path / "old.workbook.py")
    result = subprocess.run([sys.executable, str(path), "--check"], capture_output=True, text=True, timeout=120, env=alias_path)
    assert result.returncode == 0, result.stderr
