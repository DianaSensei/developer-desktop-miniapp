# Bản đồ cốt truyện

> File này được sinh tự động từ nội dung game (`npm run story-map`). Muốn đổi, sửa nội dung trong `plugins/village-rpg/ui/content` rồi chạy lại.

## 1. Tổng quan

- 18 chương, 67 bước, 7 trang nhật ký, 72 cuộc hội thoại.
- Thứ tự chương (mũi tên = phải xong trước): lamp_wake; lamp_wake → lamp_lira; lamp_lira → lamp_village; lamp_village → lamp_night; lamp_night → forest_mist; forest_mist → forest_veyra; forest_veyra → forest_stone; forest_stone → swamp_body; swamp_body → swamp_water; swamp_water → swamp_mother; swamp_mother → swamp_order; swamp_order → crag_dig; crag_dig → crag_trapped; crag_trapped → crag_peak; crag_peak → ash_fade; ash_fade → ash_field; ash_field → ash_dragon; ash_dragon → ash_memory.

## 2. Các chương và bước

### Chương 1 · Tỉnh dậy  `lamp_wake`

> Mở đầu: Bạn tỉnh dậy trên một con đường đá, không nhớ tên mình. Trong túi có một lá thư viết bằng nét chữ trẻ con.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Tỉnh dậy trên con đường tới làng | · | chờ lựa chọn "wake_done" trong hội thoại | · |
| 2 | 💬 Trò chuyện | Nói chuyện với Kael ở đầu cầu đá (phía đông làng) | Kael | chờ lựa chọn "gate_passed" trong hội thoại | · |
| 3 | 💬 Trò chuyện | Nói chuyện với Zeph, hạt giống biết nói cạnh ruộng thuê | Zeph | chờ lựa chọn "zeph_met" trong hội thoại | · |
| 4 | 📖 Làm quen | Hoàn thành ngày đầu tiên ở làng | · | hoàn thành ngày đầu tiên | · |

Kết chương: Bạn đã có chỗ ngủ, một cái cuốc và một hạt giống biết nói. Chưa biết nhiều hơn thế, nhưng đủ để bắt đầu.

Thưởng chương: 80 vàng, 2 Thuốc hồi máu

### Chương 2 · Lira  `lamp_lira`
Cần xong trước: `lamp_wake`

> Mở đầu: Một cô bé chạy ra đón bạn như đã đợi từ rất lâu. Bạn có một đứa em gái, bạn biết thế. Nhưng khuôn mặt này, bạn chỉ nhận ra từng mảnh.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nói chuyện với Lira ở làng | Lira | chờ lựa chọn "lira_met" trong hội thoại | · |
| 2 | 💬 Trò chuyện | Xoay ba ký hiệu quanh ngọn đèn giữa làng | · | chờ lựa chọn "solved:lamp_glyphs" trong hội thoại | · |
| 3 | 🎒 Thu thập | Chặt gỗ làm 20 tấm ván để dựng chỗ ngủ cho Lira | · | có 20 Ván gỗ | · |
| 4 | 💬 Trò chuyện | Nói chuyện với Lira bên ngọn đèn | Lira | chờ lựa chọn "lira_teach1" trong hội thoại | · |

Kết chương: Lira cười. Bạn chưa hiểu vì sao nhìn nụ cười ấy lại thấy lo.

Thưởng chương: 120 vàng

### Chương 3 · Người ở bìa rừng  `lamp_village`
Cần xong trước: `lamp_lira`

> Mở đầu: Lira đã có chỗ ngủ, và tin lan nhanh. Ở bìa rừng có một ông già đã nhìn bạn từ xa mấy ngày nay.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Tìm Valdor ở bìa rừng (phía đông bắc làng) | Valdor | chờ lựa chọn "glove_given" trong hội thoại | · |
| 2 | 💬 Trò chuyện | Thử Găng Ấn ở ngọn đèn: kéo tảng đá, xoay tấm gương | Valdor | chờ lựa chọn "solved:glove_trial" trong hội thoại | · |

Kết chương: Chiếc găng vừa vặn tới mức đáng ngờ. Bạn bắt đầu tự hỏi mình từng làm nghề gì.

Thưởng chương: 150 vàng

### Chương 4 · Đêm Thanh Vệ  `lamp_night`
Cần xong trước: `lamp_village`

> Mở đầu: Kael chặn bạn lại trên đường về, mặt tái. Ông nói Giáo hội đã cử người tới làng.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nghe Kael nói về những người mới tới | Kael | chờ lựa chọn "warned" trong hội thoại | · |
| 2 | 💬 Trò chuyện | Giữ yên làng trong đêm Thanh Vệ tới | · | chờ lựa chọn "night_done" trong hội thoại | · |

Kết chương: Thanh Vệ rút đi trước khi trời sáng. Trên tay bạn có một vết sáng, và cả làng đã nhìn thấy.

Thưởng chương: 200 vàng, 3 seed:ash_sprout

### Chương 5 · Sương đổi lối  `forest_mist`
Cần xong trước: `lamp_night`

> Mở đầu: Một người lạ tới cầu đá lúc sáng sớm, ướt sương, bảo đường ra các làng khác đã biến mất sau một đêm. Valdor nhìn về phía rừng và nói đã đến lúc bạn bước vào.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nghe người từ Làng Sương Mai kể chuyện ở cầu đá | · | chờ lựa chọn "mist_envoy" trong hội thoại | · |
| 2 | 🔨 Xây dựng | Dựng 4 đoạn rào quanh ruộng nhà để sương bớt lấn vào (phím K) | · | hoàn thành ngày đầu tiên | · |
| 3 | 💬 Trò chuyện | Xoay ba cột đá ở Cột đá ranh giới theo hướng Valdor đã chỉ | · | chờ lựa chọn "solved:pillars" trong hội thoại | · |
| 4 | 💬 Trò chuyện | Nhìn người vừa lao ra khỏi cột thứ ba | · | chờ lựa chọn "rook_seen" trong hội thoại | · |
| 5 | 📍 Đến nơi | Chạy theo Rook tới Hang giấu của Rook, né Thanh Vệ đang đuổi | · | đến Hang giấu của Rook | · |
| 6 | 💬 Trò chuyện | Quyết định làm gì với Rook và cái túi | · | chờ lựa chọn "rook_met" trong hội thoại | · |

Kết chương: Ba cột đã thẳng hàng, sương rút bớt. Phía sau cột thứ ba có một người vừa chạy vừa ôm cái túi, và Thanh Vệ đuổi sát gót.

Thưởng chương: 150 vàng

### Chương 6 · Con rắn không muốn nhớ  `forest_veyra`
Cần xong trước: `forest_mist`

> Mở đầu: Dấu vết sương dẫn xuống phía nam, tới một thung rừng nơi mọi cột đá đều chỉ về cùng một chỗ.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Tới Thung của Veyra, nơi Veyra nằm | · | đến Thung của Veyra | · |
| 2 | 💬 Trò chuyện | Nói chuyện với Veyra | Veyra | chờ lựa chọn "veyra_end" trong hội thoại | · |

Kết chương: Dù bạn chọn cách nào, khu rừng đã khác đi. Một số thứ không quay lại như cũ.

Thưởng chương: 250 vàng

### Chương 7 · Cột đá thứ mười hai  `forest_stone`
Cần xong trước: `forest_veyra`

> Mở đầu: Cột đá cổ nhất nằm ở phía bắc, và nó chỉ hiện ra vào một lúc rất cụ thể.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nghe chỉ dẫn về cột đá cổ nhất | · | chờ lựa chọn "stone_told" trong hội thoại | · |
| 2 | 💬 Trò chuyện | Tìm cột thứ mười hai ở Cột đá thứ mười hai vào giữa đêm | · | chờ lựa chọn "solved:twelfth_pillar" trong hội thoại | · |
| 3 | ⚔️ Chiến đấu | Đẩy lùi 5 Thanh Vệ đang phá cột quanh thung | · | hạ Thanh Vệ ×5 | · |
| 4 | 💬 Trò chuyện | Đọc câu khắc trên cột cùng Valdor | Valdor | chờ lựa chọn "prophecy_1" trong hội thoại | · |
| 5 | 💬 Trò chuyện | Nói chuyện với Lira khi về làng | Lira | chờ lựa chọn "lira_teach2" trong hội thoại | · |

Kết chương: Câu tiên tri đầu đã được đọc, và nó nói về cái cổng dưới chân làng bạn. Trong rừng, ai đó còn thì thầm một cái tên: Đầm. Nước nhớ.

Thưởng chương: 300 vàng, 1 Giáp da Veyra, 📜 Trang nhật ký của Han, nét chữ vội

### Chương 8 · Xác không còn lửa  `swamp_body`
Cần xong trước: `forest_stone`

> Mở đầu: Sáng nọ, người ta tìm thấy một người chết ở rìa làng. Kael đứng bên cái xác, mặt không còn chút mệt mỏi quen thuộc.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Đến xem người được tìm thấy ở rìa làng | · | chờ lựa chọn "body_found" trong hội thoại | · |
| 2 | 💬 Trò chuyện | Xem xét hiện trường ở Bãi sông nơi tìm thấy Torvin | · | chờ lựa chọn "solved:deduction" trong hội thoại | · |
| 3 | 💬 Trò chuyện | Nghe người của Orrin báo về nước đầm | · | chờ lựa chọn "water_warn" trong hội thoại | · |

Kết chương: Nạn nhân bị đưa tới đầm, rồi bị đưa về lại làng. Ai đó muốn người ta thấy.

Thưởng chương: 200 vàng

### Chương 9 · Nước nhớ sông  `swamp_water`
Cần xong trước: `swamp_body`

> Mở đầu: Nước đầm đổi màu, và dân ven đầm đổi theo. Orrin gửi lời nhắn: có thứ gì đó bên dưới.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Tới Lều ẩn sĩ, nơi Orrin ở | · | đến Lều ẩn sĩ | · |
| 2 | 💬 Trò chuyện | Gặp người lai đầu tiên ở đầm | · | chờ lựa chọn "neris_met" trong hội thoại | · |
| 3 | 💬 Trò chuyện | Pha nước lọc theo công thức của Orrin (cần 2 than, 1 thảo dược, 3 đá) | · | chờ lựa chọn "solved:filter_water" trong hội thoại | · |
| 4 | 📍 Đến nơi | Tìm cửa hầm ở Cửa hầm dưới đầm | · | đến Cửa hầm dưới đầm | · |
| 5 | 💬 Trò chuyện | Nghe Kael nói về đêm nay | Kael | chờ lựa chọn "raid_warned" trong hội thoại | · |
| 6 | ⚔️ Chiến đấu | Đẩy lùi 6 Người lai mất kiểm soát tấn công làng, chúng chỉ ra vào ban đêm | · | hạ Người lai mất kiểm soát ×6 | · |
| 7 | 💬 Trò chuyện | Xem làng sau đêm bầy lai tấn công | · | chờ lựa chọn "raid_done" trong hội thoại | · |

Kết chương: Công trình dưới đầm có thật, và nó mang dấu của một người chưa ai gọi tên. Đêm tới, những thứ nó tạo ra đã tìm tới làng.

Thưởng chương: 300 vàng

### Chương 10 · Mẹ Đầm  `swamp_mother`
Cần xong trước: `swamp_water`

> Mở đầu: Nước đầm dẫn về một vũng sâu, nơi Mẫu Thủy nằm, đau và nửa tỉnh.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Tới Vũng nước của Mẹ Đầm, nơi Naiya nằm | · | đến Vũng nước của Mẹ Đầm | · |
| 2 | 💬 Trò chuyện | Nói chuyện với Naiya | Naiya | chờ lựa chọn "naiya_end" trong hội thoại | · |
| 3 | 💬 Trò chuyện | Nghe Orrin đọc dòng chảy | Orrin | chờ lựa chọn "vein_known" trong hội thoại | · |

Kết chương: Dòng nước đã khác, theo cách mà bạn chọn. Orrin nhìn bạn thật lâu rồi hỏi bạn có nhớ mình từng đọc câu này chưa.

Thưởng chương: 400 vàng

### Chương 11 · Người ra lệnh  `swamp_order`
Cần xong trước: `swamp_mother`

> Mở đầu: Bạn về làng và thấy cờ đen buộc trước một cửa nhà. Án mạng thứ hai.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Xem người chết thứ hai | · | chờ lựa chọn "second_body" trong hội thoại | · |
| 2 | 💬 Trò chuyện | Nói chuyện với Kael | Kael | chờ lựa chọn "kael_said" trong hội thoại | · |
| 3 | 💬 Trò chuyện | Nói chuyện với Lira | Lira | chờ lựa chọn "lira_teach3" trong hội thoại | · |

Kết chương: Bạn giữ một điều cho riêng mình. Orrin nói khẽ trước khi bạn rời đầm: "Núi nhớ lửa. Có kẻ đang đào dưới núi."

Thưởng chương: 500 vàng, 📜 Trang nhật ký của Han, mực lem

### Chương 12 · Tiếng đào dưới núi  `crag_dig`
Cần xong trước: `swamp_order`

> Mở đầu: Tor không về làng ba ngày. Từ phía núi vọng về tiếng đập đều như nhịp tim.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nghe tin về Tor | · | chờ lựa chọn "tor_missing" trong hội thoại | · |
| 2 | 📍 Đến nơi | Tới Cửa cỗ máy đá | · | đến Cửa cỗ máy đá | · |
| 3 | 💬 Trò chuyện | Cân ba đĩa trước cỗ máy (cần 3 đá, 1 quặng sắt, 2 than) | · | chờ lựa chọn "solved:scale_machine" trong hội thoại | · |
| 4 | 💬 Trò chuyện | Chỉnh ba tấm gương ở Sảnh gương bằng Găng Ấn | · | chờ lựa chọn "solved:mirror_hall" trong hội thoại | · |
| 5 | 💬 Trò chuyện | Nói chuyện với người áo xám ở cỗ máy | · | chờ lựa chọn "machine_choice" trong hội thoại | · |

Kết chương: Cỗ máy đã được quyết định số phận. Dưới hầm có người đang chờ.

Thưởng chương: 400 vàng

### Chương 13 · Người dưới hầm  `crag_trapped`
Cần xong trước: `crag_dig`

> Mở đầu: Hầm sập từng mảng. Dưới đáy có tiếng người gõ vào đá.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Xuống Đáy hầm | · | đến Đáy hầm | · |
| 2 | 💬 Trò chuyện | Cứu những người bị kẹt | · | chờ lựa chọn "rescue" trong hội thoại | · |
| 3 | 📍 Đến nơi | Tới Tim núi, nơi Ordun bị trói vào cỗ máy | · | đến Tim núi | · |
| 4 | 💬 Trò chuyện | Nói chuyện với Ordun | Ordun | chờ lựa chọn "ordun_end" trong hội thoại | · |

Kết chương: Ordun đã nói hết câu mà Naiya bắt đầu. Skadira đang chờ trên đỉnh.

Thưởng chương: 600 vàng, 1 Giáp Ordun

### Chương 14 · Người trên đỉnh  `crag_peak`
Cần xong trước: `crag_trapped`

> Mở đầu: Trên đỉnh băng có một người đàn bà biết nhiều hơn bà nói.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Leo tới Đỉnh băng | · | đến Đỉnh băng | · |
| 2 | 💬 Trò chuyện | Trả lời Skadira bằng hành động, không bằng lời | · | chờ lựa chọn "solved:silence_trial" trong hội thoại | · |
| 3 | 💬 Trò chuyện | Nhìn điều Skadira cho bạn thấy | · | chờ lựa chọn "vision_seen" trong hội thoại | · |
| 4 | 💬 Trò chuyện | Nói chuyện với Lira khi xuống núi | Lira | chờ lựa chọn "lira_teach4" trong hội thoại | · |

Kết chương: Trên đường xuống núi, Lira ngất đi. Bạn bế cô lên, bàn tay cô lạnh như đá, và ngực không đập.

Thưởng chương: 800 vàng, 2 seed:stone_bloom, 📜 Trang nhật ký của Han, nét chữ cứng

### Chương 15 · Lira mờ đi  `ash_fade`
Cần xong trước: `crag_peak`

> Mở đầu: Lira tỉnh dậy trong tay Ilva, nhẹ như không có sức nặng. Ilva nhìn bạn và không nói gì.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Chờ Ilva khám cho Lira | · | chờ lựa chọn "exam_done" trong hội thoại | · |
| 2 | 💬 Trò chuyện | Nghe Ilva nói sự thật | Ilva | chờ lựa chọn "truth_told" trong hội thoại | · |
| 3 | 💬 Trò chuyện | Cho Lira ăn bất cứ món gì để giữ Mạch (tab Nuôi Lira) | · | chờ lựa chọn "lira_fed" trong hội thoại | · |

Kết chương: Ilva đã nói hết. Bạn không tin, nhưng bạn không còn lý do để không tin.

Thưởng chương: 300 vàng

### Chương 16 · Đồng Tro  `ash_field`
Cần xong trước: `ash_fade`

> Mở đầu: Valdor bảo ở phía nam có một con rồng giữ ngọn lửa đầu tiên của thế giới, và có thể có cách nuôi Lira mà không hại ai.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nghe Valdor nói về Đồng Tro | Valdor | chờ lựa chọn "ash_go" trong hội thoại | · |
| 2 | 📍 Đến nơi | Tới Cổng vào Đồng Tro | · | đến Cổng vào Đồng Tro | · |
| 3 | 💬 Trò chuyện | Vượt qua các tượng đá ở Cánh đồng tượng đá bằng cử chỉ, không bằng đòn đánh | · | chờ lựa chọn "solved:statue_law" trong hội thoại | · |
| 4 | 💬 Trò chuyện | Ngủ một đêm ở Chỗ cắm trại trong tro | · | chờ lựa chọn "dream_seen" trong hội thoại | · |
| 5 | 💬 Trò chuyện | Đối chiếu bảy mảnh ký ức ở Chỗ cắm trại trong tro | · | chờ lựa chọn "solved:seven_shards" trong hội thoại | · |

