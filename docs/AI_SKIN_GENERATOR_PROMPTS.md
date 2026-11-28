# Prompt Pack Tạo 4 Bộ Skin Chibi Đức Đào Bằng GPT

> **Mục tiêu:** Tạo 4 bộ Skin mới cho nhân vật **Đức Đào** sao cho **đồng bộ 100% nét vẽ, tỷ lệ đầu-thân (chibi 2-head kawaii), nét viền mềm và bảng màu pastel màu nước** với bộ Skin mặc định hiện có (`Đức Đào đại học không học đại`).
>
> **Quy tắc file & thư mục khi tải ảnh về:**
> Mỗi Skin gồm đúng **5 file `.webp` (hoặc `.png` nền trong suốt)** đặt vào thư mục tương ứng:
> - `public/assets/skins/<skin_id>/chibi-walk.webp`
> - `public/assets/skins/<skin_id>/chibi-hi.webp`
> - `public/assets/skins/<skin_id>/chibi-study.webp`
> - `public/assets/skins/<skin_id>/chibi-peek.webp`
> - `public/assets/skins/<skin_id>/chibi-card.webp` *(ảnh đại diện / placeholder đứng tạo dáng dễ thương lúc lựa Skin & làm Avatar)*

---

## Mẹo dùng GPT tạo ảnh chuẩn nhất (quan trọng!)
1. **Đính kèm cùng lúc:**
   - **1 ảnh chibi gốc của web** (`public/assets/chibi-hi.webp` hoặc `chibi-walk.webp`) để GPT khóa đúng nét vẽ & tỷ lệ chibi 2 đầu.
   - **Ảnh thật của bạn** tương ứng với bộ Skin đó (ví dụ ảnh áo Đoàn cho `doan-vien`, ảnh sơ mi cà vạt cho `cap-3`, ảnh quân sự cho `quan-su`, ảnh ôm mèo cho `va-meo`).
2. Nhờ GPT xuất **nền trắng trơn hoặc nền trong suốt (`transparent background`)**, không vẽ chữ hay khung cảnh phía sau, nhân vật trọn vẹn không bị cắt tay/chân (trừ pose `peek` chỉ lấy nửa thân trên đang bám mép dưới).
3. Nếu GPT vẽ 1 ảnh chứa cả 4 dáng (2×2 sprite sheet) thì bảo rõ *"vẽ 4 hình tách rời hoàn toàn trên nền trắng để cắt riêng từng pose"* — hoặc tạo **từng pose một** để nét sắc và đúng tỷ lệ nhất!

---

## Prompt Khung Chung (Dùng cho mỗi lần gen 1 bộ Skin)

```text
Tôi đính kèm 2 ảnh:
- Ảnh 1 là nhân vật chibi 2D gốc (tỷ lệ chibi 2 đầu dễ thương, nét viền nâu đậm mềm mại, tô màu kiểu anime màu nước nhẹ nhàng, mắt to long lanh, má hồng nhạt).
- Ảnh 2 là ảnh người thật để tham khảo trang phục, kiểu tóc và phụ kiện mới.

Hãy giữ NGUYÊN 100% phong cách vẽ, khuôn mặt chibi, mái tóc bồng bềnh và tỷ lệ cơ thể của Ảnh 1, chỉ thay đổi TOÀN BỘ trang phục & đạo cụ theo Ảnh 2 cho bộ Skin "[TÊN SKIN]".

Hãy tạo riêng từng dáng (hoặc 4 ô lưới 2x2 tách rời rõ ràng, không chạm nhau) trên NỀN TRẮNG TRƠN / NỀN TRONG SUỐT (tuyệt đối không nền cảnh, không chữ, không bóng đổ nặng dưới sàn):

1. `chibi-walk`: Dáng toàn thân đang bước đi vui vẻ sang trái/phải, 1 chân bước lên, tay đung đưa tự nhiên, biểu cảm háo hức.
2. `chibi-hi`: Dáng toàn thân đứng thẳng hơi nghiêng người, 1 tay giơ lên vẫy chào thân thiện, nụ cười tươi rạng rỡ, có thể thêm 1–2 ngôi sao nhỏ lấp lánh quanh tay.
3. `chibi-study`: Dáng toàn thân đứng hoặc ngồi hơi khom ôm/mở một cuốn sách dày dễ thương (hoặc cầm bút/sổ), ánh mắt chăm chú đáng yêu.
4. `chibi-peek`: Chỉ vẽ NỬA THÂN TRÊN + 2 BÀN TAY nhỏ đang bám vào mép dưới khung hình (như đang ló đầu lên từ sau bảng/thẻ), mắt to tròn tò mò nhìn thẳng, cười nhẹ.
5. `chibi-card`: Ảnh chân dung/toàn thân đứng tạo dáng **siêu dễ thương làm ảnh đại diện & thẻ chọn Skin** (ví dụ: nghiêng đầu nhẹ mỉm cười, 1 tay giơ chữ V "peace sign" hoặc chống hông tự tin đáng yêu, góc nhìn chính diện cân đối ở giữa khung hình).
```

