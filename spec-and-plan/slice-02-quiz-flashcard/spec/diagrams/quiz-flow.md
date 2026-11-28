# Diagrams — Slice 02 (Quiz & Flashcard)

## 1. Use Case Diagram

```mermaid
flowchart LR
    Guest(["Khách (Guest)"])
    Member(["Thành viên (Member)"])

    subgraph QuizFlashcard["Slice 02: Quiz & Flashcard"]
        UC6(["UC-06: Làm Quiz 1 hoặc nhiều đáp án"])
        UC7(["UC-07: Xem giải thích ngay sau khi kiểm tra"])
        UC8(["UC-08: Làm lại các câu sai"])
        UC9(["UC-09: Học Flashcard lật thẻ & đánh dấu Đã nhớ"])
        UC10(["UC-10: Lưu kết quả & tiến độ lên Supabase"])
    end

    Guest --> UC6
    Guest --> UC7
    Guest --> UC8
    Guest --> UC9
    Member --> UC6
    Member --> UC7
    Member --> UC8
    Member --> UC9
    Member --> UC10
```

---

## 2. BPMN / Activity Flow: Vòng đời một lượt Quiz

```mermaid
flowchart TD
    A((Bắt đầu)) --> B[Nạp danh sách câu hỏi Chương]
    B --> C[Hiển thị câu hỏi i/N]
    C --> D{Đã chọn ít nhất 1 đáp án?}
    D -- Chưa --> C
    D -- Rồi --> E[Bấm Kiểm tra -> Khóa đáp án]
    E --> F[Chấm Single/Multi + Hiện Explanation]
    F --> G{Còn câu tiếp theo?}
    G -- Có --> C
    G -- Hết --> H[Màn hình Tổng kết Điểm]
    H --> I{Đã đăng nhập?}
    I -- Có --> J[RPC submit_chapter_attempt -> Lưu DB]
    I -- Guest --> K[Hiện gợi ý đăng nhập để lưu]
    H --> L{Có câu sai?}
    L -- Có --> M[Nút: Làm lại câu sai]
    M --> C
    L -- Không --> Z((Kết thúc))
    J --> Z
    K --> Z
```

---

## 3. Sequence Diagram: Chấm điểm & Đồng bộ Supabase

```mermaid
sequenceDiagram
    actor User
    participant QuizUI as QuizView.vue
    participant Service as QuizService
    participant RPC as Supabase RPC

    User->>QuizUI: Chọn đáp án & bấm "Kiểm tra"
    QuizUI->>Service: evaluateAnswer(question, selectedIds)
    Service-->>QuizUI: isCorrect + explanation
    QuizUI-->>User: Tô màu Đúng/Sai + Hiện giải thích
    User->>QuizUI: Hoàn thành câu cuối
    QuizUI->>Service: computeSummary(answers)
    opt Đã đăng nhập
        QuizUI->>RPC: submit_chapter_attempt(chapterId, score, total, duration)
        RPC-->>QuizUI: Updated user_chapter_progress
    end
    QuizUI-->>User: Hiển thị Tổng kết + Nút "Làm lại câu sai"
```

---

## 4. Class Diagram (Quiz & Flashcard Engine)

```mermaid
classDiagram
    class Question {
        +UUID id
        +string questionType
        +string prompt
        +Option[] options
        +string[] correctOptionIds
        +string explanation
    }
    class Flashcard {
        +UUID id
        +string frontText
        +string backText
        +string hint
    }
    class QuizSessionState {
        +Question[] activeQuestions
        +number currentIndex
        +string[] selectedIds
        +boolean isChecked
        +UUID[] wrongQuestionIds
        +number score
    }
    class QuizService {
        +getQuestions(chapterId) Promise~Question[]~
        +evaluateAnswer(question, selectedIds) boolean
        +submitAttempt(chapterId, score, total, duration) Promise~void~
    }
    class FlashcardService {
        +getFlashcards(chapterId) Promise~Flashcard[]~
        +saveMastery(chapterId, masteredIds) Promise~void~
    }

    QuizSessionState o-- Question
    QuizService ..> Question
    FlashcardService ..> Flashcard
```
