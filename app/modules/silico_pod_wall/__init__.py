"""The client pod wall (DONE@d995f05 step 11 and default 83): each end client's pod sees only its own people, jobs and CVs.

The wall itself is data and a core row filter: a user sees the units the user is given and the units below them
(`user_units`, `units.parent_id`), and every table is filtered by it. This module runs nothing; it names the wall for
this client and holds the setting it stands for: `unit_kind`, the kind of unit the wall is drawn around.
"""

NAME = "silico_pod_wall"
TITLE = "Client pod wall"
DESCRIPTION = "Keeps each end client's pod apart: a recruiter sees only the pods they are given."

# The same two lines in Vietnamese; the API sends them under `translations.vi`.
VI = {
    "title": "Tường ngăn nhóm khách hàng",
    "description": "Giữ nhóm của từng khách hàng cuối tách biệt: một nhà tuyển dụng chỉ thấy các nhóm được giao cho họ.",
}