Kết chương: Ký ức của bạn không nguyên vẹn. Ba mảnh giả, và bạn không biết ai đã bịa ra chúng.

Thưởng chương: 400 vàng

### Chương 17 · Con rồng bị giữ  `ash_dragon`
Cần xong trước: `ash_field`

> Mở đầu: Ngọn lửa đầu tiên cháy giữa Đồng Tro, và một người đàn bà khổng lồ bị xích vào đó.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Tới ngọn lửa đầu tiên ở Đền tro | · | đến Đền tro | · |
| 2 | 💬 Trò chuyện | Nói chuyện với Kalrath | Kalrath | chờ lựa chọn "kalrath_end" trong hội thoại | · |

Kết chương: Kalrath đã nói hết lời thề của cô. Còn bạn đã chọn.

Thưởng chương: 600 vàng, 1 seed:dragon_fire

### Chương 18 · Ký ức thật đầu tiên  `ash_memory`
Cần xong trước: `ash_dragon`

> Mở đầu: Kalrath đưa bạn một cái vảy còn ấm, và bảo hãy nhìn vào nó.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nhìn vào vảy ký ức | · | chờ lựa chọn "scale_seen" trong hội thoại | · |
| 2 | 💬 Trò chuyện | Cho Lira chạm vào vảy | Lira | chờ lựa chọn "lira_teach5" trong hội thoại | · |
| 3 | 💬 Trò chuyện | Nghe Lira nói điều em nhớ | · | chờ lựa chọn "hook4" trong hội thoại | · |

Kết chương: Lira tỉnh dậy và nói: "Em nhớ cái bàn. Bàn đá. Anh cầm dao." Bạn đóng băng.

Thưởng chương: 800 vàng, 1 Vảy ký ức, 📜 Trang nhật ký của Han, giấy cháy xém mép

## 3. Hội thoại và rẽ nhánh

### `wake_scene` · Ilva
Mở khi truyện ở bước `lamp_wake/wake`.

[n1] (bắt đầu) Ilva: "Bạn tỉnh dậy trên một con đường đá. Người ê ẩm, đầu trống rỗng. Bạn thử nhớ tên mình và không có gì hiện lên."
  1. "Ngồi dậy." → [n2]

[n2] Ilva: "Trong túi áo có một lá thư gấp tư. Nét chữ nghiêng nghiêng, trẻ con: "Em ở làng có ngọn đèn. Về với em đi." Bạn nhìn nét chữ lâu hơn cần thiết. Nó quen, dù bạn không biết vì sao."
  1. "Gấp thư lại, đi theo con đường." → [n3] _(thưởng 📜 Trang nhật ký của Han, ngày thứ ba)_

[n3] Ilva: "Cuối đường có một ngôi làng, và giữa làng có một ngọn đèn nhỏ vẫn cháy. Bạn bước tới."
  1. "Đi tiếp." ⏹ kết thúc _(đặt `wake_done=yes`)_


### `gate_scene` · Kael
Mở khi truyện ở bước `lamp_wake/gate`.

[g1] (bắt đầu) _(angry)_ Kael: "Đứng lại. Giấy tờ đâu?"
  1. "Tôi không có." → [g2]
  2. "Tôi nhận được một lá thư. Em gái tôi ở làng này." → [g2b]

[g2] _(angry)_ Kael: "Không có. Tay áo bạn có dấu đóng của tù đày. Đáng lẽ tôi phải đuổi bạn đi."
  1. "Tôi chỉ muốn tìm người nhà." → [g3]

[g2b] Kael: "Em gái. Làng này không có đứa trẻ nào mới tới. Nhưng nhìn bạn thì... thôi."
  1. "Cho tôi vào xem." → [g3]

[g3] Kael: "Người này tôi nhận, Kael."
  1. "..." → [g4]

[g4] Kael: "Bà chắc không? Bà không biết người ta từ đâu tới."
  1. "..." → [g5]

[g5] Kael: "Chắc. Mở rào đi."
  1. "..." → [g6]

[g6] _(sad)_ Kael: "Được. Nhưng tôi sẽ để mắt tới bạn."
  1. "Cảm ơn." ⏹ kết thúc _(đặt `gate_passed=yes`; +1 thân thiết; thưởng )_


### `zeph_intro` · Zeph
Mở khi truyện ở bước `lamp_wake/zeph`.

[z1] (bắt đầu) _(smile)_ Zeph: "Chào buổi sáng! Tôi là Zeph. Đừng nhìn xuống nữa, tôi ở đây này, cạnh cái cuốc."
  1. "Một hạt giống biết nói?" → [z2]

[z2] _(smile)_ Zeph: "Chuẩn. Chuyện lạ nhất làng này, và chưa phải chuyện lạ nhất. Để tôi chỉ bạn làm vườn. Cái này là cuốc. Cuốc đất xong thì gieo hạt, gieo xong thì tưới, rồi chờ."
  1. "Rồi sao nữa?" → [z3]

[z3] _(angry)_ Zeph: "Rồi gặt, rồi nấu, rồi ăn, rồi có sức làm tiếp. Cả đời chỉ vậy thôi. À mà kia có con gà. Giết thử cho vui không?"
  1. "Thả nó đi." → [z4t]
  2. "Cho nó ăn ít hạt." → [z4k]
  3. "Bắt nó làm thịt." → [z4g]

[z4t] Zeph: "Thả à. Cũng được. Nó sẽ nhớ bạn một lúc."
  1. "Ừ." ⏹ kết thúc _(đặt `zeph_met=yes`, `chicken=spared`; thưởng )_

[z4k] _(smile)_ Zeph: "Cho ăn luôn hả. Nó sẽ theo bạn cả ngày, chờ mà xem."
  1. "Ừ." ⏹ kết thúc _(đặt `zeph_met=yes`, `chicken=fed`; thưởng )_

[z4g] _(angry)_ Zeph: "Ha. Bạn làm được việc đấy. Tôi nói thật."
  1. "Ừ." ⏹ kết thúc _(đặt `zeph_met=yes`, `chicken=killed`; thưởng )_


### `lira_meet` · Lira
Mở khi truyện ở bước `lamp_lira/meet`.

[l1] (bắt đầu) _(smile)_ Lira: "Về rồi hả! Em đợi mãi. Em cứ sợ không ai tới."
  1. "Em là Lira?" → [l2]
  2. "Em đợi từ bao giờ?" → [l2]

[l2] Lira: "Sao hỏi lạ vậy. Em là em chứ ai."
  1. "Xin lỗi. Tôi quên nhiều thứ." → [l3]

[l3] Lira: "Không sao. Em nhớ giùm cho. Mình nấu gì ăn đi... à, thôi, em no rồi."
  1. "Em ăn chút gì đi." → [l4]
  2. "Vậy ra ruộng với tôi." → [l4]

[l4] _(smile)_ Lira: "Ngoài ruộng có góc cây mình hay ngồi, ngày xưa. Mình ra đó đi."
  1. "Ừ." ⏹ kết thúc _(đặt `lira_met=yes`; +2 thân thiết; thưởng )_


### `lira_lamp` · Lira
Mở khi truyện ở bước `lamp_lira/glyphs`.

[a1] (bắt đầu) Lira: "Lira kéo tay bạn tới ngọn đèn giữa làng, rồi ngồi xuống chỉ vào nền đá."
  1. "Ngồi xuống cạnh em." → [a2]

[a2] _(sad)_ Lira: "Nghe kỹ đi. Dưới này có người khóc."
  1. "Bạn áp tai xuống đá." → [a3]

[a3] Lira: "Bạn không nghe thấy gì. Nhưng nền đá khẽ sáng lên, và một hình khắc hiện ra: một đám đông đứng quanh một ngọn lửa, và một người đứng riêng ở ngoài."
  1. "Lần theo nét khắc." → [a4] _(thưởng )_

[a4] Lira: "Cuốn Sổ điều tra trong túi tự mở ra một trang mới: Biên Niên Sử Gãy, 1/36. Dòng đầu viết: có ai đó đã khắc lại một câu chuyện từ trước cả khế ước. Hãy gom các mảnh."
  1. "Tiếp tục." → [a5]

[a5] _(smile)_ Lira: "Ba cái ký hiệu quanh đèn xoay được đó. Em hát cho nghe nhịp, nặng, êm, rồi sáng."
  1. "Ghi nhớ." ⏹ kết thúc _(đặt `lira_lamp_intro=yes`)_


### `lira_teach1` · Lira
Mở khi truyện ở bước `lamp_lira/teach`.

[t1] (bắt đầu) Lira: "Hồi nãy có người lạ đứng ở cầu, không có giấy. Em thấy họ run. Em dắt họ vào được không?"
  1. "Được. Ai cũng cần chỗ ấm." → [t2a]
  2. "Không. Ở đây phải có giấy." → [t2b]
  3. "Em đừng nói với ai, cứ dắt họ đi vòng." → [t2c]

[t2a] _(smile)_ Lira: "Em biết mà. Em sẽ dắt họ vào ngồi cạnh đèn."
  1. "Ừ." ⏹ kết thúc _(đặt `lira_teach1=tb`; +2 thân thiết)_

[t2b] _(sad)_ Lira: "Vậy hả. Thôi, em sẽ đứng nói chuyện với họ ở cầu."
  1. "Ừ." ⏹ kết thúc _(đặt `lira_teach1=td`; +1 thân thiết)_

[t2c] _(smile)_ Lira: "Hì. Em thích cách này hơn. Em sẽ không nói với ai hết."
  1. "Ừ." ⏹ kết thúc _(đặt `lira_teach1=pk`; +2 thân thiết)_


### `valdor_glove` · Valdor
Mở khi truyện ở bước `lamp_village/valdor`.

[v1] (bắt đầu) Valdor: "Cuối cùng bạn cũng tới. Ta thấy bạn đi ngang bìa rừng ba lần mà không dám bước vào. Ngồi đi, ta pha trà."
  1. "Ông biết tôi?" → [v2]
  2. "Tôi tới vì nghe nói ông biết đường." → [v2]

[v2] Valdor: "Ta biết một ít. Bạn không nhớ nhiều, đúng không? Đừng cố. Tay bạn biết làm gì thì cứ để nó làm. Đây, cầm lấy."
  1. "Nhận chiếc găng." → [v3] _(thưởng 1 Găng Ấn)_

[v3] Valdor: "Chiếc găng da khắc một vòng ký hiệu. Bạn xỏ tay vào mà không cần ai chỉ. Nó vừa như được may cho bạn."
  1. "Ừ." ⏹ kết thúc _(đặt `glove_given=yes`; +1 thân thiết)_


### `guard_warning` · Kael
Mở khi truyện ở bước `lamp_night/warning`.

[w1] (bắt đầu) _(sad)_ Kael: "Thanh Vệ tới làng. Họ tìm một đứa trẻ."
  1. "Họ tìm ai?" → [w2]
  2. "Làng này có đứa trẻ nào đâu." → [w2]

[w2] Kael: "Tôi cũng không biết. Họ không nói. Nhưng họ hỏi tên mọi người ở làng, và họ nhìn bạn lâu hơn mọi người."
  1. "Tôi hiểu." ⏹ kết thúc _(đặt `warned=yes`)_


### `night_scene` · Isolde
Mở khi truyện ở bước `lamp_night/night`.

[n1] (bắt đầu) Isolde: "Tiếng ủng gõ đều trên đá. Một hàng Thanh Vệ đi vào làng, đuốc cầm trên tay, áo choàng xám. Dân làng đóng cửa từng nhà."
  1. "Đứng chờ ở cổng làng." → [n2]

[n2] Isolde: "Tôi là Isolde, Pháp quan của Hội đồng. Có một đứa trẻ không nên xuất hiện ở làng này. Tôi muốn xem mọi nhà."
  1. "Tôi dẫn các vị đi." → [n3]
  2. "Làng này không có đứa trẻ nào." → [n3]

[n3] Isolde: "Tay áo bạn có dấu tù đày. Cho tôi một giọt máu của bạn, để xác minh thôi."
  1. "Được." → [n4]
  2. "Không." → [n4]

[n4] Isolde: "Isolde lấy máu bằng một mũi kim bạc, nhìn nó rất lâu rồi cất vào ống thủy tinh. Cô nói khẽ: "Tôi sẽ quay lại." Rồi Thanh Vệ rút đi."
  1. "Nhìn họ đi." → [n5]

[n5] Isolde: "Ngọn đèn rung lên. Trên mu bàn tay bạn hiện ra một vết sáng như móc câu. Ilva tái mặt: "Người ta nói người mang dấu này sẽ phá khế ước.""
  1. "Nhìn bàn tay." → [n6] _(thưởng )_

[n6] _(sad)_ Isolde: "Có một bài ca cổ gồm mười hai câu. Bà chưa nghe trọn câu nào. Nhưng bà biết nó nhắc tới người như con."
  1. "Tôi sẽ tìm hiểu." ⏹ kết thúc _(đặt `night_done=yes`; thưởng )_


### `mist_scene` · Valdor
Mở khi truyện ở bước `forest_mist/envoy`.

[m1] (bắt đầu) Valdor: "Sáng sớm, một người lạ đứng khựng ở đầu cầu đá, áo ướt sương, giày dính bùn. Ông ta nhìn ngọn đèn như nhìn một cái neo. "Làng Sương Mai," ông nói. "Đường ra ba làng bên biến mất sau một đêm. Tôi đi vòng hai ngày, đường mòn cứ dẫn tôi về lại chỗ cũ.""
  1. "Ông ngồi nghỉ đi." → [m2]

[m2] Valdor: "Hừ. Ranh giới lại dịch. Ta đoán trước rồi. Sương đã lấn vào ruộng làng bạn, nên dựng vài đoạn rào quanh ruộng trước đã, sương ghét thứ nằm ngang. Xong rồi thì đi với ta vào rừng, bạn sẽ hiểu nó nhanh hơn nghe kể."
  - nếu `{"faction":"gh"}`: "Hừ. Ranh giới lại dịch. Áo bạn có dấu của Hội đồng, nên chắc bạn đã biết. Dựng vài đoạn rào quanh ruộng trước, sương ghét thứ nằm ngang. Xong rồi vào rừng với ta, và đừng khoe cái dấu ấy ở đó."
  - nếu `{"faction":"hk"}`: "Hừ. Ranh giới lại dịch. Bạn đi cùng người của Hội kín nhiều, ta thấy. Dựng vài đoạn rào quanh ruộng trước, sương ghét thứ nằm ngang. Xong rồi vào rừng với ta."
  - nếu `{"faction":"dl"}`: "Hừ. Ranh giới lại dịch. Cả Hội Làng đang lo, ta thấy. Dựng vài đoạn rào quanh ruộng trước, sương ghét thứ nằm ngang, rồi vào rừng với ta."
  - nếu `{"faction":"ht"}`: "Hừ. Ranh giới lại dịch. Hội Thợ chắc đã bán được nhiều ván tuần này. Dựng vài đoạn rào quanh ruộng trước, sương ghét thứ nằm ngang, rồi vào rừng với ta."
  1. "Ranh giới nào?" → [m3]
  2. "Đi thôi." → [m3]

[m3] Valdor: "Trong rừng có những cột đá cổ khắc ký hiệu. Khi khế ước còn vững, chúng thẳng hàng và đường mòn nằm đúng chỗ. Giờ chúng xoay lệch hết. Cột thứ nhất phải nhìn về làng, vì làng là nhà. Cột thứ hai nhìn về phía mặt trời mọc, vì sương luôn tan từ đó. Cột thứ ba nhìn về thung con rắn nằm, ở phía nam. Ta chỉ nói một lần."
  1. "Tôi nhớ rồi." ⏹ kết thúc _(đặt `mist_envoy=yes`; +1 thân thiết; thưởng )_


### `veyra_talk` · Veyra
Mở khi truyện ở bước `forest_veyra/parley`.

[v1] (bắt đầu) Veyra: "Cả khu rừng nằm trong vòng một con rắn khổng lồ. Thân nó là những cột đá bạn vừa xoay, vảy nó là rễ cây cuộn ngang dọc. Đầu nó đặt xuống đất, như người mệt đặt đầu xuống gối. Một con mắt mở ra."
  1. "Tiến lại gần." → [v2]

[v2] _(sad)_ Veyra: "Kẻ làm rạn ranh giới. Ta nhận ra mùi của ngươi. Đừng sợ, ta không còn sức để cắn."
  1. "Tôi chưa làm gì cả." → [v3]
  2. "Kẻ làm rạn ranh giới? Tôi sao?" → [v3]

[v3] Veyra: "Ngươi chưa nhớ. Cũng được. Ranh giới của ta giữ bằng cống phẩm: mỗi mùa, làng nào giữ lời thì để lại một thứ cho rừng. Gần đây cống phẩm ngọt hơn trước. Ngọt tới mức ta no mà không khỏe. Ta không biết vì sao."
  1. "Ai mang cống phẩm tới?" → [v4] _(thưởng )_
  2. "Cô định làm gì?" → [v4] _(thưởng )_
  3. "Hội Làng cần rừng đứng yên." → [v3d] _(cần {"faction":"dl"})_
  4. "Hội đồng cử tôi tới đo ranh giới." → [v3g] _(cần {"faction":"gh"})_
  5. "Tôi mang lời hỏi thăm của một kẻ trộm hạt giống." → [v3h] _(cần {"faction":"hk"})_
  6. "Tôi tới hỏi giá chiếc nanh của cô." → [v3t] _(cần {"faction":"ht"})_

