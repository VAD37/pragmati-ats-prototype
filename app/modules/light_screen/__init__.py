"""Light screens (DONE.md default 85): for a client on weak machines, with little memory and a small screen.

It holds one setting, `ui` ({"motion": "off", "density": "compact"}). The core reads the `ui` of every module a client
has and sends the result as `client.ui` on the session; the screens read that and nothing else. No code runs here.
"""

NAME = "light_screen"
TITLE = "Light screens"
DESCRIPTION = "Turns off motion and glow and packs the screens tighter, for weak machines and small displays."
