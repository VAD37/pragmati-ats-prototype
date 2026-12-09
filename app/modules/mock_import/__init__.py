"""Sample CVs: prepared CVs imported on one click, so nobody has to find a file to try a run (DONE@d995f05 defaults 83, 88).

Data only. A click takes N prepared files the client does not hold yet; about one in ten is a file the client already
holds, to show how repeats are handled. Safe to click many times: the pool is finite, and says when it is used up.
"""

NAME = "mock_import"
TITLE = "Sample CVs"
DESCRIPTION = (
    "Imports a number of prepared sample CVs on one click, about one in ten of them a repeat, "
    "so a run can be tried without dropping a file."
)

IMPORT = {
    "source": "Sample CVs",
    "kind": "other",
    "mock": "sample",
    "share": "all",
    "max_per_pull": 50,
    "pick": "count",  # a click takes `count` files (default 10)
    "default_count": 10,
    "repeat_in": 10,  # about one in ten is a repeat
}

# The same two lines in Vietnamese; the API sends them under `translations.vi`.
VI = {
    "title": "CV mẫu",
    "description": "Nhập một số CV mẫu chuẩn bị sẵn chỉ với một lần bấm, khoảng một phần mười là CV lặp lại, để thử một đợt xử lý mà không cần thả tệp.",
}