[v4] _(sad)_ Veyra: "Ta nằm đây đếm các cột, thế thôi. Còn ngươi tới để làm gì? Nói thật. Ta nghe được."
  1. "Tôi tới để lấy nanh của cô." → [v5k]
  2. "Tôi tới xem cô ra sao rồi đi." → [v5s]
  3. "Tôi muốn giúp ranh giới đứng lại." → [v5b]

[v5s] _(smile)_ Veyra: "Xem ta ra sao. Lâu lắm rồi chưa ai hỏi ta câu đó. Ta ổn, theo kiểu một con rắn sắp tắt. Cầm lấy mấy hạt này, ta không dùng nữa."
  1. "Nhận hạt giống." ⏹ kết thúc _(đặt `veyra_end=spare`; +2 thân thiết; thưởng 2 seed:serpent_root)_

[v5k] Veyra: "Con rắn nhìn bạn rất lâu. "Ngươi nói thật," cô nói. "Hiếm lắm." Cô không cựa quậy. Bạn không nhớ mình đã rút dao từ lúc nào."
  1. "Làm đi." → [v6k]
  2. "Khoan. Tôi nghĩ lại." → [v4]

[v6k] Veyra: "Chiếc nanh rơi xuống nền đất với một tiếng khô. Các cột đá bắt đầu nghiêng. Sương ngoài rừng quay nhanh hơn rồi tan thành từng mảng. Ở bìa rừng có thứ gì đó nứt ra, nhỏ, đen, chưa lớn."
  1. "Nhặt chiếc nanh." ⏹ kết thúc _(đặt `veyra_end=kill`; thưởng 1 Nanh Veyra)_

[v5b] Veyra: "Giúp ta? Ranh giới không đứng lại bằng lời tử tế. Nó đứng lại bằng lời hứa. Trả lời một câu rồi hứa một điều có thật. Cái gì càng dài thì càng cắt ngắn ta?"
  1. "Một sợi dây." → [v5n]
  2. "Lời hứa." → [v5y]
  3. "Con đường." → [v5n]

[v5n] _(sad)_ Veyra: "Không. Nghĩ lại đi."
  1. "Để tôi nghĩ lại." → [v5b]

[v5y] _(smile)_ Veyra: "Đúng. Lời hứa dài ra thì đời ta ngắn lại, và ta chịu được. Giờ hứa đi. Hứa điều ngươi làm được: trả lại cho rừng mười khúc gỗ ngươi đã lấy."
  1. "Tôi hứa. (trả 10 gỗ)" → [v6b] _(trả 10 Gỗ)_
  2. "Tôi chưa đủ gỗ. Để tôi quay lại sau." ↩ đóng, mở lại được

[v6b] _(smile)_ Veyra: "Một lời hứa có thật nặng hơn một nghìn lời tốt. Từ giờ ta đứng ở đây. Đường sẽ mở lại, từ từ. Còn cái vảy này, giữ lấy. Nó đã rụng từ lâu, chỉ chờ người cầm."
  1. "Cảm ơn cô." ⏹ kết thúc _(đặt `veyra_end=bond`; +3 thân thiết; thưởng 1 Vảy Veyra)_

[v3d] _(smile)_ Veyra: "Làng ngươi nghe được tiếng ta qua đất. Chuyện đó ta biết. Làng nào chịu hứa với rừng thì rừng nhớ."
  1. "Cô nói tiếp đi." → [v4] _(+1 thân thiết)_

[v3g] _(sad)_ Veyra: "Hội đồng đã cử nhiều người. Ai cũng mang cái thước và không ai mang lời hứa. Ngươi có mang không?"
  1. "Để tôi nghĩ." → [v4]

[v3h] _(smile)_ Veyra: "Kẻ trộm hạt của ta, hả. Cậu ta bảo nó cần để cứu người. Ta biết. Ta đã để cậu ta lấy, và ta không bắt lỗi."
  1. "Cậu ta nợ cô một lời cảm ơn." → [v4] _(+1 thân thiết)_

[v3t] _(angry)_ Veyra: "Giá của ta không đo bằng vàng. Ta nhìn ngươi lâu rồi, ngươi có nhiều thứ để bán, nhưng chưa có thứ nào để cho."
  1. "Tôi hiểu." → [v4]


### `stone_scene` · Valdor
Mở khi truyện ở bước `forest_stone/stone`.

[s1] (bắt đầu) Valdor: "Trước khi bạn rời thung, Veyra hạ đầu xuống nền đất, chỉ đuôi về phía bắc. "Cột cổ nhất ở kia," cô nói. "Câu đầu tiên khắc ở đó. Nhưng cột thứ mười hai chỉ hiện khi trăng đứng.""
  - nếu `{"flag":"veyra_end","is":"kill"}`: "Khi các cột đá nghiêng hết, Valdor đứng nhìn rất lâu. "Còn một cột ở phía bắc," ông nói. "Cột cổ nhất. Con rắn từng kể với ta rằng nó chỉ hiện khi trăng đứng. Giờ chỉ còn bạn và ta biết chuyện đó.""
  1. "Trăng đứng là lúc nào?" → [s2]

[s2] Valdor: "Trăng đứng là lúc trăng lên tới đỉnh, giữa đêm, trời không gió. Bạn ra đó đúng lúc ấy. Ban ngày chỉ có đất trống thôi. Ta ở lại coi đường."
  - nếu `{"faction":"gh"}`: "Trăng đứng là lúc trăng lên tới đỉnh, giữa đêm, trời không gió. Bạn ra đó đúng lúc ấy. Nếu Thanh Vệ hỏi, đừng nói ta chỉ."
  - nếu `{"faction":"hk"}`: "Trăng đứng là lúc trăng lên tới đỉnh, giữa đêm, trời không gió. Bạn ra đó đúng lúc ấy. Nếu có người của Rook đi cùng thì càng tốt."
  - nếu `{"faction":"dl"}`: "Trăng đứng là lúc trăng lên tới đỉnh, giữa đêm, trời không gió. Bạn ra đó đúng lúc ấy. Mang theo một bình trà, đêm rừng lạnh."
  - nếu `{"faction":"ht"}`: "Trăng đứng là lúc trăng lên tới đỉnh, giữa đêm, trời không gió. Bạn ra đó đúng lúc ấy. Mang theo búa, cột đá kia thích người biết dùng tay."
  1. "Tôi sẽ ra đó vào giữa đêm." ⏹ kết thúc _(đặt `stone_told=yes`; thưởng )_


### `prophecy_scene` · Valdor
Mở khi truyện ở bước `forest_stone/prophecy`.

[p1] (bắt đầu) Valdor: "Cột đá cổ nhất mọc từ nền đất như một ngón tay chỉ lên trời. Trên đó khắc một câu, nét chữ sâu và già: "Rắn cắn đuôi, ranh giới đổi hướng.""
  1. "Đọc tiếp." → [p2]

[p2] Valdor: "Bên dưới có một dòng khắc mới hơn, nét nông, vội, như ai đó khắc bằng mũi dao: "Cổng dưới ngọn đèn đã rạn từ lâu.""
  1. "Ai khắc dòng này?" → [p3]

[p3] Valdor: "Ta không biết. Nhưng ta biết ranh giới dịch vì sao rồi. Cái cổng dưới làng bạn nứt, và rừng, sương, con rắn, đều kéo theo nó. Nét chữ này nhìn quen, đúng không?"
  1. "Nhìn quen. Tôi không nhớ vì sao." → [p4] _(+1 thân thiết; thưởng )_

[p4] Valdor: "Giờ tới chiếc găng. Đưa đây. Ta chỉnh lại một vòng ký hiệu, để nó kéo được những thứ xa hơn tầm tay. Bạn sẽ cần nó khi gặp thứ gì đó chìm dưới nước."
  1. "Đưa găng." ⏹ kết thúc _(đặt `prophecy_1=yes`, `glove_reach=yes`)_


### `lira_teach2` · Lira
Mở khi truyện ở bước `forest_stone/lira`.

[l1] (bắt đầu) Lira: "Em nghe Valdor kể chuyện con rắn trong rừng. Một con rắn lớn như vậy mà lại buồn hả? Sao lại buồn?"
  1. "Vì nó mệt và cô đơn." → [l2a]
  2. "Vì người ta cứ lấy mà không chịu trả." → [l2b]
  3. "Vì nó cần đứng dậy mà chẳng ai dạy nó." → [l2c]

[l2a] _(smile)_ Lira: "Vậy mình ngồi với nó một lúc được không? Chỉ ngồi thôi cũng được mà."
  1. "Được." ⏹ kết thúc _(đặt `lira_teach2=tb`; +2 thân thiết)_

[l2b] Lira: "Vậy mình phải biết ai lấy, rồi bắt họ trả. Em ghi vào sổ nhé."
  1. "Ghi đi." ⏹ kết thúc _(đặt `lira_teach2=td`; +1 thân thiết)_

[l2c] _(smile)_ Lira: "Thế thì phải có người dạy nó. Em dạy được không? Em biết đứng dậy rồi."
  1. "Để xem." ⏹ kết thúc _(đặt `lira_teach2=pk`; +2 thân thiết)_


### `body_scene` · Kael
Mở khi truyện ở bước `swamp_body/found`.

[b1] (bắt đầu) Kael: "Torvin nằm ở bãi sông, mặt hướng lên trời như đang ngắm. Không vết thương lớn. Người đánh cá hiền nhất làng, cái người luôn để dành cho bạn con cá to nhất trong giỏ."
  1. "Lại gần." → [b2]

[b2] Kael: "Đừng giẫm vào. Ta đã canh từ sáng. Không có ai đi qua đây, ngoài chúng ta."
  1. "Ông mệt lắm sao?" → [b3]
  2. "Có gì lạ không?" → [b3]

[b3] Kael: "Tay ông cầm kiếm khẽ run. Dưới giày có bùn đen, thứ bùn chỉ thấy ở đầm. Ông nhìn theo ánh mắt bạn rồi nhún vai. "Ta đi tuần cả đêm. Bùn thì dính vào, có gì lạ.""
  1. "Ghi nhớ." ⏹ kết thúc _(đặt `body_found=yes`; thưởng )_


### `orrin_envoy` · Orrin
Mở khi truyện ở bước `swamp_body/envoy`.

[e1] (bắt đầu) Orrin: "Một người ướt sũng chạy tới cầu đá, thở không ra hơi. "Orrin nhờ báo. Nước đầm đổi màu rồi. Đừng ai uống." Nói xong, người ấy ngồi bệt xuống, và cánh tay lộ ra vài vảy mỏng."
  1. "Đưa nước cho người ấy." ⏹ kết thúc _(đặt `water_warn=yes`)_


### `neris_meet` · Neris
Mở khi truyện ở bước `swamp_water/neris`.

[n1] (bắt đầu) Neris: "Một bóng người co lại sau gốc cây, da nâu xanh, nhiều chỗ đã thành vảy. Người ấy giơ cả hai tay lên, như thể đã quen bị người lạ chĩa vũ khí vào mình."
  1. "Hạ tay xuống đi. Tôi không làm gì đâu." → [n2]
  2. "Giữ nguyên đó." → [n2g]

[n2] _(sad)_ Neris: "Bạn không giống những người mặc giáp. Tôi tên là Neris. Tôi nghĩ vậy. Người ta kêu tôi cái tên đó từ khi tôi thay da, còn tên cũ tôi quên mất."
  1. "Thanh Vệ có tìm bạn không?" → [n3]

[n3] Neris: "Có. Họ đi từng nhóm, có sổ ghi. Bạn muốn nghe tiếp thì ngồi xuống đã, đừng đứng cao như vậy."
  1. "Tôi sẽ không nói với họ." ⏹ kết thúc _(đặt `neris_met=hide`; +2 thân thiết)_
  2. "Tôi sẽ phải báo cho họ biết." ⏹ kết thúc _(đặt `neris_met=report`)_

[n2g] _(sad)_ Neris: "Rồi. Tôi đứng yên. Tôi đứng yên giỏi lắm."
  1. "Tôi chỉ muốn hỏi thôi." → [n2]


### `lab_scene` · Orrin
Mở khi truyện ở bước `swamp_water/lab`.

[x1] (bắt đầu) Orrin: "Dưới cửa hầm là một căn phòng đá, có mùi muối và thuốc. Dọc tường có những chiếc bàn trống, mỗi cái gắn bốn cái vòng da. Trên một bàn có cuốn sổ mở dở."
  1. "Đọc cuốn sổ." → [x2]

[x2] Orrin: "Sổ ghi tên và số, không bao giờ ghi ai đã đồng ý. Cuối mỗi trang có một ký hiệu bạn chưa thấy bao giờ, như một chữ viết vội của ai đó muốn giấu nét bút của mình."
  1. "Cất sổ vào túi." → [x3] _(thưởng )_

[x3] Orrin: "Trên tường sau chiếc bàn cuối có một mảnh khắc cũ, nằm lẫn trong gạch mới. Có thứ gì đó cũ hơn cả xưởng này."
  1. "Chép lại mảnh khắc." ⏹ kết thúc _(đặt `lab_seen=yes`; thưởng )_


### `kael_warn` · Kael
Mở khi truyện ở bước `swamp_water/warn`.

[k1] (bắt đầu) Kael: "Bầy lai từ xưởng sẽ ra ngoài khi trời tối. Ta thấy dấu chân gần bãi sông. Nhà Marta ở phía bắc làng, chỗ đó không có rào. Ít nhất sáu đoạn rào dựng ở đó trước khi trời tối, nếu không bà ấy chỉ còn mình ta lo."
  1. "Tôi sẽ lo phía bắc." → [k2]
  2. "Ông nghỉ đi, để tôi canh." → [k2]

[k2] Kael: "Nghỉ à. Ta nghe câu đó nhiều lần rồi. Đi đi, và đừng để ai thành xác sáng mai."
  1. "Được." ⏹ kết thúc _(đặt `raid_warned=yes`; +1 thân thiết)_


### `naiya_talk` · Naiya
Mở khi truyện ở bước `swamp_mother/naiya`.

[a1] (bắt đầu) Naiya: "Vũng nước sâu như một cái giếng không đáy. Giữa vũng, thân hình khổng lồ của một người đàn bà nằm nửa chìm, da chỗ xanh chỗ xám, tóc là rong rêu. Mắt bà mở, đục, nhưng nhìn thẳng vào bạn."
  1. "Tiến lại gần." → [a2]

[a2] _(sad)_ Naiya: "Ngươi tới để làm gì. Hay ngươi cũng mang theo thứ ngọt ngọt nữa?"
  1. "Thứ ngọt nào?" → [a3]

[a3] Naiya: "Mỗi tuần có người bỏ gì đó vào nước. Ta không thấy ai. Chỉ thấy vị đắng chạy từ phía đông. Nửa ta đau thật. Nửa ta nhớ rất rõ."
  1. "Tôi tới để lấy áo của bà." → [a4k]
  2. "Tôi chỉ muốn xem bà ra sao." → [a4s]
  3. "Tôi muốn làm sạch nước." → [a4b]
  4. "Hội Làng sẽ mang thuốc tới." → [a3d] _(cần {"faction":"dl"})_
  5. "Giáo hội sẽ lo chuyện nước đầm." → [a3g] _(cần {"faction":"gh"})_
  6. "Người của Hội kín đang đưa dân lai đi." → [a3h] _(cần {"faction":"hk"})_
  7. "Hội Thợ bán thuốc lọc, nếu bà cần." → [a3t] _(cần {"faction":"ht"})_

[a4k] Naiya: "Bà không trả lời, chỉ nhắm mắt. Bạn không nhớ mình đã rút dao từ lúc nào."
  1. "Làm đi." → [a5k]
  2. "Khoan. Tôi nghĩ lại." → [a3]

[a5k] Naiya: "Nước trong vũng ngừng chảy. Tấm áo ướt của bà nằm lại trên rong, và xa xa, khắp đầm, những người lai gục xuống cùng một lúc, nhẹ như thở ra."
  1. "Nhặt chiếc áo." ⏹ kết thúc _(đặt `naiya_end=kill`, `gone_neris=yes`; thưởng 1 Áo Nước Mẹ)_

[a4s] _(smile)_ Naiya: "Xem ta ra sao. Thôi được, thứ này ta không cần. Cầm lấy."
  1. "Nhận hạt giống." ⏹ kết thúc _(đặt `naiya_end=spare`; +2 thân thiết; thưởng 2 seed:night_lotus)_

[a4b] _(smile)_ Naiya: "Làm sạch. Nghe thì đơn giản. Cần tám nắm thảo dược và hai chén trà thảo mộc, đúng thứ ngươi vẫn mang trong túi. Nước nhớ, và nước tha thứ cho kẻ làm việc cực nhọc."
  1. "Tôi làm. (8 thảo dược, 2 trà)" ⏹ kết thúc _(đặt `naiya_end=bond`; +3 thân thiết; trả 8 Thảo dược, 2 Trà thảo dược; thưởng 1 seed:night_lotus)_
  2. "Tôi chưa đủ. Để tôi quay lại." ↩ đóng, mở lại được

[a3d] _(smile)_ Naiya: "Mang thuốc. Ngươi có biết thuốc nào sẽ làm sạch nước chưa? Ta nhìn thấy đôi tay biết nấu của ngươi rồi."
  1. "Tôi sẽ thử." → [a3] _(+1 thân thiết)_

[a3g] _(angry)_ Naiya: "Giáo hội. Phải, ta nhớ vị đắng của các ngươi. Nó đến từ phía đông, nơi các ngươi đặt xưởng."
  1. "Tôi nghe." → [a3]

[a3h] _(smile)_ Naiya: "Những đứa trẻ của ta. Ta cảm ơn ngươi. Cứ đưa chúng đi, ta chưa đủ sức giữ chúng."
  1. "Tôi nhớ." → [a3] _(+1 thân thiết)_

