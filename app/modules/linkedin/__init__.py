"""LinkedIn: the CVs that wait on LinkedIn, pulled into a run on one click (DONE.md defaults 82, 83, 88).

Data only. The core asks the mock outside source how many new CVs wait and pulls them through the normal upload path
(app/core/ops/imports.py); it reads `IMPORT` for what to call the source and which share of the mock's files this
source holds. Nothing is sent to LinkedIn: the source is a mock.
"""

NAME = "linkedin"
TITLE = "LinkedIn"
DESCRIPTION = (
    "Shows how many new CVs wait on LinkedIn and imports them into a job on one click, "
    "through the same steps as an upload."
)

IMPORT = {
    "source": "LinkedIn",  # the name of the client's source row, made on the first pull
    "kind": "job_board",  # sources.kind
    "mock": "linkedin",  # the mock's name for it
    "share": "even",  # the files this source holds: every second one of the mock's list
    "max_per_pull": 25,  # the most one click takes: what the old system accepted
    "pick": "all_waiting",  # a click takes everything waiting, up to max_per_pull
}

# The same two lines in Vietnamese; the API sends them under `translations.vi`.
VI = {
    "title": "LinkedIn",
    "description": "Cho biết có bao nhiêu CV mới đang chờ trên LinkedIn và nhập chúng vào một công việc chỉ với một lần bấm, qua đúng các bước của một lần tải lên.",
}
