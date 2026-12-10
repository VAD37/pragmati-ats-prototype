"""Recognize standalone locations in CV role headers."""

from app.core.patterns import fold

# Towns and provinces a CV's header line can be mistaken for a role (the reader takes the line above a date range).
_PLACES = {
    fold(x)
    for x in (
        "Hà Nội",
        "Hồ Chí Minh",
        "TP. Hồ Chí Minh",
        "Sài Gòn",
        "Đà Nẵng",
        "Hải Phòng",
        "Cần Thơ",
        "Huế",
        "Nha Trang",
        "Biên Hòa",
        "Vũng Tàu",
        "Bình Dương",
        "Đồng Nai",
        "Quy Nhơn",
        "Đà Lạt",
        "Hải Dương",
        "Bắc Ninh",
        "Thái Nguyên",
        "Vinh",
        "Buôn Ma Thuột",
        "Long An",
        "Quảng Ninh",
        "Hanoi",
        "Ho Chi Minh City",
        "Saigon",
        "Da Nang",
        "Vietnam",
        "Việt Nam",
        "Singapore",
        "Remote",
    )
}


def is_place(text: str) -> bool:
    return fold(text).strip(" ,.") in _PLACES
