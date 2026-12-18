"""The earlier import name of ``dataworkbook``, kept so existing workbooks and scripts run.

Every ``reaktiv_workbook.<module>`` is the very same module object as
``dataworkbook.<module>``, and ``reaktiv_workbook.<name>`` is ``dataworkbook.<name>``:
classes and functions keep one identity under both names.
"""

import importlib
import importlib.abc
import importlib.machinery
import importlib.util
import sys
from collections.abc import Sequence
from types import ModuleType

import dataworkbook

_OLD = __name__
_NEW = "dataworkbook"


class _Alias(importlib.abc.MetaPathFinder, importlib.abc.Loader):
    """Imports ``reaktiv_workbook.x`` as ``dataworkbook.x`` (one module, two names)."""

    def find_spec(
        self, fullname: str, path: Sequence[str] | None, target: ModuleType | None = None
    ) -> importlib.machinery.ModuleSpec | None:
        # `python -m reaktiv_workbook` runs this package's own __main__.py: runpy needs code.
        if not fullname.startswith(_OLD + ".") or fullname == _OLD + ".__main__":
            return None
        if importlib.util.find_spec(_NEW + fullname[len(_OLD):]) is None:
            return None
        return importlib.util.spec_from_loader(fullname, self)

    def create_module(self, spec: importlib.machinery.ModuleSpec) -> ModuleType | None:
        return None

    def exec_module(self, module: ModuleType) -> None:
        # The import system returns whatever sys.modules holds for the name afterwards.
        sys.modules[module.__name__] = importlib.import_module(_NEW + module.__name__[len(_OLD):])


class _Package(ModuleType):
    """``reaktiv_workbook`` itself: reads every name from ``dataworkbook``.

    It is a separate object because importing a submodule binds it on its parent package,
    and ``dataworkbook`` exports names that are also submodules (``action``)."""

    def __getattr__(self, name: str) -> object:
        return getattr(dataworkbook, name)

    def __dir__(self) -> list[str]:
        return sorted(set(super().__dir__()) | set(dir(dataworkbook)))

    def __setattr__(self, name: str, value: object) -> None:
        # The submodule binding the import system makes; dataworkbook already has the name.
        if isinstance(value, ModuleType) and hasattr(dataworkbook, name):
            return
        super().__setattr__(name, value)


if not any(isinstance(finder, _Alias) for finder in sys.meta_path):
    sys.meta_path.insert(0, _Alias())
_package = _Package(_OLD, __doc__)
for _key in ("__file__", "__path__", "__spec__", "__loader__", "__package__"):
    setattr(_package, _key, globals()[_key])
sys.modules[_OLD] = _package