[a3t] _(sad)_ Naiya: "Bán. Ngươi nhìn nước ta rồi tính bao nhiêu vàng một chén. Ta không trách. Ta hỏi: ngươi muốn bán, hay muốn chữa?"
  1. "Để tôi nghĩ." → [a3]


### `vein_scene` · Orrin
Mở khi truyện ở bước `swamp_mother/reveal`.

[r1] (bắt đầu) Orrin: "Orrin ngồi xổm bên mép nước, ngón tay dài khô khốc nhúng xuống dòng, nhắm mắt. Một lúc lâu sau, ông ngẩng lên."
  1. "Ông thấy gì?" → [r2]

[r2] Orrin: "Dòng chảy ngược. Mạch của đầm bị rút ra khỏi đất, chạy sang phía xưởng, rồi bơm lại bằng thứ độc. Kẻ nào làm việc này hiểu sông còn rõ hơn ta."
  1. "Giáo hội?" → [r3]

[r3] Orrin: "Giáo hội, hoặc kẻ đứng sau họ. Còn câu này khắc ở đáy vũng, ngươi nghe thử: "Nước nhớ sông, núi nhớ lửa." Lạ nhỉ, ta tưởng nó chỉ là bài hát ru."
  1. "Ghi lại." ⏹ kết thúc _(đặt `vein_known=yes`; thưởng )_


### `second_body` · Kael
Mở khi truyện ở bước `swamp_order/second`.

[s1] (bắt đầu) Kael: "Cờ đen buộc trước cửa một ngôi nhà gần cầu đá. Người nằm trong nhà không còn thở, cổ tay trái có ba nhát cắt giống hệt Torvin. Kẻ đã làm việc này không vội."
  1. "Tìm trong túi áo người chết." → [s2]

[s2] Kael: "Trong túi áo có một mảnh đá nhỏ khắc chữ cổ, nét chữ như mảnh bạn thấy dưới đầm. Ở góc có ký hiệu cắt ba nhát, nhỏ xíu."
  1. "Cất mảnh đá." ⏹ kết thúc _(đặt `second_body=yes`; thưởng )_


### `kael_night` · Kael
Mở khi truyện ở bước `swamp_order/kael`.

[k1] (bắt đầu) _(sad)_ Kael: "Ta không ngủ được. Từ lâu rồi. Cứ nhắm mắt là thấy hai người đó, và ta không nhớ đã nhìn thấy họ ở đâu."
  1. "Ilva có đưa thuốc cho ông không?" → [k2] _(thưởng )_
  2. "Ông đã ở đâu đêm qua?" → [k2]

[k2] Kael: "Ilva giấu nhiều hơn bà nói. Ta không biết bà giấu gì, chỉ biết ta chưa bao giờ hỏi. Ta chưa nói điều này với ai, ngoại trừ bạn."
  - nếu `{"faction":"gh"}`: "Ilva giấu nhiều hơn bà nói. Ta không biết bà giấu gì, chỉ biết ta chưa bao giờ hỏi. Bạn là người của Hội đồng, nên ta sợ nói ra. Nhưng ta nói."
  - nếu `{"faction":"hk"}`: "Ilva giấu nhiều hơn bà nói. Ta không biết bà giấu gì, chỉ biết ta chưa bao giờ hỏi. Ta biết bạn qua lại với Rook. Ta không tố. Ta chỉ nói."
  - nếu `{"faction":"dl"}`: "Ilva giấu nhiều hơn bà nói. Ta không biết bà giấu gì. Bạn là người của Hội Làng, vậy bạn gần bà hơn ta. Nếu ai hỏi được bà, bạn hỏi được."
  - nếu `{"faction":"ht"}`: "Ilva giấu nhiều hơn bà nói. Ta không biết bà giấu gì, chỉ biết ta chưa bao giờ hỏi. Hội Thợ biết hết giá của thuốc trong làng này, đúng không?"
  1. "Tôi sẽ giữ điều đó cho riêng mình." ⏹ kết thúc _(đặt `kael_said=keep`; thưởng )_
  2. "Tôi sẽ kể với Lira." ⏹ kết thúc _(đặt `kael_said=lira`; thưởng )_
  3. "Tôi sẽ kể với Rook." ⏹ kết thúc _(đặt `kael_said=rook`; thưởng )_


### `lira_teach3` · Lira
Mở khi truyện ở bước `swamp_order/lira`.

[l1] (bắt đầu) Lira: "Trăng đã lên. Bạn ngồi cạnh Lira bên ngọn đèn và để ý dưới đất chỉ có một cái bóng, của bạn. Lira nhìn theo mắt bạn rồi nhìn đi chỗ khác. "Em nghe nói có người chết. Người chết đi đâu hả?""
  1. "Không ai biết chắc. Nhưng người ta nhớ họ." → [l2a] _(thưởng )_
  2. "Họ ngủ thôi, em đừng lo." → [l2b] _(thưởng )_
  3. "Đi ăn tối đi. Đến giờ rồi." → [l2c] _(thưởng )_

[l2a] _(smile)_ Lira: "Vậy mình phải nhớ cho thật kỹ. Em nhớ được mà."
  1. "Ừ." ⏹ kết thúc _(đặt `lira_teach3=tb`; +2 thân thiết)_

[l2b] Lira: "Ừ. Nhưng sao tay em lại lạnh hơn lúc nãy nhỉ."
  1. "Em đói đó." ⏹ kết thúc _(đặt `lira_teach3=td`; +1 thân thiết)_

[l2c] _(sad)_ Lira: "Dạ. Em quên mất mình đang hỏi gì rồi."
  1. "Ừ." ⏹ kết thúc _(đặt `lira_teach3=pk`; +1 thân thiết)_


### `raid_dawn` · Kael
Mở khi truyện ở bước `swamp_water/dawn`.

[d1] (bắt đầu) Kael: "Trời sáng. Bạn đi một vòng quanh làng. Còn nhà ai đứng, nhà ai trống thì chưa biết."
  - nếu `{"faction":"dl"}`: "Trời sáng. Bạn đi một vòng quanh làng. Từ xa đã thấy mấy nồi súp của Hội Làng còn khói trên bãi, người đứng quanh đó không ai ngủ. Còn nhà ai đứng, nhà ai trống thì chưa biết."
  - nếu `{"faction":"gh"}`: "Trời sáng. Bạn đi một vòng quanh làng, áo Thanh Vệ còn bám bùn. Hội đồng sẽ hỏi bạn về mọi mái nhà đêm qua. Còn nhà ai đứng, nhà ai trống thì chưa biết."
  - nếu `{"faction":"hk"}`: "Trời sáng. Bạn đi một vòng quanh làng, theo lối hầm Rook chỉ. Mấy người lai đã đi khuất trước khi trời tối, và bạn mong không ai trong số họ nằm lại. Còn nhà ai đứng, nhà ai trống thì chưa biết."
  - nếu `{"faction":"ht"}`: "Trời sáng. Bạn đi một vòng quanh làng. Ván của Hội Thợ chất thành đống bên hàng rào, nhiều tấm đã nứt. Còn nhà ai đứng, nhà ai trống thì chưa biết."
  1. "Đi về phía bắc làng." → [d2l] _(cần {"builtBelow":{"fence":6}})_
  2. "Đi về phía bắc làng." → [d2s] _(cần {"built":{"fence":6}})_

[d2l] Kael: "Hàng rào phía bắc có một lỗ lớn. Cửa nhà Marta mở toang, bếp lạnh. Không ai thấy bà đâu nữa. Trên bàn còn một ổ bánh nướng dở, và ở góc nhà có một dấu bàn tay in bằng bột mì."
  1. "Đứng một lúc lâu." ⏹ kết thúc _(đặt `raid_done=loss`, `gone_baker=yes`)_

[d2s] Kael: "Hàng rào phía bắc còn đứng, chằng chịt vết cào. Marta ngồi ở bậc cửa, tay còn run nhưng đã cười được. Bà đưa cho bạn một ổ bánh còn nóng mà không hỏi gì."
  1. "Nhận bánh." ⏹ kết thúc _(đặt `raid_done=safe`; thưởng 2 Bánh mì)_


### `hen_first` · Gà
Mở khi: {"notFlag":"hen_seen"} (không gắn với bước nào).

[h1] (bắt đầu) Gà: "Con gà đứng ngay trên hàng rào, nhìn bạn như đã đợi từ lâu. Nó cục tác một tiếng rất có ý đồ rồi chỉ bằng mỏ về phía ngọn đèn."
  1. "Chào." ⏹ kết thúc _(đặt `hen_seen=yes`; thưởng )_


### `hen_crown` · Gà
Mở khi: {"flag":"prophecy_1"} (không gắn với bước nào).

[c1] (bắt đầu) Gà: "Con gà đã đội thêm một chiếc mão vàng lá nhỏ xíu. Nó ưỡn ngực và nhìn bạn, đầu nghiêng nghiêng như một vị vua đã quen được chào."
  1. "Đưa bánh cho nó. (1 bánh mì)" → [c2f] _(trả 1 Bánh mì; cần {"flag":"veyra_end","is":"bond"})_
  2. "Đưa bánh cho nó. (1 bánh mì)" → [c2n] _(trả 1 Bánh mì; cần {"flag":"veyra_end","is":"spare"})_
  3. "Đưa bánh cho nó. (1 bánh mì)" → [c2n] _(trả 1 Bánh mì; cần {"flag":"veyra_end","is":"kill"})_

[c2f] Gà: "Con gà ăn bánh một cách trang trọng. Rồi nó nhảy lên vai bạn, tháo chiếc mão trên đầu xuống, đặt vào tay bạn, và ngồi đó như thể chuyện này là hiển nhiên."
  1. "Đội mão lên." ⏹ kết thúc _(đặt `hen_crown=follow`; +3 thân thiết; thưởng 1 Mão gà)_

[c2n] Gà: "Con gà mổ vài miếng bánh rồi quay đi, kiêu kỳ. Chiếc mão trên đầu nó lấp lánh và không hề rơi xuống. Có vẻ nó chỉ chịu đi theo người đã giữ lời với rắn."
  1. "Để nó yên." ⏹ kết thúc _(đặt `hen_crown=keep`; +1 thân thiết; thưởng )_


### `frog_coin` · Ếch
Mở khi: {"notFlag":"frog_fed"} (không gắn với bước nào).

[f1] (bắt đầu) Ếch: "Con ếch ngồi trên một phiến đá ở cạnh lều, nhìn chằm chằm vào túi bạn. Bạn ngửi thấy mùi bánh mì. Nó cũng ngửi thấy."
  1. "Đưa bánh cho nó. (1 bánh mì)" → [f2] _(trả 1 Bánh mì)_
  2. "Để nó yên." ↩ đóng, mở lại được

[f2] Ếch: "Con ếch ăn hết bánh, ợ một tiếng, rồi nhả ra một vật lấp lánh vào tay bạn. Một đồng xu cổ, mặt khắc hình một con ếch đội mão. Nó chớp mắt chậm rãi, như thể đang nói: đừng hỏi."
  1. "Cất đồng xu." ⏹ kết thúc _(đặt `frog_fed=yes`; +2 thân thiết; thưởng 1 Đồng xu cổ)_


### `valdor_after` · Valdor
Mở khi: {"flag":"veyra_end"} (không gắn với bước nào).

[a1] (bắt đầu) Valdor: "Bạn đã gặp con rắn. Ta nghe rừng đổi nhịp từ hôm qua."
  - nếu `{"flag":"veyra_end","is":"kill"}`: "Bạn đã giết con rắn. Ta nghe rừng đổi nhịp từ lúc đó, và không phải đổi theo hướng tốt."
  - nếu `{"flag":"veyra_end","is":"spare"}`: "Bạn để con rắn sống. Ta nghe rừng thở ra, dù chưa dễ dàng."
  - nếu `{"flag":"veyra_end","is":"bond"}`: "Bạn đã hứa với con rắn, và rừng nhớ lời hứa đó. Ta nghe cây cối xích lại gần nhau."
  1. "Rừng sao rồi?" → [a2]

[a2] Valdor: "Nó nằm đó."
  - nếu `{"flag":"veyra_end","is":"kill"}`: "Cột đá nghiêng cả khu rừng. Có những bóng đen lang thang cả ban ngày trong rừng sâu. Đừng đi một mình khi trời xế."
  - nếu `{"flag":"veyra_end","is":"spare"}`: "Ranh giới vẫn yếu. Người Sương Mai chưa tới được, đường vẫn còn mờ. Cứ chờ thôi."
  - nếu `{"flag":"veyra_end","is":"bond"}`: "Đường mở lại rồi. Thương nhân Sương Mai tới được, họ đổi pho mát lấy gỗ. Nếu bạn cần, ta đổi giùm."
  1. "Hiểu rồi." ⏹ kết thúc _(đặt `valdor_after=yes`; +1 thân thiết)_
  2. "Ông còn nhớ gì về tôi không?" → [a3]

[a3] Valdor: "Người ta bảo bạn từng là lính. Nhưng vết sẹo trên tay bạn là sẹo của người dùng dây, không phải kiếm. Ta thấy nó từ ngày đầu và chưa nói với ai."
  1. "Cảm ơn ông." ⏹ kết thúc _(đặt `valdor_after=yes`; +1 thân thiết; thưởng )_


### `neris_after` · Neris
Mở khi: {"flag":"naiya_end"} (không gắn với bước nào).

[n1] (bắt đầu) _(smile)_ Neris: "Bạn làm gì với Mẹ Đầm vậy? Nước đầm đổi vị rồi."
  - nếu `{"flag":"naiya_end","is":"spare"}`: "Bạn để Mẹ Đầm sống. Nước đầm vẫn đục, nhưng ít đắng hơn mỗi ngày."
  - nếu `{"flag":"naiya_end","is":"bond"}`: "Bạn làm sạch nước cho Mẹ Đầm. Nước đầm trong ra rồi, tôi uống được."
  1. "Bạn thấy sao?" → [n2]

[n2] _(smile)_ Neris: "Chậm lắm. Da tôi vẫn còn vảy, nhưng sáng nay nó nhẹ đi một chút."
  - nếu `{"flag":"naiya_end","is":"bond"}`: "Tôi nhớ ra một phần tên cũ của tôi: nó bắt đầu bằng chữ N. Chỉ vậy thôi, nhưng là lần đầu tiên sau bao năm."
  1. "Cố lên." ⏹ kết thúc _(đặt `neris_after=yes`; +1 thân thiết)_


### `rook_start` · Rook
Mở khi truyện ở bước `forest_mist/rook`.

[r1] (bắt đầu) Rook: "Phía sau cột thứ ba, một bóng người lao ra, ôm cái túi vải căng phồng, suýt đâm sầm vào bạn. Xa xa có tiếng giáp sắt va nhau và một giọng quát: "Đứng lại!""
  1. "Đứng yên xem sao." → [r2]

[r2] _(smile)_ Rook: "Á! Xin lỗi, xin lỗi. Đừng nhìn túi. Cũng đừng hỏi trong túi có gì. Hạt giống thôi. Của một con rắn lớn tới mức cô ấy không đếm xuể. Giờ thì chạy! Theo tôi, hang kín ở phía nam!"
  1. "Chạy theo Rook." ⏹ kết thúc _(đặt `rook_seen=yes`, `chase_active=yes`)_


### `rook_end` · Rook
Mở khi truyện ở bước `forest_mist/rook_end`.

[e1] (bắt đầu) Rook: "Hang nhỏ, tối, mùi đất ẩm. Bên ngoài giáp sắt chạy qua, dừng lại, rồi đi tiếp. Rook ngồi bệt xuống, ôm cái túi vào lòng, thở không ra hơi."
  1. "Nhìn Rook." → [e2]

[e2] _(sad)_ Rook: "Nghe này. Tôi không xin bạn điều gì. Nhưng nếu bạn đưa tôi cho họ thì cũng được. Cái túi đáng giá hơn bạn nghĩ."
  1. "Nấp thêm một lúc, tôi đi dẫn họ đi chỗ khác." → [r3h]
  2. "Đưa tôi cái túi. Tôi trả cho Thanh Vệ." → [r3g]

[r3h] Rook: "Bạn ra ngoài, gây tiếng động ở phía đông. Giáp sắt chạy theo. Khi bạn quay lại hang, Rook vẫn ngồi đó, đã bình tĩnh hơn một chút."
  1. "Tiếp tục." → [r4h]

[r4h] _(smile)_ Rook: "Nợ bạn một lần. Tôi là Rook. Đi theo bạn một lúc cũng được, nhưng có ba điều kiện: không hỏi tôi từ đâu tới, không đụng vào túi, và bạn trả bữa trưa."
  1. "Ba điều kiện hơi nhiều cho một kẻ trộm." → [r5h]

[r5h] Rook: "Khi Rook đưa tay lên gãi cổ, tay áo tụt xuống. Trên cổ tay trái có một vết xăm đen nhỏ, hình vòng tròn có ba vạch. Rook kéo tay áo che lại rất nhanh, như thể đã làm việc đó cả nghìn lần."
  1. "Giả vờ không thấy." ⏹ kết thúc _(đặt `rook_met=help`, `chase_active=no`; +2 thân thiết; thưởng )_

[r3g] Rook: "Rook nhìn cái túi, nhìn bạn, rồi nhìn đội Thanh Vệ đang tới. Rook không chạy nữa."
  1. "Tiếp tục." → [r4g]

[r4g] _(sad)_ Rook: "Ra là vậy. Bạn là người của họ. Được thôi. Chỉ nhớ giùm: cái túi này đáng giá hơn bạn nghĩ."
  1. "Giao túi cho Thanh Vệ." ⏹ kết thúc _(đặt `rook_met=give`, `chase_active=no`; thưởng 80 vàng)_