---

## Chi tiết mô tả riêng cho 4 Skin mới (dán thêm vào cuối Prompt Khung Chung)

### 1. Skin `doan-vien` — **Đoàn viên Đức Đào**
*(Đính kèm `chibi-hi.webp` + ảnh áo Đoàn)*
```text
MÔ TẢ TRANG PHỤC RIÊNG CHO SKIN "Đoàn viên Đức Đào":
- Mặc áo sơ mi xanh dương đậm đặc trưng của Đoàn Thanh Niên Việt Nam (#1D63DC), cổ bẻ, 2 túi ngực có nắp.
- Tay áo xắn gọn lên ngang khuỷu tay năng động.
- Trên túi ngực trái có huy hiệu Thanh Niên Việt Nam (nền xanh chữ trắng + tam giác đỏ sao vàng nhỏ) và bảng tên màu vàng nhỏ phía trên.
- Quần tây tối màu (xanh than/đen) và giày thể thao trắng gọn gàng (cho 3 dáng toàn thân).
- Giữ tóc đen xoăn bồng bềnh đặc trưng (không đeo kính hoặc đeo kính đen mảnh giống ảnh chibi gốc đều được, ưu tiên giữ kính đen cho đồng bộ nhận diện).
```

### 2. Skin `cap-3` — **Đức Đào cấp 3**
*(Đính kèm `chibi-hi.webp` + ảnh áo sơ mi trắng cà vạt)*
```text
MÔ TẢ TRANG PHỤC RIÊNG CHO SKIN "Đức Đào cấp 3":
- Mặc đồng phục học sinh cấp 3: áo sơ mi trắng tinh gọn gàng, cổ bẻ có thắt cà vạt xanh than/đen hơi buông tự nhiên trẻ trung.
- Túi ngực trái áo trắng có logo nhỏ tối giản.
- Quần tây xanh than / đen học sinh và giày thể thao trắng (cho 3 dáng toàn thân).
- Gương mặt sáng sủa, tóc đen bồng bềnh trẻ trung, giữ kính đen mảnh đặc trưng của Đức Đào.
```

### 3. Skin `quan-su` — **Đồng chí Đức Đào** *(Đi quân sự)*
*(Đính kèm `chibi-hi.webp` + ảnh quân phục xanh rêu & mũ tai bèo)*
```text
MÔ TẢ TRANG PHỤC RIÊNG CHO SKIN "Đồng chí Đức Đào":
- Mặc bộ quân phục học kỳ quân sự màu xanh ô-liu / xanh rêu đồng bộ (áo sơ mi dài tay 2 túi ngực, quần dài xanh rêu có thắt lưng đen, giày vải bộ đội/thể thao).
- Đội mũ tai bèo (boonie hat) màu xanh rêu đồng bộ với dây quai đen vắt gọn dưới cằm.
- Giữ kính gọng đen đặc trưng lộ rõ dưới vành mũ và mái tóc đen lòa xòa nhẹ.
- Gợi ý dễ thương cho pose `chibi-hi` hoặc `chibi-study`: có thể cầm thêm ly trà sữa nhỏ (như ảnh tham khảo) ở dáng nghỉ/vẫy tay nếu hợp lý!
```

### 4. Skin `va-meo` — **Đức Đào và Mèo**
*(Đính kèm `chibi-hi.webp` + ảnh ôm mèo mướp)*
```text
MÔ TẢ TRANG PHỤC & BẠN ĐỒNG HÀNH RIÊNG CHO SKIN "Đức Đào và Mèo":
- Mặc áo sơ mi cổ tàu (mandarin collar) màu xanh than đậm (#1E293B), tay áo xắn gọn, quần tối màu.
- Đeo kính gọng đen đặc trưng và túi đeo chéo nhỏ màu đen (cho dáng `walk`).
- ĐIỂM NHẤN CHÍNH: Luôn có một bé mèo mướp lông vằn xám-nâu mặt tròn mắt vàng đáng yêu đi cùng trong CẢ 4 POSE:
  - `walk`: Mèo ngồi trên vai hoặc chạy lon ton ngay cạnh chân Đức Đào.
  - `hi`: Đức Đào một tay ôm mèo trên tay, một tay giơ lên vẫy chào.
  - `study`: Đức Đào đọc sách, bé mèo nằm cuộn tròn trên đầu hoặc trên quyển sách nhìn theo.
  - `peek`: Đức Đào bám mép dưới ngó lên cùng bé mèo ló đầu ngay bên cạnh!
```
