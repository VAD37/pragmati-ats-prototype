"""The anonymous client review (DONE@d995f05 steps 12 to 16 and default 83): the end client reads a shortlist through a
protected link at the anonymous level and answers yes, hold or no.

The link, the level and the answers are core (share.py); the level comes from the client's settings
(`link_levels_offered`, `link_default_level`). This module runs nothing; it names the review for this client and holds
the setting it stands for: `level`, the level its links carry.
"""

NAME = "silico_client_review"
TITLE = "Anonymous client review"
DESCRIPTION = "Sends the end client a shortlist with names and contacts hidden, and takes their yes, hold or no."
LAST = {
    "link.made": "Sent a shortlist to the end client",
    "review.confirmed": "The recruiter confirmed what the end client answered",
}

# The same two lines in Vietnamese; the API sends them under `translations.vi`.
VI = {
    "title": "Duyệt ẩn danh của khách hàng",
    "description": "Gửi cho khách hàng cuối một shortlist đã ẩn tên và thông tin liên lạc, rồi nhận câu trả lời có, chờ hoặc không của họ.",
}