### `dl_s1` · Ilva
Mở khi: {"faction":"dl","rank":1} (không gắn với bước nào).

[a1] (bắt đầu) Ilva: "Ngồi xuống đi. Hội Làng không có sổ sách, không có lời thề. Chúng ta chỉ có một cái nồi lớn, ai đói thì múc. Từ hôm Torvin mất, cái nồi ít người ngồi quanh hơn."
  1. "Tôi muốn góp một tay." → [a2]
  2. "Torvin là người thế nào?" → [a2]

[a2] _(smile)_ Ilva: "Anh ấy cứ để dành con cá to nhất cho người lạ. Bà không giỏi nói, nhưng Hội Làng sống nhờ những người như vậy. Cầm lấy cái cuốc này mà làm, cán nó đã qua tay nhiều người rồi."
  1. "Cảm ơn bà." ⏹ kết thúc _(đặt `dl_s1=yes`; +2 thân thiết)_


### `dl_s2` · Ilva
Mở khi: {"faction":"dl","rank":2} (không gắn với bước nào).

[a1] (bắt đầu) _(sad)_ Ilva: "Có một chuyện bà phải nói với bạn. Kael không ngủ được là do thuốc bà phát. Giáo hội đưa bà công thức và bảo nó chỉ giúp ngủ ngon. Bà tin, vì bà muốn tin."
  1. "Bà đã phát cho bao nhiêu người?" → [a2]
  2. "Sao bà không nói sớm hơn?" → [a2]

[a2] _(sad)_ Ilva: "Mười bốn người. Hai người đã chết, và Torvin là một trong số họ. Bà không thể nói với Kael. Bà nói với bạn, vì bạn là người duy nhất bà không sợ mất."
  1. "Tôi giữ bí mật này." ⏹ kết thúc _(đặt `dl_s2=keep`; thưởng )_
  2. "Kael cần biết." ⏹ kết thúc _(đặt `dl_s2=tell`; thưởng )_


### `dl_s3` · Ilva
Mở khi: {"faction":"dl","rank":3} (không gắn với bước nào).

[a1] (bắt đầu) Ilva: "Han, người giữ ngọn đèn trước bạn, để lại một câu mà bà chưa nói với ai: "Đèn không cần người, đèn cần lý do." Giáo hội sẽ đề nghị bạn làm Người Giữ Lửa. Họ gọi đó là vinh dự."
  1. "Vinh dự hay cái giá?" → [a2]

[a2] Ilva: "Bà không biết. Bà chỉ biết Han cười khi nói câu đó, và không ai trong làng hỏi ông cười vì sao."
  1. "Tôi từ chối họ." ⏹ kết thúc _(đặt `dl_s3=refuse`; thưởng 100 vàng)_
  2. "Tôi chưa biết." ⏹ kết thúc _(đặt `dl_s3=wait`; thưởng 100 vàng)_


### `gh_s1` · Isolde
Mở khi: {"faction":"gh","rank":1} (không gắn với bước nào).

[g1] (bắt đầu) Isolde: "Tôi là Isolde, pháp quan của Hội đồng. Giáo hội không bắt ai phải tin. Giáo hội chỉ yêu cầu giữ thứ tự. Bạn thề không?"
  1. "Tôi thề giữ thứ tự." → [g2]
  2. "Thứ tự của ai?" → [g2]

[g2] Isolde: "Của khế ước. Mười hai cổng, mỗi cổng một lời hứa. Nếu một cổng rạn thì cả thế giới rạn theo. Bạn đã thấy rừng, thấy đầm. Thứ tự là thứ duy nhất đứng giữa chúng ta và Đêm Dài."
  1. "Tôi hiểu." ⏹ kết thúc _(đặt `gh_s1=yes`; +2 thân thiết)_


### `gh_s2` · Isolde
Mở khi: {"faction":"gh","rank":2} (không gắn với bước nào).

[g1] (bắt đầu) Isolde: "Hội đồng cần danh sách những người ven đầm đã đổi dạng. Chỉ cần tên và số, không cần lý do. Bạn giữ sổ này."
  1. "Cầm sổ." → [g2] _(thưởng )_

[g2] Isolde: "Bạn lật tới trang cuối. Ở góc mỗi trang có một ký hiệu quỷ lạ, giống hệt cái bạn thấy ở xưởng dưới đầm. Isolde nhìn bạn, không chớp mắt."
  1. "Tôi sẽ ghi đủ." ⏹ kết thúc _(đặt `gh_s2=comply`)_
  2. "Tôi sẽ ghi thiếu vài người." ⏹ kết thúc _(đặt `gh_s2=falsify`)_


### `gh_s3` · Isolde
Mở khi: {"faction":"gh","rank":3} (không gắn với bước nào).

[g1] (bắt đầu) _(sad)_ Isolde: "Tôi phải nói thật. Hội đồng không đưa bạn tới ngôi làng này ngẫu nhiên. Bạn đã đưa cô bé tên Lira về chưa? Câu "đưa con bé về" không có nghĩa như bạn tưởng."
  1. "Ý bà là gì?" → [g2]

[g2] _(sad)_ Isolde: "Khi Lira mờ hẳn, nơi đầu tiên cô quay về là dưới ngọn đèn. Hội đồng đã đặt người chờ ở đó. Tôi nói vì tôi không còn chắc điều mình đang làm."
  1. "Tôi sẽ không để họ chạm vào Lira." ⏹ kết thúc _(đặt `gh_s3=defy`; thưởng )_
  2. "Tôi sẽ cân nhắc." ⏹ kết thúc _(đặt `gh_s3=hold`; thưởng )_


### `hk_s1` · Rook
Mở khi: {"faction":"hk","rank":1} (không gắn với bước nào).

[h1] (bắt đầu) _(smile)_ Rook: "Điều kiện thứ tư tôi chưa nói: hỏi tôi cái hình xăm là gì thì bạn sẽ muốn vào Hội. Vòng tròn, ba vạch. Ba thế hệ biết sự thật, và ba thế hệ bị bịt miệng. Hội không có lãnh đạo, chỉ có chìa khóa."
  1. "Hội làm gì?" → [h2]
  2. "Cho tôi vào." → [h2]

[h2] Rook: "Đưa người ra khỏi sổ. Ai bị ghi tên mà không đồng ý thì Hội xóa tên đó. Cũng cần người nấp, người dẫn, người nhớ. Bạn chọn một cái đi, dần dần bạn sẽ làm cả ba."
  1. "Tôi nhớ." ⏹ kết thúc _(đặt `hk_s1=yes`; +2 thân thiết)_


### `hk_s2` · Rook
Mở khi: {"faction":"hk","rank":2} (không gắn với bước nào).

[h1] (bắt đầu) Rook: "Tối nay có sáu người lai cần ra khỏi đầm. Đường hầm cũ dưới lều Orrin còn dùng được, nhưng phải có người canh cửa phía bắc. Thanh Vệ tuần gần đó."
  1. "Tôi canh cửa." ⏹ kết thúc _(đặt `hk_s2=guard`; thưởng 2 Rượu Đêm)_
  2. "Tôi dẫn họ đi vòng, an toàn hơn." ⏹ kết thúc _(đặt `hk_s2=detour`; thưởng )_


### `hk_s3` · Rook
Mở khi: {"faction":"hk","rank":3} (không gắn với bước nào).

[h1] (bắt đầu) _(sad)_ Rook: "Tôi nói điều này một lần. Ký hiệu ba nhát trên cổ tay Torvin không phải của người làng. Nó là chữ ký của một người trong Hội đồng, và nó giống chữ ký trong sổ xưởng."
  1. "Ai?" → [h2]

[h2] Rook: "Tôi chưa biết tên. Người đó biết rõ mọi lối trong làng, và mệt tới mức không ngủ được. Tôi không nói là ai. Tôi chỉ nói bạn nên để ý ai đang mệt như vậy."
  1. "Tôi sẽ để ý." ⏹ kết thúc _(đặt `hk_s3=watch`; thưởng )_


### `ht_s1` · Mira
Mở khi: {"faction":"ht","rank":1} (không gắn với bước nào).

[t1] (bắt đầu) _(smile)_ Mira: "Hội Thợ không bán đạo đức. Hội Thợ bán thứ thật: búa tốt, cưa sắc, ván thẳng. Ai cần thì mua, ai không cần thì khỏi. Ở đây ai cũng đúng, miễn trả giá."
  1. "Hội này sống nhờ ai?" → [t2]
  2. "Tôi muốn vào." → [t2]

[t2] Mira: "Nhờ cả hai bên. Giáo hội cần sắt, Hội kín cần thuốc, làng cần ván. Chúng tôi bán cho tất cả, và không ai dám đóng cửa với chúng tôi."
  1. "Tôi làm được." ⏹ kết thúc _(đặt `ht_s1=yes`; +2 thân thiết)_


### `ht_s2` · Mira
Mở khi: {"faction":"ht","rank":2} (không gắn với bước nào).

[t1] (bắt đầu) Mira: "Giáo hội đặt bốn mươi thanh sắt trong tuần này, loại làm lưỡi giáo. Hội kín đặt cùng số sắt, loại làm cuốc. Tôi không hỏi để làm gì. Bạn muốn giao cho ai?"
  1. "Giao cho Giáo hội." ⏹ kết thúc _(đặt `ht_s2=church`; thưởng )_
  2. "Giao cho Hội kín." ⏹ kết thúc _(đặt `ht_s2=secret`; thưởng )_
  3. "Chia đôi." ⏹ kết thúc _(đặt `ht_s2=split`; thưởng )_


### `ht_s3` · Mira
Mở khi: {"faction":"ht","rank":3} (không gắn với bước nào).

[t1] (bắt đầu) Mira: "Borra không nhớ mình đã rèn con dao ba nhát. Nhưng sổ của tôi nhớ. Đơn đặt hàng tới từ một người mang thuốc ngủ, ký bằng vòng tròn ba vạch."
  1. "Cho tôi xem sổ." → [t2]

[t2] _(sad)_ Mira: "Đây. Nhưng bạn phải hứa: đừng để tên Borra ra ngoài. Cô ấy chỉ làm theo đơn."
  1. "Tôi hứa." ⏹ kết thúc _(đặt `ht_s3=keep`; thưởng )_
  2. "Tôi sẽ nói với Kael." ⏹ kết thúc _(đặt `ht_s3=tell`; thưởng )_


### `zeph_hollow` · Zeph
Mở khi truyện ở bước `forest_veyra/hollow`.

[z1] (bắt đầu) _(smile)_ Zeph: "Ê, bạn đi rừng à? Nghe lời khuyên của một hạt giống nhé: con rắn đó lớn, nguy hiểm, và nằm yên như đang chờ bị lấy gì đó. Đừng nói chuyện dài dòng với nó. Đập trước, hỏi sau."
  1. "Tôi sẽ tự quyết." → [z2]
  2. "Sao ngươi muốn tôi giết nó?" → [z2]

[z2] _(smile)_ Zeph: "Giết thì gọn. Ai nói chuyện với thần xong cũng đau đầu. Tôi chỉ muốn bạn đỡ đau đầu thôi mà."
  1. "Tôi nghe rồi." ⏹ kết thúc _(đặt `zeph_hollow=yes`)_


### `zeph_pool` · Zeph
Mở khi truyện ở bước `swamp_mother/pool`.

[z1] (bắt đầu) _(smile)_ Zeph: "Lại tôi đây. Mẹ Đầm đang đau, đúng không? Người đau là người đáng thương, và người đáng thương thì hay xin lòng tốt. Đừng cho. Xong chuyện thì đỡ phiền."
  1. "Ngươi nói như đã từng cho." → [z2]
  2. "Tôi sẽ nhìn bà ấy trước." → [z2]

[z2] _(sad)_ Zeph: "Ừ thì... từng. Một lần. Nhưng đó là chuyện khác. Đi đi, tôi lo ruộng cho."
  1. "Ừ." ⏹ kết thúc _(đặt `zeph_pool=yes`)_


### `zeph_after_veyra` · Zeph
Mở khi: {"flag":"veyra_end"} (không gắn với bước nào).

[a1] (bắt đầu) _(smile)_ Zeph: "Nghe nói bạn gặp con rắn rồi."
  - nếu `{"flag":"veyra_end","is":"kill"}`: "Bạn giết nó rồi. Tốt. Gọn. Sao mặt bạn trông không tốt lắm vậy?"
  - nếu `{"flag":"veyra_end","is":"spare"}`: "Bạn tha nó. Hừ, bạn không nghe lời tôi. Cũng được, tôi quen rồi."
  - nếu `{"flag":"veyra_end","is":"bond"}`: "Bạn còn hứa với nó nữa. Một lời hứa có thật. Tôi nhớ có người từng làm thế. Lâu rồi."
  1. "Ngươi muốn biết gì?" → [a2]

[a2] _(sad)_ Zeph: "Không gì. Chỉ là tôi để ý hạt giống của nó trông giống hạt của tôi."
  - nếu `{"flag":"veyra_end","is":"kill"}`: "Không gì. Tôi cứ tưởng mình vui, mà hóa ra không."
  1. "Hạt của ngươi?" ⏹ kết thúc _(đặt `zeph_after_veyra=yes`; +1 thân thiết)_


### `zeph_after_naiya` · Zeph
Mở khi: {"flag":"naiya_end"} (không gắn với bước nào).

[a1] (bắt đầu) _(sad)_ Zeph: "Mẹ Đầm xong rồi hả."
  - nếu `{"flag":"naiya_end","is":"kill"}`: "Bạn giết bà ấy. Tôi bảo thế mà bạn nghe. Sao tôi lại thấy nhẹ rồi lại thấy nặng thế này?"
  - nếu `{"flag":"naiya_end","is":"spare"}`: "Bạn tha bà ấy. Tôi tưởng bạn sẽ không."
  - nếu `{"flag":"naiya_end","is":"bond"}`: "Bạn làm sạch nước cho bà ấy. Bạn tốn rất nhiều đồ. Tôi từng không dám làm vậy."
  1. "Xong rồi." → [a2]

[a2] _(smile)_ Zeph: "Chuyện đã rồi. Tôi vẫn ở đây, vẫn chỉ cách làm ruộng. Bạn cần gì cứ hỏi."
  1. "Cảm ơn." ⏹ kết thúc _(đặt `zeph_after_naiya=yes`; +1 thân thiết)_


### `tor_missing` · Valdor
Mở khi truyện ở bước `crag_dig/call`.

[t1] (bắt đầu) Valdor: "Tor, thợ mỏ, không về làng ba ngày. Sáng nay có người đi ngang, bảo trên núi có tiếng đập đều như nhịp tim, ngày cũng đập, đêm cũng đập."
  1. "Tôi sẽ lên xem." → [t2]

[t2] Valdor: "Đi đi. Mang theo ít đá, ít quặng, ít than. Dưới đó có cái gì cần cân, ta nghe vậy. Còn Rook, nếu cậu ấy ở bên bạn thì có thêm một đôi mắt."
  1. "Tôi nhớ." ⏹ kết thúc _(đặt `tor_missing=yes`, `gone_miner=yes`)_


### `order_scene` · Valdor
Mở khi truyện ở bước `crag_dig/order`.

[o1] (bắt đầu) Valdor: "Sau cánh cửa đá, có ba người mặc áo xám đứng quanh cỗ máy. Trên mu bàn tay họ có vạch dấu một bàn tay mười ba ngón. Họ không rút vũ khí. Người đứng đầu cúi chào."
  - nếu `{"faction":"hk"}`: "Sau cánh cửa đá, có ba người mặc áo xám đứng quanh cỗ máy. Trên mu bàn tay họ vạch dấu một bàn tay mười ba ngón, khác hẳn vòng tròn ba vạch ở cổ tay bạn mà Hội kín biết. Họ không rút vũ khí, và người đứng đầu nhìn dấu của bạn rất lâu."
  1. "Các người là ai?" → [o2]

[o2] Valdor: "Chúng tôi không phải kẻ thù. Chúng tôi cứu các người. Cỗ máy này hút sức của Ordun để giữ cổng yên. Tôi biết các người nghĩ gì. Nhưng nếu không có nó, ba làng gần đây đã biến mất cùng sương."
  - nếu `{"faction":"gh"}`: "Chúng tôi không phải kẻ thù. Chúng tôi cứu các người. Tôi biết Giáo hội dạy bạn rằng thứ tự là tất cả. Cỗ máy này giữ thứ tự theo cách khác. Nếu không có nó, ba làng gần đây đã biến mất cùng sương."
  - nếu `{"faction":"dl"}`: "Chúng tôi không phải kẻ thù. Chúng tôi cứu các người. Cả Hội Làng của bạn cũng sẽ ngồi ăn tối an toàn nhờ cỗ máy này. Nếu không có nó, ba làng gần đây đã biến mất cùng sương."
  - nếu `{"faction":"ht"}`: "Chúng tôi không phải kẻ thù. Chúng tôi cứu các người. Hội Thợ của bạn cũng mua bán nhờ đường yên nhờ cỗ máy này. Nếu không có nó, ba làng gần đây đã biến mất cùng sương."
  1. "Nghe có lý." → [o3]
  2. "Nó đang làm đau một người." → [o3]

[o3] Valdor: "Có lý, và đau. Cả hai đều đúng. Bạn là người chọn. Tắt máy thì cổng rạn thêm một chút, và Ordun nhẹ đi một chút. Để máy chạy thì cổng giữ, và Ordun chịu thêm. Tôi không xin bạn tin. Tôi xin bạn chọn có biết."
  1. "Tắt cỗ máy." ⏹ kết thúc _(đặt `machine_choice=off`; thưởng )_
  2. "Để cỗ máy chạy." ⏹ kết thúc _(đặt `machine_choice=on`; thưởng )_


### `rescue_scene` · Tor
Mở khi truyện ở bước `crag_trapped/rescue`.

