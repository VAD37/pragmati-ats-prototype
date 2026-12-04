Agent draft.

# Error messages

One plain message per error code in [api.md](../architecture/api.md), section 4, with the next step. The code is the key for the builder; the recruiter never sees it. Each message is under 20 words, blames no one, and comes in English and Vietnamese. The API sends the English text in `error.message`; the screen may show the Vietnamese beside it. Text in square brackets is filled in by the screen.

| Code | English | Tiếng Việt |
|---|---|---|
| `not_signed_in` | Your session ended. Sign in again to continue. | Phiên làm việc đã kết thúc. Hãy đăng nhập lại để tiếp tục. |
| `not_found` | Nothing found. Check the search, or go back to the list. | Không tìm thấy gì. Hãy kiểm tra lại tìm kiếm, hoặc quay về danh sách. |
| `role_not_allowed` | This action is not open to your role. Ask an admin if you need it. | Vai trò của bạn chưa dùng được thao tác này. Hãy nhờ quản trị viên nếu cần. |
| `bad_request` | [Field name] is missing or in the wrong form. Fix it and try again. | Mục [tên mục] còn thiếu hoặc chưa đúng dạng. Hãy sửa rồi thử lại. |
| `too_many_musts` | A job can have 8 must-haves at most. Move one to nice-to-have. | Một công việc có tối đa 8 tiêu chí bắt buộc. Hãy chuyển một tiêu chí sang mức nên có. |
| `reason_too_short` | The reason needs 20 characters or more. Add a few words. | Lý do cần từ 20 ký tự trở lên. Hãy viết thêm vài từ. |
| `criteria_not_confirmed` | Screening starts after the criteria are confirmed. Confirm them first. | Việc sàng lọc bắt đầu sau khi xác nhận tiêu chí. Hãy xác nhận trước. |
| `job_locked` | This job is confirmed, so its criteria are fixed. Make a new job to change them. | Công việc đã xác nhận nên tiêu chí được giữ nguyên. Hãy tạo công việc mới để thay đổi. |
| `run_closed` | This batch is closed. Start a new batch to add more files. | Đợt tải này đã đóng. Hãy tạo đợt mới để thêm tệp. |
| `file_too_large` | The file is over the size limit. Split it and upload the parts again. | Tệp vượt giới hạn dung lượng. Hãy chia nhỏ rồi tải các phần lên lại. |
| `too_many_runs` | Two batches are already running. Wait for one to finish, then upload. | Đang có hai đợt chạy. Hãy chờ một đợt xong rồi tải lên. |
| `storage_full` | Storage is full for now. Try again in a few minutes, or tell an admin. | Bộ nhớ tạm đã đầy. Hãy thử lại sau vài phút, hoặc báo quản trị viên. |
| `outside_system_down` | [Sign-in or the HR system] is not answering. Try again in a minute. | [Đăng nhập hoặc hệ thống nhân sự] chưa phản hồi. Hãy thử lại sau một phút. |
| `link_refused`, wrong link or password | This link or password did not work. Check both, or ask for a new link. | Liên kết hoặc mật khẩu chưa đúng. Hãy kiểm tra lại, hoặc xin liên kết mới. |
| `link_refused`, locked | Too many tries, so this link is locked. Ask the recruiter for a new one. | Đã thử quá nhiều lần nên liên kết bị khóa. Hãy xin nhà tuyển dụng liên kết mới. |
| `link_refused`, ended | This link has ended. Ask the recruiter for a new one. | Liên kết này đã hết hạn. Hãy xin nhà tuyển dụng liên kết mới. |
| `link_refused`, taken back | The recruiter has taken this link back. Ask them for a new one. | Nhà tuyển dụng đã thu hồi liên kết này. Hãy xin họ liên kết mới. |
| `budget_capped` | That limit is above the AI budget. Enter a lower amount. | Mức này vượt ngân sách AI. Hãy nhập số thấp hơn. |
