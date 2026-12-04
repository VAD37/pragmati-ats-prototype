"""Client modules (.agents/docs/architecture/system-map.md, section 5). A module imports app/core/module_api.py only.

`clients.module` names the module that serves a client; this map turns that name into a package.
"""
BY_NAME = {
    "carbon_bank": "app.modules.carbon",
    "silico": "app.modules.silico",
}