[r1] (bắt đầu) Tor: "Đáy hầm sập từng mảng. Tor ngồi ép lưng vào vách đá, bên cạnh có ba người khác, mặt bê bết bụi. Trên tảng đá phía sau họ có một dòng khắc: "Marik tạc ta khi tuyết chưa tan.""
  - nếu `{"faction":"hk"}`: "Đáy hầm sập từng mảng. Tor ngồi ép lưng vào vách đá, cạnh ba người khác. Ở cánh cửa bí mật gần đó, bạn nhận ra lối đường hầm của Hội kín, đã bị đá lấp. Trên tảng đá có dòng khắc: "Marik tạc ta khi tuyết chưa tan.""
  - nếu `{"faction":"ht"}`: "Đáy hầm sập từng mảng. Tor ngồi ép lưng vào vách đá, cạnh ba người khác. Bạn nhìn cách đá xếp và biết ngay chỗ nào chịu lực, chỗ nào sắp sập. Trên tảng đá có dòng khắc: "Marik tạc ta khi tuyết chưa tan.""
  1. "Kéo Tor ra trước." → [r2t]
  2. "Mở cơ quan cứu cả bốn người." → [r2a] _(cần {"flag":"machine_choice","is":"off"})_
  3. "Tắt cỗ máy ngay bây giờ để cứu cả bốn người." → [r2a] _(cần {"flag":"machine_choice","is":"on"})_

[r2t] Tor: "Bạn kéo Tor ra. Ba người còn lại im lặng nhìn theo. Phía sau lưng bạn, đá sập thêm một mảng."
  1. "Đi tiếp." ⏹ kết thúc _(đặt `rescue=tor`, `gone_miner=no`; thưởng 100 vàng)_

[r2a] Tor: "Bạn xoay một cơ quan cũ trên vách. Cả bốn người thoát ra trong tiếng đá rền. Cỗ máy ngưng lại, và núi dưới chân bạn thở dài một tiếng rất dài."
  1. "Đi tiếp." ⏹ kết thúc _(đặt `rescue=all`, `gone_miner=no`, `machine_choice=off`; thưởng 100 vàng)_


### `ordun_talk` · Ordun
Mở khi truyện ở bước `crag_trapped/ordun`.

[u1] (bắt đầu) Ordun: "Tim núi là một hang tròn, và giữa hang là một tảng đá cao như ngôi nhà, mặt đá khắc thành hình một người ngồi. Dây xích đá trói từ vai tảng xuống cỗ máy. Mắt tảng đá mở ra."
  - nếu `{"flag":"machine_choice","is":"off"}`: "Tim núi là một hang tròn, và giữa hang là một tảng đá cao như ngôi nhà, mặt đá khắc thành hình một người ngồi. Cỗ máy đã ngừng, dây xích đá rách từng đoạn. Mắt tảng đá mở ra, chậm."
  1. "Tiến lại gần." → [u1p]

[u1p] Ordun: "Nghe cho kỹ trước khi nói gì khác. Nước nhớ sông, núi nhớ lửa, lửa nhớ tay người. Bài đó có người hát rất lâu rồi. Ta chỉ hát nửa sau."
  1. "Tôi ghi lại." → [u2] _(thưởng )_

[u2] _(sad)_ Ordun: "Mỗi nhịp máy là một nhịp ta bị rút ra. Đau từ đó. Ngươi tới để làm gì, hay chỉ để nhìn?"
  - nếu `{"flag":"machine_choice","is":"on"}`: "Cỗ máy vẫn đập. Ordun nghiến đá thành tiếng rít. Mỗi nhịp, tảng đá run lên. Ngươi tới để làm gì, hay chỉ để nhìn?"
  1. "Tôi tới lấy chiếc búa của ông." → [u3k]
  2. "Tôi tới xem ông ra sao." → [u3s]
  3. "Tôi muốn giúp ông nhớ." → [u3b]
  4. "Hội Làng nhớ cả những người đã khuất, ông ạ." → [u2d] _(cần {"faction":"dl"})_
  5. "Hội đồng muốn cỗ máy này chạy." → [u2g] _(cần {"faction":"gh"})_
  6. "Có người của Hội kín đang đợi ngoài hang." → [u2h] _(cần {"faction":"hk"})_
  7. "Hội Thợ biết cách gỡ xích mà không làm sập núi." → [u2t] _(cần {"faction":"ht"})_

[u3s] _(smile)_ Ordun: "Xem ta ra sao. Có người hỏi lại rồi. Cầm lấy, ta nhớ mình còn một chỗ cất."
  1. "Nhận hạt giống." ⏹ kết thúc _(đặt `ordun_end=spare`; +2 thân thiết; thưởng 2 seed:stone_bloom)_

[u3k] _(sad)_ Ordun: "Búa. Phải, ta có một chiếc. Ngươi thấy nó khi ta chưa từng thấy ai tới lấy."
  1. "Làm đi." ⏹ kết thúc _(đặt `ordun_end=kill`; thưởng 1 Búa Ordun)_
  2. "Khoan. Tôi nghĩ lại." → [u2]

[u3b] Ordun: "Nhớ gì? Ta nhớ rất nhiều thứ. Chỉ có một điều ta quên: tên người đã tạc ta. Nếu ngươi biết, nói đi."
  1. "Kerrin." → [u3n]
  2. "Marik." → [u3y]
  3. "Torvin." → [u3n]

[u3n] _(sad)_ Ordun: "Không. Không phải tên đó. Ta nhớ nó có tiếng như đá lăn."
  1. "Để tôi nghĩ lại." → [u3b]

[u3y] _(smile)_ Ordun: "Marik. Marik! Tay ông ấy ấm, và ông ấy hát khi đục. Ta nhớ rồi. Cảm ơn ngươi. Núi sẽ yên cho ngươi, ở những chỗ ta có tiếng nói."
  1. "Tôi chỉ đọc nó dưới đáy hầm." ⏹ kết thúc _(đặt `ordun_end=bond`; +3 thân thiết; thưởng 1 seed:stone_bloom)_

[u2d] _(smile)_ Ordun: "Nhớ cả người đã khuất. Núi cũng vậy. Nhưng núi nhớ mà không nói được. Ngươi nói hộ ta, nếu ngươi chịu."
  1. "Để tôi nghe ông nói." → [u2] _(+1 thân thiết)_

[u2g] _(angry)_ Ordun: "Hội đồng. Phải, ta nghe tiếng giáp sắt ở trên kia mỗi sáng. Bọn họ không bao giờ xuống nhìn ta."
  1. "Tôi xuống nhìn ông đây." → [u2]

[u2h] _(smile)_ Ordun: "Người của Hội kín. Họ từng mang cho ta một nắm đất của quê cũ. Ngươi mang tin của họ tới ta, ta nghe."
  1. "Họ gửi lời chúc." → [u2] _(+1 thân thiết)_

[u2t] _(sad)_ Ordun: "Gỡ xích mà không sập núi. Ngươi biết đá, ta thấy tay ngươi. Nhưng gỡ xích không cứu được thứ đã mất."
  1. "Tôi nghe." → [u2]


### `skadira_vision` · Skadira
Mở khi truyện ở bước `crag_peak/vision`.

[s1] (bắt đầu) Skadira: "Nền băng không có bước chân nào ngoài của bạn. Skadira ngồi giữa một vòng sương lạnh, mắt nhắm. Bà nghiêng đầu như nghe một giọng rất xa."
  1. "Đứng yên." → [s2]

[s2] Skadira: "Ngươi đã im lặng đúng cách. Lạ, ít ai im được. Nhìn đây."
  - nếu `{"faction":"gh"}`: "Ngươi đã im lặng đúng cách. Người của Hội đồng thường không im được. Nhìn đây."
  - nếu `{"faction":"hk"}`: "Ngươi đã im lặng đúng cách. Người của Hội kín thường quen im. Nhìn đây."
  1. "Nhìn." → [s3]

[s3] Skadira: "Một bé gái đứng trên nền đá, và bạn đứng cạnh, tay cầm một con dao nhỏ. Bé gái nhìn bạn, không sợ. Rồi sương tan, và không còn gì cả."
  1. "Tôi không nhớ cảnh này." → [s4]

[s4] _(sad)_ Skadira: "Ta nhìn lá thư trong túi áo ngươi. Mực này khô trước khi em ấy chết. Ngươi đã thấy phần của ngươi chưa? Nếu chưa, đây, ta đưa ngươi một cuốn sổ rách. Chỉ trang đầu còn đọc được. Và đưa tay đây, ta chỉnh nốt chiếc găng của ngươi: nó sẽ giữ được lâu hơn một cánh cửa nặng."
  1. "Nhận cuốn sổ." ⏹ kết thúc _(đặt `vision_seen=yes`, `glove_hold=yes`; thưởng )_


### `lira_teach4` · Lira
Mở khi truyện ở bước `crag_peak/lira`.

[l1] (bắt đầu) Lira: "Anh về mà không nói gì. Em đợi cả buổi. Có chuyện gì ở trên núi vậy?"
  1. "Có một chuyện hơi lạ, nhưng không sao." → [l2a]
  2. "Không có gì. Đường xa quá thôi." → [l2b]
  3. "Ôm Lira, không nói gì." → [l2c]

[l2a] _(sad)_ Lira: "Hơi lạ là sao. Anh nói thật với em đi. Em không sợ đâu."
  1. "Để anh nghĩ cách nói." ⏹ kết thúc _(đặt `lira_teach4=tb`; +2 thân thiết)_

[l2b] _(sad)_ Lira: "Ừ. Nhưng tay anh lạnh quá, anh lạnh hơn lúc đi."
  1. "Gió trên núi thôi." ⏹ kết thúc _(đặt `lira_teach4=td`; +1 thân thiết)_

[l2c] _(smile)_ Lira: "Ơ. Anh làm sao vậy. Em không sao mà. Tay em lạnh thôi, tại trời."
  1. "Ừ." ⏹ kết thúc _(đặt `lira_teach4=pk`; +2 thân thiết)_


### `zeph_heart` · Zeph
Mở khi truyện ở bước `crag_trapped/ordun_hall`.

[z1] (bắt đầu) _(smile)_ Zeph: "Ngươi tới núi rồi à. Nghe tôi: gã đá to đùng này nằm đó hết chịu đựng. Giúp hắn đi cho xong, một nhát búa. Nếu tha, hắn lại tiếp tục đau."
  1. "Ngươi nói như đã từng thấy." → [z2]
  2. "Tôi sẽ nhìn ông ấy trước." → [z2]

[z2] _(sad)_ Zeph: "Tôi từng thấy một người đau mà không ai giúp. Chuyện cũ rồi. Đừng hỏi."
  1. "Ừ." ⏹ kết thúc _(đặt `zeph_heart=yes`)_


### `zeph_after_ordun` · Zeph
Mở khi: {"flag":"ordun_end"} (không gắn với bước nào).

[a1] (bắt đầu) _(sad)_ Zeph: "Ordun xong rồi hả."
  - nếu `{"flag":"ordun_end","is":"kill"}`: "Bạn đập vỡ ông ta rồi. Tôi bảo thế mà. Sao tôi cứ thấy lạnh cả hạt?"
  - nếu `{"flag":"ordun_end","is":"spare"}`: "Bạn tha ông ta. Ba lần liên tiếp bạn không nghe tôi. Tôi nên tức, sao lại thấy vui?"
  - nếu `{"flag":"ordun_end","is":"bond"}`: "Bạn nhớ tên người tạc ra ông ta. Tôi, tôi quên tên người đã gieo tôi từ lâu rồi."
  1. "Xong rồi." → [a2]

[a2] _(smile)_ Zeph: "Thôi, tôi nói thế thôi. Bạn cần gì cứ hỏi. Tôi vẫn chỉ biết làm ruộng."
  1. "Cảm ơn." ⏹ kết thúc _(đặt `zeph_after_ordun=yes`; +1 thân thiết)_


### `valdor_crag` · Valdor
Mở khi: {"flag":"ordun_end"} (không gắn với bước nào).

[a1] (bắt đầu) Valdor: "Núi đã yên hay chưa, bạn kể ta nghe."
  - nếu `{"flag":"ordun_end","is":"kill"}`: "Ta nghe tiếng núi lở từ làng. Bạn đã đập vỡ ông ta. Ta không trách. Nhưng ta lo cho những ai ở dưới chân núi."
  - nếu `{"flag":"ordun_end","is":"spare"}`: "Bạn đã tha cho ông ta. Nhịp đập dưới núi chậm lại, ta nghe được từ đây. Ta thấy nhẹ."
  - nếu `{"flag":"ordun_end","is":"bond"}`: "Bạn đã giúp ông ta nhớ tên. Núi lặng đi một lúc rồi hát. Ta không nghe núi hát từ ngày còn trẻ."
  1. "Ordun đã quyết định." → [a2]

[a2] Valdor: "Còn cỗ máy, và những người áo xám? Ta nghe nói bạn có chọn."
  - nếu `{"flag":"machine_choice","is":"on"}`: "Cỗ máy vẫn còn đập nhè nhẹ, ta nghe được. Nhớ cho ta: có người không ngủ vì tiếng đó, và có người ngủ yên chính vì nó."
  - nếu `{"flag":"machine_choice","is":"off"}`: "Cỗ máy đã tắt, ta nghe được sự yên lặng. Có người thở nhẹ hơn, có người sẽ phải trả giá cho sự yên đó."
  1. "Tôi đã chọn rồi." ⏹ kết thúc _(đặt `valdor_crag=yes`; +1 thân thiết)_


### `skadira_verse` · Skadira
Mở khi: {"flag":"vision_seen"} (không gắn với bước nào).

[v1] (bắt đầu) _(sad)_ Skadira: "Ta nghe được câu thứ ba của bài ca, nhưng chỉ một nửa. Ngươi muốn nghe không?"
  1. "Muốn." → [v2]
  2. "Chưa." ↩ đóng, mở lại được

[v2] _(sad)_ Skadira: ""Lửa giữ tên người đã khuất..." Hết. Nửa sau ở nơi nào đó có lửa thật. Ta chỉ nghe được tới đây."
  1. "Cảm ơn bà." ⏹ kết thúc _(đặt `skadira_verse=yes`; +1 thân thiết; thưởng )_


### `ilva_exam` · Ilva
Mở khi truyện ở bước `ash_fade/exam`.

[e1] (bắt đầu) Ilva: "Ilva đặt Lira nằm xuống, đắp chăn, rồi bắt mạch ở cổ tay. Lâu hơn bình thường. Bà ngẩng lên nhìn bạn, và nét mặt bà không phải của một người thầy thuốc."
  1. "Em sao rồi bà?" → [e2]

[e2] _(sad)_ Ilva: "Con bé đang mờ. Bà gọi là cạn Mạch. Mạch là thứ chảy trong người, giữ cho người ở lại. Của Lira đang tụt từng ngày."
  1. "Làm sao nuôi được?" ⏹ kết thúc _(đặt `exam_done=yes`)_


### `ilva_truth` · Ilva
Mở khi truyện ở bước `ash_fade/truth`.

[t1] (bắt đầu) Ilva: "Bà phải nói với bạn một điều bà đã giấu từ ngày đầu. Lira là người chết sống. Bà phát hiện khi chạm cổ tay em: không có mạch. Thời trẻ bà từng gặp một trường hợp như vậy."
  1. "Bà nói dối." → [t2a]
  2. "Chứng minh đi." → [t2b]
  3. "Tôi biết. Tôi chỉ chưa nói ra thôi." → [t2c]

[t2a] _(sad)_ Ilva: "Bà ước gì mình nói dối. Bà đã khám em đủ lần để biết bà không nhầm."
  1. "Cho tôi nghĩ." → [t3]

[t2b] Ilva: "Đặt tay lên cổ tay em khi em ngủ. Bà không nói gì thêm, tới lúc bạn làm."
  1. "Tôi sẽ làm." → [t3]

[t2c] _(sad)_ Ilva: "Bạn biết. Vậy hóa ra bà không phải người duy nhất giấu một điều. Bà xin lỗi."
  1. "Không sao." → [t3]

[t3] _(sad)_ Ilva: "Cô bé đã chết thế nào? Bạn nhớ không?"
  1. "Tôi không nhớ." ⏹ kết thúc _(đặt `truth_told=yes`; +1 thân thiết; thưởng )_


### `valdor_go` · Valdor
Mở khi truyện ở bước `ash_field/go`.

[v1] (bắt đầu) Valdor: "Có một cách, ta nghĩ vậy. Ở phía nam có Kalrath, rồng canh ngọn lửa đầu tiên của thế giới. Lửa đó có thể nuôi một người sống dài hơn bình thường mà không hại ai."
  - nếu `{"faction":"gh"}`: "Có một cách, ta nghĩ vậy. Bạn đeo dấu Hội đồng nên dễ đi hơn những người khác trong vùng tro, nhưng đừng khoe nó với Kalrath."
  - nếu `{"faction":"hk"}`: "Có một cách, ta nghĩ vậy. Rook sẽ bảo bạn nên tránh con đường chính. Nghe Rook một lần."
  1. "Ông chắc không?" → [v2]
  2. "Tôi đi." → [v2]

[v2] Valdor: "Không chắc. Nhưng ta biết bạn sẽ đi dù chắc hay không. Qua vùng tro nóng có những bức tượng, đừng ra tay với chúng. Luật khế ước ở đó rất cũ và rất nghiêm."
  1. "Tôi nhớ." ⏹ kết thúc _(đặt `ash_go=yes`)_


### `ash_dream` · Lira
Mở khi truyện ở bước `ash_field/dream`.

[d1] (bắt đầu) Lira: "Đêm ở Đồng Tro không tối hẳn. Tro cháy đỏ lập lòe quanh chỗ cắm trại, và bạn ngủ thiếp đi khi đang nghĩ về Lira."
  1. "Ngủ." → [d2]

