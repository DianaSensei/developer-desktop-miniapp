# Truyện: đã cài tới đâu

Tài liệu này viết tay. STORY_MAP.md và STORY_GAME_LINK.md được sinh ra từ `content/story-plan.json` (`npm run story-map`, `npm run story-plan`), nên đừng ghi tình trạng vào đó.

| Mùa | Trong game | Còn lại |
| --- | --- | --- |
| 0 · Lá thư và ngọn đèn | Đủ 4 chương, cảnh toàn màn hình, câu đố ký hiệu, Găng Ấn, Sổ điều tra. Con gà đứng gần ngọn đèn và chỉ về phía đèn | |
| 1 · Rừng sâu · Veyra | 3 chương: ba cột đá, đuổi bắt Rook, ba cách gặp Veyra (lời hứa tốn 10 gỗ), cột thứ mười hai chỉ hiện giữa đêm, Thanh Vệ tuần tra, dạy Lira lần 2. Găng Ấn kéo xa (Valdor chỉnh sau câu tiên tri). Bộ Veyra: Nanh, Vảy, Giáp da. Rook giấu được thì mỗi quái hạ thêm 15% vàng. Con gà đội mão đi theo người đã kết giao | |
| 2 · Đầm lầy · Naiya | 4 chương: án mạng Torvin, suy luận, Neris, nước lọc tỉ lệ 2:1:3, xưởng ngầm, đêm bầy lai (chỉ ban đêm), ba cách gặp Naiya, án mạng thứ hai, Kael, Lira lần 3. Dựng ít nhất 6 đoạn rào phía bắc thì Marta an toàn, không thì Marta rời làng. Orrin đổi thuốc hồi sức lấy thảo dược. Con ếch nhả đồng xu cổ khi được cho bánh mì | Sổ công trình ngầm mới 1/6, năm công trình còn lại nằm ở các mùa sau |

Cơ chế dùng chung: `appears` (cư dân xuất hiện theo truyện), `gone_<id>` (cư dân rời làng), điều kiện hội thoại `built` và `builtBelow` (theo công trình đã dựng), lựa chọn `hideIfBlocked`, câu đố `night` và `requires.flag`.
