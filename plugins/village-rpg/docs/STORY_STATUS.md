# Truyện: đã cài tới đâu

Tài liệu này viết tay. STORY_MAP.md và STORY_GAME_LINK.md được sinh ra từ `content/story-plan.json` (`npm run story-map`, `npm run story-plan`), nên đừng ghi tình trạng vào đó.

| Mùa | Trong game | Còn lại |
| --- | --- | --- |
| 0 · Lá thư và ngọn đèn | Đủ 4 chương, cảnh toàn màn hình, câu đố ký hiệu, Găng Ấn, Sổ điều tra. Con gà đứng gần ngọn đèn và chỉ về phía đèn | |
| 1 · Rừng sâu · Veyra | Hoàn chỉnh. 4 bước đầu có thêm việc dựng 4 đoạn rào quanh ruộng (phím K). Ba cột đá, đuổi bắt Rook (chạy thật tới hang giấu, Thanh Vệ chặn đường suốt lúc chạy), ba cách gặp Veyra (lời hứa tốn 10 gỗ), cột thứ mười hai chỉ hiện giữa đêm, Thanh Vệ và sói tuần tra, Găng Ấn kéo xa, bộ Veyra (Nanh, Vảy, Giáp da), dạy Lira lần 2. Hậu quả: giết thì Bóng Hư lang thang cả ngày trong rừng; tha thì Sương Mai vẫn chưa tới được; kết giao thì Valdor đổi gỗ lấy pho mát Sương Mai. Công thức Thuốc Rễ xà dùng hạt Veyra cho. Rook giấu được thì mỗi quái hạ thêm 15% vàng | |
| 2 · Đầm lầy · Naiya | Hoàn chỉnh. Án mạng Torvin (suy luận sai mất 30 phút trong game), Neris, nước lọc tỉ lệ 2:1:3 (đòi 2 than, 1 thảo dược, 3 đá), xưởng ngầm, đêm bầy lai chỉ ban đêm, 6 đoạn rào phía bắc giữ Marta ở lại, ba cách gặp Naiya, án mạng thứ hai, Kael, Lira lần 3. Công thức Thuốc giải độc chỉ mở sau khi lọc nước. Hậu quả: giết Naiya thì Neris chết và Bóng Hư tràn ra đầm; tha thì Neris khỏe dần; kết giao thì nước trong, Neris nhớ lại một phần tên và đổi trà thảo dược. Orrin đổi thuốc hồi sức lấy thảo dược. Gà và ếch có lời dẫn trong Sổ điều tra | Sổ công trình ngầm mới 1/6 (năm công trình còn lại thuộc các mùa sau) |

Cơ chế dùng chung: `appears` (cư dân xuất hiện theo truyện), `gone_<id>` (cư dân rời làng), điều kiện hội thoại `built` và `builtBelow` (theo công trình đã dựng), lựa chọn `hideIfBlocked`, câu đố `night` và `requires.flag`., câu đố `wrongMinutes`, bước `built`, vùng quái/trao đổi/công thức theo cờ (`when`).