[d2] Lira: "Bạn đứng trong một căn phòng đá, lửa cháy ở hai bên. Có tiếng hát đều đều như một nghi lễ. Giữa phòng là một chiếc bàn đá. Trên đó có một bé gái nằm yên, mắt mở. Tay bạn đang cầm một cái gì đó nặng."
  1. "Nhìn xuống tay." → [d3]

[d3] Lira: "Một con dao nhỏ. Bạn không muốn nhìn mặt bé gái. Bạn đếm tay cô bé: mười ngón. Rồi bạn thức dậy, ướt đẫm mồ hôi, và đồng hồ trên tay bạn không chạy."
  1. "Ngồi dậy." ⏹ kết thúc _(đặt `dream_seen=yes`; thưởng )_


### `kalrath_talk` · Kalrath
Mở khi truyện ở bước `ash_dragon/kal`.

[k1] (bắt đầu) Kalrath: "Ngọn lửa đầu tiên cháy giữa một vòng đá cháy đen. Một người đàn bà khổng lồ, da đỏ sẫm như than, nằm quanh ngọn lửa như thể đang ôm nó. Quanh cổ bà là một chuỗi ấn, mỗi ấn sáng yếu ớt như mắt người sắp ngủ."
  1. "Tiến lại gần." → [k2]

[k2] _(sad)_ Kalrath: "Ngươi tới để cứu một người. Ta ngửi thấy. Đó là lý do đầu tiên ai cũng tới. Nhưng lý do thứ hai hiếm hơn: ngươi tới để hỏi ta."
  - nếu `{"faction":"gh"}`: "Ngươi mặc áo của họ. Ngươi tới để cứu một người, hay để làm tròn việc họ giao?"
  - nếu `{"faction":"hk"}`: "Ngươi mang mùi của kẻ đi đêm. Ngươi tới để cứu một người, hay để giấu một người?"
  1. "Bà không giữ ngọn lửa à?" → [k3]

[k3] Kalrath: "Giữ ngọn lửa. Ta thề giữ cổng, và họ hứa sau ba trăm năm ta được tự do. Hạn đó đã qua từ lâu. Ta không giữ lửa, ta bị giữ để lửa không tắt. Hai việc đó khác nhau, và rất ít người nghe ra sự khác."
  1. "Bà có cách nào nuôi một người sắp mờ không?" → [k4]
  2. "Ai giữ bà?" → [k4]

[k4] _(sad)_ Kalrath: "Rồng không giữ, rồng bị giữ. Câu đó bài ca đã hát, mà ít ai hiểu. Giờ ngươi chọn. Ta thấy ngươi đã nhiều lần chọn rồi."
  1. "Tôi tới để lấy vảy của bà." → [k5k]
  2. "Tôi tới xem bà ra sao rồi đi." → [k5s]
  3. "Tôi muốn phá chuỗi xích này." → [k5b]
  4. "Hội Làng nhớ cả những người chưa kịp đi, bà ạ." → [k4d] _(cần {"faction":"dl"})_
  5. "Hội đồng đã giữ bà. Tôi muốn thấy xích của họ." → [k4g] _(cần {"faction":"gh"})_
  6. "Có người của Hội kín đang chờ tin của bà." → [k4h] _(cần {"faction":"hk"})_
  7. "Hội Thợ biết gỡ khớp xích mà không làm sập lò." → [k4t] _(cần {"faction":"ht"})_

[k5s] _(smile)_ Kalrath: "Ngươi xem ta ra sao. Cũng như vài người trước ngươi. Ta bị xích và ngươi biết rõ điều đó. Ngươi đi, ta ở. Cầm lấy mấy hạt này, ta không dùng nữa. Nhưng nhớ: đây là cái giá của người ngươi muốn cứu."
  1. "Nhận hạt giống." ⏹ kết thúc _(đặt `kalrath_end=spare`; +2 thân thiết; thưởng 3 seed:dragon_fire)_

[k5k] Kalrath: "Ngươi muốn vảy ta. Ngươi sẽ lấy được. Nhưng ngọn lửa này sẽ tắt khi ta chết, Đồng Tro sẽ lạnh, và Mạch của cả thế giới cạn thêm. Ngươi biết không?"
  1. "Làm đi." ⏹ kết thúc _(đặt `kalrath_end=kill`; thưởng 1 Vảy Kalrath)_
  2. "Khoan. Tôi nghĩ lại." → [k4]

[k5b] _(smile)_ Kalrath: "Phá chuỗi ấn của Hội đồng. Ngươi phải có đủ ấn từ ba nơi: ranh giới, nước và núi. Nếu ngươi chưa gom đủ ba mảnh khắc cũ, ngươi chỉ làm ta đau thêm."
  1. "Tôi có đủ mảnh. Phá xích." ⏹ kết thúc _(đặt `kalrath_end=bond`; +3 thân thiết; thưởng 1 Than Rồng; cần {"clues":["f02","f04","f07"],"items":{"tool:seal_glove":1}})_
  2. "Tôi chưa đủ. Để tôi quay lại." ↩ đóng, mở lại được

[k4d] _(smile)_ Kalrath: "Nhớ cả người chưa kịp đi. Hiếm có làng nào nghĩ vậy. Ta ngạc nhiên vì lời đó nhẹ như thở."
  1. "Bà nói tiếp." → [k4] _(+1 thân thiết)_

[k4g] _(angry)_ Kalrath: "Hội đồng. Xích của họ nằm trên cổ ta, mỗi ấn một năm. Ngươi nhìn đi, ngươi không phải người đầu tiên mang áo của họ đứng ở đây."
  1. "Tôi nhìn." → [k4]

[k4h] _(smile)_ Kalrath: "Tin của ta. Ta chưa gửi tin nào ra ngoài suốt ba trăm năm. Nhưng nếu có người đợi, ta nói: ta còn sống."
  1. "Tôi sẽ báo." → [k4] _(+1 thân thiết)_

[k4t] _(sad)_ Kalrath: "Gỡ khớp xích. Ngươi nói như đã từng gỡ. Nhưng lò của ta là cả thế giới, ngươi biết không."
  1. "Tôi hiểu." → [k4]


### `scale_vision` · Valdor
Mở khi truyện ở bước `ash_memory/scale`.

[s1] (bắt đầu) Valdor: "Kalrath đặt vào tay bạn một cái vảy to bằng bàn tay, đỏ sẫm, còn ấm. Bà bảo: ai nhìn vào đây sẽ thấy ký ức gần nhất của chủ nhân. Của ngươi, ta chưa thấy, ngươi tự nhìn."
  1. "Nhìn vào vảy." → [s2]

[s2] Valdor: "Một căn phòng đá. Một giáo sĩ già ngồi đối diện bạn, tóc bạc, mắt mệt. Ông đưa cho bạn một cây bút và nói rất khẽ: "Con sẽ không nhớ thầy." Bàn tay ông run, nhưng nét mặt ông không đổi."
  1. "Nhìn kỹ mặt ông." → [s3]

[s3] Valdor: "Bạn biết gương mặt đó. Ông già hơn bây giờ, hoặc trẻ hơn. Bạn không chắc. Dưới mép vảy có khắc chữ: Bảy lần ba. Bạn đọc, và con số mười ba hiện ra trên ngón tay bạn."
  1. "Cất vảy đi." ⏹ kết thúc _(đặt `scale_seen=yes`; thưởng )_


### `lira_teach5` · Lira
Mở khi truyện ở bước `ash_memory/lira`.

[l1] (bắt đầu) Lira: "Cái gì vậy? Đỏ sẫm, còn ấm. Cho em sờ được không?"
  1. "Cho em xem. Nhẹ thôi." → [l2a]
  2. "Cẩn thận. Đừng nhìn quá lâu." → [l2b]
  3. "Đặt vảy vào tay em và buông ra." → [l2c]

[l2a] _(sad)_ Lira: "Em thấy một căn phòng bằng đá. Có cái bàn ở giữa. Em không thích nó, nhưng em không biết vì sao."
  1. "Em nghỉ đi." ⏹ kết thúc _(đặt `lira_teach5=tb`; +2 thân thiết)_

[l2b] _(sad)_ Lira: "Sao anh sợ vậy. Em chỉ nhìn một chút. Em thấy căn phòng đá. Có bàn ở giữa. Em muốn đi chỗ khác."
  1. "Đi thôi." ⏹ kết thúc _(đặt `lira_teach5=td`; +1 thân thiết)_

[l2c] _(smile)_ Lira: "Em thấy căn phòng đá và cái bàn. Em không sợ. Có một người đứng cạnh em, tay ấm."
  1. "Ừ." ⏹ kết thúc _(đặt `lira_teach5=pk`; +2 thân thiết)_


### `lira_hook4` · Lira
Mở khi truyện ở bước `ash_memory/hook`.

[h1] (bắt đầu) Lira: "Đêm đó Lira tỉnh dậy lúc nửa đêm, ngồi bật dậy trên giường, mắt mở to. Bạn ngồi cạnh nên thấy rõ. Em nhìn bạn rất lâu như nhìn một người em vừa mới nhận ra."
  1. "Em sao vậy?" → [h2]

[h2] _(sad)_ Lira: "Em nhớ cái bàn. Bàn đá. Anh cầm dao."
  1. "..." ⏹ kết thúc _(đặt `hook4=yes`)_


### `zeph_ash` · Zeph
Mở khi truyện ở bước `ash_dragon/flame`.

[z1] (bắt đầu) _(smile)_ Zeph: "Này, lần này tôi nói thẳng: con rồng đó bị xích, xích đó yếu. Chỉ cần một nhát, bà ta sẽ không còn đau, ngọn lửa tắt, và Lira không phải chờ ai nữa."
  1. "Ngươi nói như đã nghĩ kỹ." → [z2]
  2. "Tôi nghe nhưng tôi tự quyết." → [z2]

[z2] _(sad)_ Zeph: "Nghĩ kỹ thì có. Tôi từng gặp người cầm cái xích như thế. Bạn có biết, hạt giống nhớ ai gieo mình không?"
  1. "Ngươi nhớ ai gieo ngươi?" → [z3]

[z3] _(sad)_ Zeph: "Không. Chỉ nhớ một bàn tay run. Thôi, đi đi."
  1. "Ừ." ⏹ kết thúc _(đặt `zeph_ash=yes`)_


### `zeph_after_kalrath` · Zeph
Mở khi: {"flag":"kalrath_end"} (không gắn với bước nào).

[a1] (bắt đầu) _(sad)_ Zeph: "Xong chuyện với con rồng rồi hả."
  - nếu `{"flag":"kalrath_end","is":"kill"}`: "Bạn giết bà ta. Ngọn lửa tắt. Tôi cảm thấy cả cánh đồng lạnh đi từ đây. Tôi tưởng mình sẽ thấy nhẹ."
  - nếu `{"flag":"kalrath_end","is":"spare"}`: "Bạn để bà ta bị xích. Và bạn nhận hạt. Tôi biết bạn nghĩ gì: đó là cái giá của Lira."
  - nếu `{"flag":"kalrath_end","is":"bond"}`: "Bạn phá xích. Cả khu rừng của tôi vừa rung lên. Người cầm xích chưa bao giờ nghĩ có người phá được."
  1. "Xong rồi." → [a2]

[a2] _(sad)_ Zeph: "Nhớ cho tôi một điều: bàn tay run đó, nếu bạn gặp, bạn đừng vội phán xét. Tôi thấy nó còn run hơn bàn tay tôi."
  1. "Tôi nhớ." ⏹ kết thúc _(đặt `zeph_after_kalrath=yes`; +1 thân thiết)_


### `valdor_ash` · Valdor
Mở khi: {"flag":"kalrath_end"} (không gắn với bước nào).

[a1] (bắt đầu) Valdor: "Ta nghe Đồng Tro đổi hơi thở. Bạn đã chọn gì ở đó, kể ta nghe."
  - nếu `{"flag":"kalrath_end","is":"kill"}`: "Đồng Tro lạnh hẳn từ hôm qua. Chim bay đi, và người ven tro cũng bắt đầu bỏ đi. Bạn đã giết bà ấy, đúng không?"
  - nếu `{"flag":"kalrath_end","is":"spare"}`: "Đồng Tro vẫn nóng, nhưng nóng theo kiểu khó chịu. Bạn để bà ấy bị xích tiếp. Ta không trách. Ta chỉ không thể nhìn thẳng vào mắt bạn."
  - nếu `{"flag":"kalrath_end","is":"bond"}`: "Đồng Tro đang ấm lên theo một kiểu ta chưa thấy. Bạn đã phá xích. Ta nghe nói bà ấy cười. Ba trăm năm mới cười một lần."
  1. "Tôi đã chọn rồi." → [a2]

[a2] Valdor: "Ta vui nếu bạn thở được sau điều bạn chọn. Còn nếu không, nói với ta. Ta không hứa giúp được, nhưng ta ngồi nghe được."
  1. "Cảm ơn." ⏹ kết thúc _(đặt `valdor_ash=yes`; +1 thân thiết)_


### `statue_bread` · Tượng đá
Mở khi: {"notFlag":"statue_fed"} (không gắn với bước nào).

[s1] (bắt đầu) Tượng đá: "Bức tượng đá có bàn tay giơ ra, lòng bàn tay ngửa, như đang xin. Nếu có thứ gì nằm trong túi bạn, đây là lúc đặt vào."
  1. "Đặt một ổ bánh mì vào tay tượng. (1 bánh mì)" → [s2] _(trả 1 Bánh mì)_
  2. "Để yên." ↩ đóng, mở lại được

[s2] Tượng đá: "Bàn tay đá khép lại quanh ổ bánh, rồi mở ra lần nữa. Trong lòng bàn tay có một nắm hạt đỏ như than. Bức tượng không nhúc nhích gì thêm, nhưng bạn thề nó vừa gật đầu."
  1. "Nhận hạt." ⏹ kết thúc _(đặt `statue_fed=yes`; +2 thân thiết; thưởng 1 seed:dragon_fire)_


### `lira_fading` · Lira
Mở khi: {"flag":"exam_done","veinBelow":40} (không gắn với bước nào).

[f1] (bắt đầu) _(sad)_ Lira: "Anh ơi, hôm nay em nhìn bàn tay mình, thấy qua được cả cái bàn. Em thấy lạ lắm. Em có nên sợ không?"
  1. "Không sao, em ăn chút gì đi." → [f2]
  2. "Đừng nhìn nữa." → [f2]

[f2] _(sad)_ Lira: "Dạ. Em ăn. Nhưng anh đừng buồn nhé. Em đang ở đây mà."
  1. "Ừ. Anh biết." ⏹ kết thúc _(đặt `lira_fading=yes`; +1 thân thiết)_


### `ilva_low` · Ilva
Mở khi: {"flag":"truth_told","veinBelow":25} (không gắn với bước nào).

[i1] (bắt đầu) _(sad)_ Ilva: "Bà nói thẳng: Mạch của Lira xuống dưới hai phần tư rồi. Bà không muốn tính nữa. Nếu bạn còn đồ có thể nuôi con bé, đừng để lại."
  1. "Tôi sẽ lo." ⏹ kết thúc _(đặt `ilva_low=yes`)_

## 4. Các cờ (lựa chọn) và nơi chúng được dùng

