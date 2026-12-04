"""Client modules (.agents/docs/architecture/system-map.md, section 5). A module imports app/core/module_api.py only.

To add a module: make a package here with `NAME` (the folder's name), `TITLE` and `DESCRIPTION` in its __init__.py,
and a row in `client_modules` for each client that has it (fixtures/seed/modules.json). Nothing else registers it.
`BY_NAME` is found from the folders; the core holds no list of modules.
"""
import importlib
import logging
import pkgutil

log = logging.getLogger("modules")


def _find() -> dict[str, str]:
    found: dict[str, str] = {}
    for info in pkgutil.iter_modules(__path__):
        if not info.ispkg:
            continue
        path = f"{__name__}.{info.name}"
        try:
            name = getattr(importlib.import_module(path), "NAME", None)
        except Exception:  # a broken module never stops the others
            log.exception("module package %s did not load", path)
            continue
        if isinstance(name, str) and name:
            found[name] = path
    return found


BY_NAME = _find()
