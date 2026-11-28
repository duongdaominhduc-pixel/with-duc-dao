# Mã giả: Social Leaderboard Service (`src/services/socialService.ts`)

## 1. Hàm `getChapterLeaderboard(chapterId)`
- **Đầu vào:** `chapterId` (UUID chương)
- **Đầu ra:** `LeaderboardEntry[]`
- **Các bước:**
  1. Gọi Supabase RPC `get_chapter_leaderboard` với `{ p_chapter_id: chapterId }`.
  2. Nếu có lỗi hoặc dữ liệu rỗng → trả về `[]`.
  3. Chuẩn hóa từng dòng: tính `percent` = `total_questions > 0 ? Math.round((best_score / total_questions) * 100) : 0`, `initial` = ký tự đầu viết hoa của `display_name`.
  4. Trả về danh sách đã sắp xếp theo `best_score DESC, last_studied_at DESC`.

## 2. Hàm `formatRelativeStudyDate(isoDate)`
- **Đầu vào:** chuỗi ISO timestamp `isoDate`
- **Đầu ra:** `'Hôm nay'`, `'Hôm qua'`, hoặc `'N ngày trước'`
- **Các bước:**
  1. Tính số ngày chênh lệch theo lịch địa phương giữa `now` và `new Date(isoDate)`.
  2. Nếu `<= 0` → `'Hôm nay'`; nếu `=== 1` → `'Hôm qua'`; ngược lại → `'{diffDays} ngày trước'`.
