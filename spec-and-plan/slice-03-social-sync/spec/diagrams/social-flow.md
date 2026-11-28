# Diagrams — Slice 03 (Study Together & Deploy)

## 1. Use Case Diagram

```mermaid
flowchart LR
    Learner(["Người học / Bạn bè"])
    Owner(["Chủ repo (Đức Đào)"])

    subgraph SocialDeploy["Slice 03: Study Together & Deploy"]
        UC11(["UC-11: Xem bảng tiến độ bạn bè theo Chương"])
        UC12(["UC-12: Truy cập app qua GitHub Pages"])
        UC13(["UC-13: Tự động build & deploy qua GitHub Actions"])
    end

    Learner --> UC11
    Learner --> UC12
    Owner --> UC13
```

---

## 2. BPMN: Quy trình Deploy Tự động lên GitHub Pages

```mermaid
flowchart TD
    A((Push lên main)) --> B[GitHub Actions Trigger]
    B --> C[Checkout & Setup Node.js]
    C --> D[npm ci & npm run build với Vite env]
    D --> E{Build thành công?}
    E -- Lỗi --> F[Dừng pipeline & Báo lỗi Actions]
    E -- Thành công --> G[Upload dist artifact]
    G --> H[Deploy lên GitHub Pages]
    H --> Z((Live URL sẵn sàng))
```

---

## 3. Sequence Diagram: Bảng tiến độ Bạn bè (An toàn RLS)

```mermaid
sequenceDiagram
    actor User
    participant App as Vue App
    participant RPC as Supabase RPC (SECURITY DEFINER)
    participant DB as profiles + user_chapter_progress

    User->>App: Mở tab "Học cùng bạn bè"
    App->>RPC: get_chapter_leaderboard(p_chapter_id)
    RPC->>DB: JOIN profiles & user_chapter_progress (chỉ lấy display_name, best_score)
    DB-->>RPC: Top rows (không có email/dữ liệu nhạy cảm)
    RPC-->>App: Danh sách bạn bè đã học
    App-->>User: Render bảng tiến độ
```

---

## 4. Class Diagram (Leaderboard Service)

```mermaid
classDiagram
    class LeaderboardEntry {
        +string displayName
        +string avatarColor
        +number bestScore
        +number totalQuestions
        +number attemptsCount
        +string lastStudiedAt
    }
    class SocialService {
        +getChapterLeaderboard(chapterId) Promise~LeaderboardEntry[]~
    }

    SocialService ..> LeaderboardEntry
```
