"""Floors and ranges the code keeps whatever a client's settings say (DONE@d995f05 defaults 24, 70).

A floor is the least a setting may do; a client may add to it, never go under it. These are the same for every client:
no client is named here. A refusal names what is missing in plain words.
"""

from __future__ import annotations

# What each link level hides at the least (default 24): the masked level hides email, phone, ID number, links and pay (the name stays; contact reaches a guest at no level); the
# anonymous level shows no one's identity. There is no `photo` kind in the mask: a CV's text carries none.
LEVEL_FLOOR: dict[str, tuple[str, ...]] = {
    "masked": ("email", "phone", "id_number", "link", "pay"),
    "anonymous": ("name", "email", "phone", "id_number", "link", "address", "birth_date", "pay", "employer"),
}
KIND_WORDS = {
    "name": "name",
    "email": "email",
    "phone": "phone",
    "id_number": "ID number",
    "link": "links",
    "address": "address",
    "birth_date": "date of birth",
    "pay": "pay",
    "employer": "employer",
}


def level_missing(level: str, hidden) -> list[str]:
    """The kinds the level must hide and the list leaves out. Empty: the list is at or above the floor."""
    return [k for k in LEVEL_FLOOR.get(level, ()) if k not in (hidden or ())]


def with_floor(level: str, hidden) -> set[str]:
    return set(hidden or ()) | set(LEVEL_FLOOR.get(level, ()))
