# Diagrams — Slice 01 (Auth-First Invite Code & Catalog 3 tầng)

## 1. Use Case Diagram

```mermaid
flowchart LR
    Visitor(["Người truy cập (Chưa đăng nhập)"])
    Friend(["Bạn bè đã đăng nhập"])

    subgraph WithDucDao["WithĐứcĐào — Slice 01: Auth-First & Catalog"]
        UC1(["UC-01: Đăng nhập Email & Mật khẩu"])
        UC2(["UC-02: Nhập mã mời 4 số theo nhóm bạn bè"])
        UC3(["UC-03: Tạo tài khoản mới sau khi mở khóa mã mời"])
        UC4(["UC-04: Duyệt Lĩnh vực -> Sách -> Chương"])
        UC5(["UC-05: Xem tiến độ & điểm cao cá nhân"])
    end

    Visitor --> UC1
    Visitor --> UC2
    Visitor --> UC3
    Friend --> UC4
    Friend --> UC5
```

---

## 2. BPMN / Activity Flow: Auth-First + Mã mời 4 số + Preload ngầm

```mermaid
flowchart TD
    Start((Mở Web)) --> CheckSession{Có Supabase Session?}
    CheckSession -- Chưa --> ShowAuth[Hiển thị trang Đăng nhập /auth]
    ShowAuth --> Preload[Chạy ngầm Preload & Decode ảnh Home]
    ShowAuth --> ChooseTab{Chọn Tab?}
    ChooseTab -- Đăng nhập --> LoginForm[Nhập Email + Password -> signIn]
    LoginForm --> AuthOK{Hợp lệ?}
    AuthOK -- Sai --> ShowAuth
    AuthOK -- Đúng --> GoHome
    ChooseTab -- Tạo tài khoản --> Step1Code[Bước 1: Nhập 4 ô số Mã mời]
    Step1Code --> VerifyRPC[Gọi RPC verify_invite_code]
    VerifyRPC --> CodeOK{Mã đúng?}
    CodeOK -- Sai --> ErrCode[Báo lỗi mã mời -> Giữ ở Bước 1]
    ErrCode --> Step1Code
    CodeOK -- Đúng --> Step2Form[Bước 2: Hiện nhóm bạn bè + Form Đăng ký]
    Step2Form --> SignUp[Supabase signUp kèm friend_group]
    SignUp --> GoHome
    CheckSession -- Có --> GoHome[Vào Home -> Lĩnh vực -> Sách -> Chương]
    GoHome --> End((Kết thúc))
```

---

## 3. Class Diagram (Auth, Invite & Catalog Layer)

```mermaid
classDiagram
    class InviteCode {
        +string code
        +string categoryLabel
        +boolean isActive
    }
    class UserProfile {
        +UUID id
        +string displayName
        +string friendGroup
        +string avatarColor
    }
    class Domain {
        +UUID id
        +string slug
        +string title
        +string accentColor
    }
    class Book {
        +UUID id
        +UUID domainId
        +string slug
        +string title
        +string author
    }
    class Chapter {
        +UUID id
        +UUID bookId
        +number chapterNumber
        +string slug
        +string title
    }
    class AuthService {
        +getSession() Promise~Session~
        +verifyInviteCode(code) Promise~InviteResult~
        +signIn(email, password) Promise~User~
        +signUp(email, password, displayName, friendGroup) Promise~User~
        +signOut() Promise~void~
    }
    class CatalogService {
        +getDomains() Promise~Domain[]~
        +getBooksByDomain(domainSlug) Promise~Book[]~
        +getBookWithChapters(bookSlug, userId) Promise~Chapter[]~
    }

    InviteCode "1" ..> "0..*" UserProfile : assigns friendGroup
    Domain "1" --> "0..*" Book
    Book "1" --> "0..*" Chapter
    AuthService ..> InviteCode
    AuthService ..> UserProfile
    CatalogService ..> Domain
    CatalogService ..> Book
    CatalogService ..> Chapter
```

---

## 4. Sequence Diagram: Xác thực Mã mời 4 số & Preload ngầm

```mermaid
sequenceDiagram
    actor User
    participant AuthUI as AuthView.vue (/auth)
    participant Preloader as AssetPreloader
    participant RPC as Supabase RPC / Auth
    participant Home as HomeView.vue (/)

    User->>AuthUI: Mở web (chưa đăng nhập)
    AuthUI->>Preloader: preloadHomeAssets() (decode ảnh .webp ngầm)
    User->>AuthUI: Chuyển tab "Tạo tài khoản" & nhập 4 số
    AuthUI->>RPC: verify_invite_code("2026")
    RPC-->>AuthUI: { valid: true, category_label: "Bạn thân" }
    AuthUI-->>User: Mở khóa Bước 2 (Tên, Email, Mật khẩu)
    User->>AuthUI: Gửi form Đăng ký
    AuthUI->>RPC: auth.signUp(email, password, { display_name, friend_group })
    RPC-->>AuthUI: Session hợp lệ
    AuthUI->>Home: Redirect vào Trang chủ (ảnh đã decode sẵn)
```