| Cờ | Được đặt bởi (hội thoại=giá trị) | Dùng ở |
|---|---|---|
| `wake_done` | wake_scene=yes | bước lamp_wake/wake |
| `gate_passed` | gate_scene=yes | bước lamp_wake/gate |
| `zeph_met` | zeph_intro=yes | bước lamp_wake/zeph |
| `chicken` | zeph_intro=spared, zeph_intro=fed, zeph_intro=killed | chưa dùng ở đâu (chỉ để ghi nhận) |
| `lira_met` | lira_meet=yes | bước lamp_lira/meet |
| `lira_lamp_intro` | lira_lamp=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `lira_teach1` | lira_teach1=tb, lira_teach1=td, lira_teach1=pk | bước lamp_lira/teach |
| `glove_given` | valdor_glove=yes | bước lamp_village/valdor |
| `warned` | guard_warning=yes | bước lamp_night/warning |
| `night_done` | night_scene=yes | bước lamp_night/night |
| `mist_envoy` | mist_scene=yes | bước forest_mist/envoy |
| `veyra_end` | veyra_talk=spare, veyra_talk=kill, veyra_talk=bond | bước forest_veyra/parley; lời thoại stone_scene[s1]; câu trả lời trong hen_crown[c1]; câu trả lời trong hen_crown[c1]; câu trả lời trong hen_crown[c1]; mở hội thoại valdor_after; lời thoại valdor_after[a1]; lời thoại valdor_after[a1]; lời thoại valdor_after[a1]; lời thoại valdor_after[a2]; lời thoại valdor_after[a2]; lời thoại valdor_after[a2]; mở hội thoại zeph_after_veyra; lời thoại zeph_after_veyra[a1]; lời thoại zeph_after_veyra[a1]; lời thoại zeph_after_veyra[a1]; lời thoại zeph_after_veyra[a2] |
| `stone_told` | stone_scene=yes | bước forest_stone/stone |
| `prophecy_1` | prophecy_scene=yes | bước forest_stone/prophecy; mở hội thoại hen_crown |
| `glove_reach` | prophecy_scene=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `lira_teach2` | lira_teach2=tb, lira_teach2=td, lira_teach2=pk | bước forest_stone/lira |
| `body_found` | body_scene=yes | bước swamp_body/found |
| `water_warn` | orrin_envoy=yes | bước swamp_body/envoy |
| `neris_met` | neris_meet=hide, neris_meet=report | bước swamp_water/neris |
| `lab_seen` | lab_scene=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `raid_warned` | kael_warn=yes | bước swamp_water/warn |
| `naiya_end` | naiya_talk=kill, naiya_talk=spare, naiya_talk=bond | bước swamp_mother/naiya; mở hội thoại neris_after; lời thoại neris_after[n1]; lời thoại neris_after[n1]; lời thoại neris_after[n2]; mở hội thoại zeph_after_naiya; lời thoại zeph_after_naiya[a1]; lời thoại zeph_after_naiya[a1]; lời thoại zeph_after_naiya[a1] |
| `gone_neris` | naiya_talk=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `vein_known` | vein_scene=yes | bước swamp_mother/reveal |
| `second_body` | second_body=yes | bước swamp_order/second |
| `kael_said` | kael_night=keep, kael_night=lira, kael_night=rook | bước swamp_order/kael |
| `lira_teach3` | lira_teach3=tb, lira_teach3=td, lira_teach3=pk | bước swamp_order/lira |
| `raid_done` | raid_dawn=loss, raid_dawn=safe | bước swamp_water/dawn |
| `gone_baker` | raid_dawn=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `hen_seen` | hen_first=yes | mở hội thoại hen_first |
| `hen_crown` | hen_crown=follow, hen_crown=keep | chưa dùng ở đâu (chỉ để ghi nhận) |
| `frog_fed` | frog_coin=yes | mở hội thoại frog_coin |
| `valdor_after` | valdor_after=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `neris_after` | neris_after=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `rook_seen` | rook_start=yes | bước forest_mist/rook |
| `chase_active` | rook_start=yes, rook_end=no | chưa dùng ở đâu (chỉ để ghi nhận) |
| `rook_met` | rook_end=help, rook_end=give | bước forest_mist/rook_end |
| `dl_s1` | dl_s1=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `dl_s2` | dl_s2=keep, dl_s2=tell | chưa dùng ở đâu (chỉ để ghi nhận) |
| `dl_s3` | dl_s3=refuse, dl_s3=wait | chưa dùng ở đâu (chỉ để ghi nhận) |
| `gh_s1` | gh_s1=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `gh_s2` | gh_s2=comply, gh_s2=falsify | chưa dùng ở đâu (chỉ để ghi nhận) |
| `gh_s3` | gh_s3=defy, gh_s3=hold | chưa dùng ở đâu (chỉ để ghi nhận) |
| `hk_s1` | hk_s1=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `hk_s2` | hk_s2=guard, hk_s2=detour | chưa dùng ở đâu (chỉ để ghi nhận) |
| `hk_s3` | hk_s3=watch | chưa dùng ở đâu (chỉ để ghi nhận) |
| `ht_s1` | ht_s1=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `ht_s2` | ht_s2=church, ht_s2=secret, ht_s2=split | chưa dùng ở đâu (chỉ để ghi nhận) |
| `ht_s3` | ht_s3=keep, ht_s3=tell | chưa dùng ở đâu (chỉ để ghi nhận) |
| `zeph_hollow` | zeph_hollow=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `zeph_pool` | zeph_pool=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `zeph_after_veyra` | zeph_after_veyra=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `zeph_after_naiya` | zeph_after_naiya=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `tor_missing` | tor_missing=yes | bước crag_dig/call |
| `gone_miner` | tor_missing=yes, rescue_scene=no | chưa dùng ở đâu (chỉ để ghi nhận) |
| `machine_choice` | order_scene=off, order_scene=on, rescue_scene=off | bước crag_dig/order; câu trả lời trong rescue_scene[r1]; câu trả lời trong rescue_scene[r1]; lời thoại ordun_talk[u1]; lời thoại ordun_talk[u2]; lời thoại valdor_crag[a2]; lời thoại valdor_crag[a2] |
| `rescue` | rescue_scene=tor, rescue_scene=all | bước crag_trapped/rescue |
| `ordun_end` | ordun_talk=spare, ordun_talk=kill, ordun_talk=bond | bước crag_trapped/ordun; mở hội thoại zeph_after_ordun; lời thoại zeph_after_ordun[a1]; lời thoại zeph_after_ordun[a1]; lời thoại zeph_after_ordun[a1]; mở hội thoại valdor_crag; lời thoại valdor_crag[a1]; lời thoại valdor_crag[a1]; lời thoại valdor_crag[a1] |
| `vision_seen` | skadira_vision=yes | bước crag_peak/vision; mở hội thoại skadira_verse |
| `glove_hold` | skadira_vision=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `lira_teach4` | lira_teach4=tb, lira_teach4=td, lira_teach4=pk | bước crag_peak/lira |
| `zeph_heart` | zeph_heart=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `zeph_after_ordun` | zeph_after_ordun=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `valdor_crag` | valdor_crag=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `skadira_verse` | skadira_verse=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `exam_done` | ilva_exam=yes | bước ash_fade/exam; mở hội thoại lira_fading |
| `truth_told` | ilva_truth=yes | bước ash_fade/truth; mở hội thoại ilva_low |
| `ash_go` | valdor_go=yes | bước ash_field/go |
| `dream_seen` | ash_dream=yes | bước ash_field/dream |
| `kalrath_end` | kalrath_talk=spare, kalrath_talk=kill, kalrath_talk=bond | bước ash_dragon/kal; mở hội thoại zeph_after_kalrath; lời thoại zeph_after_kalrath[a1]; lời thoại zeph_after_kalrath[a1]; lời thoại zeph_after_kalrath[a1]; mở hội thoại valdor_ash; lời thoại valdor_ash[a1]; lời thoại valdor_ash[a1]; lời thoại valdor_ash[a1] |
| `scale_seen` | scale_vision=yes | bước ash_memory/scale |
| `lira_teach5` | lira_teach5=tb, lira_teach5=td, lira_teach5=pk | bước ash_memory/lira |
| `hook4` | lira_hook4=yes | bước ash_memory/hook |
| `zeph_ash` | zeph_ash=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `zeph_after_kalrath` | zeph_after_kalrath=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `valdor_ash` | valdor_ash=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `statue_fed` | statue_bread=yes | mở hội thoại statue_bread |
| `lira_fading` | lira_fading=yes | chưa dùng ở đâu (chỉ để ghi nhận) |
| `ilva_low` | ilva_low=yes | chưa dùng ở đâu (chỉ để ghi nhận) |

## 5. Hệ quả của các lựa chọn

Cờ đặt ra nhưng chưa có hệ quả nào trong truyện: `chicken`, `lira_lamp_intro`, `glove_reach`, `lab_seen`, `gone_neris`, `gone_baker`, `hen_crown`, `valdor_after`, `neris_after`, `chase_active`, `dl_s1`, `dl_s2`, `dl_s3`, `gh_s1`, `gh_s2`, `gh_s3`, `hk_s1`, `hk_s2`, `hk_s3`, `ht_s1`, `ht_s2`, `ht_s3`, `zeph_hollow`, `zeph_pool`, `zeph_after_veyra`, `zeph_after_naiya`, `gone_miner`, `glove_hold`, `zeph_heart`, `zeph_after_ordun`, `valdor_crag`, `skadira_verse`, `zeph_ash`, `zeph_after_kalrath`, `valdor_ash`, `lira_fading`, `ilva_low`. Đây là chỗ có thể mở rộng thêm nhánh.

## 6. Trang nhật ký

- Trang nhật ký của Han, ngày thứ ba (`journal-1`, nhận ở: hội thoại wake_scene): Ngày thứ ba ở làng Ngọn Đèn. Họ gọi tôi là người được gọi tới, như thể tôi tự chọn đến. Ngọn đèn giữa làng còn sáng nhưng nhỏ đi mỗi đêm. Cô giữ đèn tên Ilva, còn trẻ mà mắt đã mệt như người già. Cô bảo lửa sống nhờ những gì người ta góp vào. Tôi góp tấm ván đầu tiên. Nghĩ lại thấy ngớ ngẩn, nhưng đêm đó tôi ngủ được.
- Trang nhật ký của Han, chữ nghiêng (`journal-2`, nhận ở: ngọn đèn giai đoạn 1): Làng ổn lại rồi. Dân làng đứng quanh đèn đến khuya, ai cũng cười. Tôi thì cứ nhìn bìa rừng. Bóng tối ngoài đó không lùi, nó đứng chờ, và có thứ gì đó đang học cách đi vòng qua ánh sáng. Nếu bạn đọc được trang này, đừng qua cầu đá lúc trời tối.
- Trang nhật ký của Han, mực đã nhoè (`journal-3`, nhận ở: ngọn đèn giai đoạn 2): Tấm gương bắt ánh trăng rồi hắt ra tận đồng cỏ. Dưới ánh đó vùng hoang trông không chết, nó đang ngủ. Ilva bảo ngọn đèn này là ngọn thứ bảy trong bảy ngọn từng giữ Đêm Dài ở ngoài thế giới. Sáu ngọn kia tắt rồi. Tôi sẽ đi tìm chúng.
- Trang nhật ký của Han, nét chữ vội (`journal-4`, nhận ở: ?): Rừng không thù ai. Con rắn nằm đó từ trước cả làng, và nó chỉ muốn được hứa một điều thật. Tôi hứa trả gỗ, rồi mãi chưa trả. Nếu bạn đọc được trang này, đừng để lời hứa của tôi nằm lại.
- Trang nhật ký của Han, mực lem (`journal-5`, nhận ở: ?): Đầm có mùi thuốc. Tôi thấy Ilva mang túi tới nhà Kael, và Kael cứ uống mà không hỏi. Người ta tin nhau nhiều quá nên nghĩ không cần hỏi. Tôi viết trang này rồi sẽ giấu dưới đá, ở chỗ ngọn đèn.
- Trang nhật ký của Han, nét chữ cứng (`journal-6`, nhận ở: ?): Dưới núi có tiếng đập đều như nhịp tim. Tôi xuống hầm ba lần và ba lần nghe cùng một nhịp: một, ba, hai. Tôi nghĩ nó đang đếm thứ gì đó. Người trong hầm mặc áo xám bảo họ đang cứu chúng tôi, và họ không nói dối. Chuyện đó mới đáng sợ.
- Trang nhật ký của Han, giấy cháy xém mép (`journal-7`, nhận ở: ?): Tôi tới Đồng Tro vào mùa mà gió thổi ngược. Con rồng không cắn tôi. Nó nhìn tôi và hỏi tôi có biết cái xích trên cổ nó là của ai không. Tôi bảo tôi biết. Nó bảo vậy thì tôi nợ nó một câu trả lời, và tôi vẫn chưa trả.

## 7. Lời thoại thay đổi theo chương

Ilva
- từ chương `lamp_night`: "Bà không ngủ nổi từ đêm đó. Con cũng nên nghỉ."
- từ chương `crag_peak`: "Lira lạnh quá. Bà đắp cho em ba lớp chăn mà tay em vẫn lạnh. Có gì đó không đúng."
- từ chương `ash_fade`: "Lira lạnh dần. Bà đắp ba lớp chăn mà tay em vẫn lạnh. Bà biết đó là gì, và bà ghét việc mình biết."

Pell
- từ chương `forest_mist`: "Sương ngoài ruộng dày hơn mọi năm. Cây trồng không héo, nhưng cứ chậm lớn như đang chờ gì đó."
- từ chương `crag_dig`: "Tiếng đập dưới núi làm gà mái không đẻ. Tôi nói thế để bạn biết đừng bỏ qua."
- từ chương `ash_field`: "Đất phía nam ấm hơn mọi năm. Cây ở đó chín sớm một tuần. Tôi không biết nên mừng hay lo."

Borra
- từ chương `forest_mist`: "Người Sương Mai tới mua đinh mà không dám ở lại. Họ bảo đường về cứ dẫn họ quay vòng."
- từ chương `crag_dig`: "Quặng từ núi về hôm nay có vị lạ, như đá đang nhớ gì đó."
- từ chương `ash_field`: "Tro từ Đồng Tro về làng làm lò rèn bám bụi đỏ. Tôi nghĩ thép mới sẽ tốt, mà tôi không biết vì sao."

Mira
- từ chương `forest_mist`: "Thương nhân qua đây ít hẳn. Ai cũng kể đường biến mất, mà chẳng ai dám nói ai làm."
- từ chương `crag_peak`: "Có tin Lira ngất trên đường xuống núi. Bạn đừng quên mang cô ấy đi nghỉ."
- từ chương `ash_dragon`: "Có tin rồng bị xích. Tôi bán đồ cho cả hai phe nên tôi không nói gì cả."

Kael
- từ chương `lamp_night`: "Họ sẽ quay lại. Tôi chưa biết khi nào."
- từ chương `crag_dig`: "Hội Gãy Xích. Tôi từng nghe tên đó trong báo cáo, và mỗi lần là một trang bị gạch đen."
- từ chương `ash_dragon`: "Ta nghe nói chuỗi ấn trên cổ con rồng là của Hội đồng. Ta chưa dám tin."

Thessa
- từ chương `swamp_body`: "Torvin chết nhẹ lắm, không vết thương. Thuốc nào làm người ta chết nhẹ vậy, tôi không biết."
- từ chương `crag_trapped`: "Người dưới hầm bị bụi đá vào phổi. Tôi pha thuốc cả đêm. Bạn mang cho họ thêm thảo dược nhé."

Orrin
- từ chương `swamp_mother`: "Ngươi đã làm một việc mà ta đợi cả đời. Ta sẽ làm thuốc cho ngươi, miễn ngươi đừng hỏi ta vì sao ta biết đọc dòng chảy."
- từ chương `ash_dragon`: "Rồng bị giữ. Tôi biết từ lâu. Tôi không nói, vì ta cũng đang bị giữ."

Tor
- từ chương `swamp_body`: "Dưới hầm tôi nghe nhiều thứ. Hôm nay nghe cả tiếng người tranh nhau chuyện ai sẽ bị ghi tên tiếp."
- từ chương `crag_trapped`: "Dưới đó tối lắm. Tôi vẫn thấy tối khi nhắm mắt. Cảm ơn bạn, thật đấy."
- từ chương `ash_field`: "Dưới Đồng Tro cũng có hầm. Tôi nghe tiếng gõ dưới đó, mà không phải của thợ."

Bram
- từ chương `forest_mist`: "Rào dựng xong thì sương khựng lại. Tôi không hiểu vì sao, nhưng tôi không hỏi."

Sera
- từ chương `forest_mist`: "Dấu thú trong rừng đổi hướng hết. Tôi đi cùng một lối cả chục năm mà nay lạc."
- từ chương `crag_peak`: "Dấu chân trên đỉnh núi chỉ có một đôi. Người ở trên đó không đi lại nhiều."
- từ chương `ash_field`: "Dấu chân ở Đồng Tro dẫn thẳng tới những bức tượng, rồi mất. Tôi không dám đi tiếp."

Pip
- từ chương `swamp_body`: "Torvin ngồi bên tôi mười năm. Nay cái ghế đó trống. Tôi không muốn ra bãi sông nữa."
- từ chương `crag_trapped`: "Cá ở sông đi sâu hơn từ khi núi rung. Tôi nghĩ nó cũng nghe thấy gì đó."
- từ chương `ash_dragon`: "Cá ở suối nóng bên Đồng Tro chín ngay khi vừa mắc câu. Tôi không dám ăn."

Marta
- từ chương `swamp_body`: "Bà nướng thêm một ổ bánh cho nhà Torvin, rồi mới nhớ nhà đó không còn ai."
- từ chương `crag_trapped`: "Tor về rồi, bà làm cho anh ấy cái bánh to nhất. Anh ấy khóc khi cắn miếng đầu."
- từ chương `ash_fade`: "Bà làm cho Lira một cái bánh nóng. Em ăn hết mà không nói cảm ơn. Lạ lắm, em vốn lễ phép."

Zahir
- từ chương `swamp_mother`: "Ngươi nên đi khi nước còn trong. Ta thấy nhiều làng ở đây rồi biến mất cùng sương."

Lira
- từ chương `swamp_order`: "Em mơ thấy bãi sông. Em không biết mình đứng đó làm gì."
- từ chương `forest_stone`: "Anh Valdor kể về con rắn. Em muốn gặp nó, nhưng em chưa dám."
- từ chương `crag_peak`: "Em mơ thấy đỉnh núi. Em không nhớ mình từng lên đó."
- từ chương `ash_fade`: "Em thấy mình nhẹ hơn mọi hôm. Anh nhìn em kìa, sao anh buồn?"

Zeph
- từ chương `swamp_body`: "Có chuyện không hay trong làng nhỉ. Tôi nghe rồi, tôi sợ thật."
- từ chương `ash_fade`: "Lira mờ rồi hả. Tôi biết chuyện này sẽ tới. Tôi chưa từng quen ai không mờ."

Valdor
- từ chương `forest_stone`: "Cái găng chưa quen tay bạn thì đừng dùng ở chỗ nguy hiểm. Mất ba ngày mới thuộc."
- từ chương `swamp_mother`: "Nước đầm thay đổi rồi. Ta chưa biết tốt hay xấu, nhưng không còn đục như hôm trước."
- từ chương `ash_memory`: "Ta có chuyện cần nói với bạn, nhưng chưa phải hôm nay. Hôm nay bạn nghỉ đi."

Isolde
- từ chương `swamp_body`: "Giáo hội có phần trong vụ này, tôi biết. Tôi chưa biết phần nào."

Rook
- từ chương `crag_dig`: "Dấu bàn tay mười ba ngón. Tôi chưa thấy nó trước đây, và tôi ghét điều tôi chưa thấy."
- từ chương `crag_peak`: "Bạn gặp bà Skadira rồi. Ngón tay tôi lạnh khi nghe tên bà. Tôi không biết vì sao."
- từ chương `ash_dragon`: "Con rồng bị giữ bằng một chuỗi ấn mà tôi từng thấy trên tường hầm. Tôi không muốn nói thêm."

