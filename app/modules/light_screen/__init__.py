"""Light screens (DONE@d995f05 default 85): for a client on weak machines, with little memory and a small screen.

It holds one setting, `ui` ({"motion": "off", "density": "compact"}). The core reads the `ui` of every module a client
has and sends the result as `client.ui` on the session; the screens read that and nothing else. No code runs here.
"""

NAME = "light_screen"
TITLE = "Light screens"
DESCRIPTION = "Turns off motion and glow and packs the screens tighter, for weak machines and small displays."

# The same two lines in Vietnamese; the API sends them under `translations.vi`.
VI = {
    "title": "Màn hình nhẹ",
    "description": "Tắt chuyển động và hiệu ứng sáng, xếp màn hình gọn hơn, cho máy yếu và màn hình nhỏ.",
}
