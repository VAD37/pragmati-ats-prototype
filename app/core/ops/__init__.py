"""The input gate: every write a user causes is one named operation here (owner rule, 4 Dec).

An operation takes the open transaction of the caller (`cur`, as r_user with the session's facts), checks the input,
runs the client module's check, changes the tables and writes the event, all in that one transaction. Routes in
app/api parse, call one operation and shape the reply. No operation calls an outside system; the one exception is
the bank module's HR position lookup, made through `core` (app/core/module_api.py).
"""
