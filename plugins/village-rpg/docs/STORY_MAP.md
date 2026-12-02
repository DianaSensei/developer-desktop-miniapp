# Bản đồ cốt truyện

> File này được sinh tự động từ nội dung game (`npm run story-map`). Muốn đổi, sửa nội dung trong `plugins/village-rpg/ui/content` rồi chạy lại.

## 1. Tổng quan

- 10 chương, 37 bước, 15 trang nhật ký, 14 cuộc hội thoại.
- Thứ tự chương (mũi tên = phải xong trước): arrival; arrival → bridge; bridge → swamp; bridge → crag; bridge → ash; swamp + crag + ash → union; union → trail; trail → lost_lands; lost_lands → long_night; long_night → finale.

## 2. Các chương và bước

### Chương 1 · Ngọn lửa của làng  `arrival`

> Mở đầu: Một lá thư không đề tên đưa bạn tới làng Ngọn Đèn. Ngọn đèn giữa làng tắt từ mùa đông, và bà giữ đèn Ilva nhìn bạn như đã đợi từ lâu.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📖 Làm quen | Hoàn thành ngày đầu tiên | · | hoàn thành ngày đầu tiên | · |
| 2 | 🔥 Thắp đèn | Thắp lửa ngọn đèn canh (góp ván, đá, vàng ở ngọn đèn) | · | thắp ngọn đèn giai đoạn 1: Thắp lửa | · |

Kết chương: Ngọn lửa cháy lại, nhỏ nhưng chịu được gió. Dân làng đứng quanh đèn đến khuya. Kael mở rào chắn cây cầu đá, lần đầu sau mấy tháng. Ilva nói khẽ: "Lửa này sống bằng những thứ người ta góp vào. Đừng quên."

Thưởng chương: 150 vàng, 3 Thuốc hồi máu

### Chương 2 · Bên kia cây cầu đá  `bridge`
Cần xong trước: `arrival`

> Mở đầu: Cầu đá đã mở. Kael đứng chờ ở đầu cầu, tay nắm chặt cán giáo. Ông nói bên kia sông bóng tối không lùi, nó chỉ đứng đợi.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nói chuyện với Kael ở đầu cầu đá (phía đông làng) | · | chờ lựa chọn "bridge_ready" trong hội thoại | 1 Kiếm gỗ, 2 Thuốc hồi máu |
| 2 | 🛡 Trang bị | Cầm vũ khí lên (C → Trang bị) | · | mặc trang bị (weapon) | · |
| 3 | ⚔️ Chiến đấu | Đánh bại 3 Chất nhờn bóng bên kia cầu | Kael | hạ Chất nhờn bóng ×3 | 60 vàng |
| 4 | 📍 Đến nơi | Tìm trại cũ của người đến trước trong rừng hoang | Kael | đến Trại cũ | 1 Lõi than hồng, 📜 Trang nhật ký của Han, kẹp dưới hòn đá ở trại cũ |
| 5 | 🔥 Thắp đèn | Thắp Gương phản chiếu trên ngọn đèn để soi sáng rừng sâu | Ilva | thắp ngọn đèn giai đoạn 2: Gương phản chiếu | · |
| 6 | ⚔️ Chiến đấu | Hạ Kẻ Nuốt Lửa trong rừng sâu | Kael | hạ Kẻ Nuốt Lửa | 📜 Trang nhật ký của Han, viết vội bằng than |

Kết chương: Kẻ Nuốt Lửa ngã xuống, rừng sâu thở ra một làn sương ấm. Trong trại cũ bạn tìm thấy nhật ký của người đến trước: ông đi tìm sáu ngọn lửa khác và không ai thấy ông quay về. Ngọn đèn của làng là ngọn thứ bảy.

Thưởng chương: 300 vàng, 1 Bùa đèn nhỏ

### Chương 3 · Ẩn sĩ giữa đầm  `swamp`
Cần xong trước: `bridge`

> Mở đầu: Trang nhật ký cuối chỉ có một dòng: "Ngọn lửa thứ hai tắt ở chỗ có nước." Phía nam là đầm lầy phủ sương, và trong đó có một ẩn sĩ ít ai dám làm phiền.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Tìm Orrin, ẩn sĩ ở sâu trong Đầm lầy Sương (phía nam, theo đường mòn) | · | chờ lựa chọn "swamp_hermit" trong hội thoại | 2 Thuốc hồi máu |
| 2 | 📍 Đến nơi | Đến Lều ẩn sĩ giữa đầm, xem ông giữ những gì | · | đến Lều ẩn sĩ | 📜 Trang nhật ký của Han, ướt ở mép |
| 3 | ⚔️ Chiến đấu | Đánh bại 5 Chất nhờn đầm | Orrin | hạ Chất nhờn đầm ×5 | 100 vàng |
| 4 | ⚔️ Chiến đấu | Hạ Mẹ Đầm ở giữa đầm lầy | Orrin | hạ Mẹ Đầm | 200 vàng, 📜 Trang nhật ký của Han, rách ở mép |

Kết chương: Mẹ Đầm ngã xuống, mặt nước lặng hẳn. Orrin kể đầm này từng là con sông chảy qua làng, trước khi Đêm Dài nuốt nó. Ngọn lửa thứ hai cháy lại, bé như đốm đóm trong lòng bàn tay bạn.

Thưởng chương: 400 vàng, 1 Bùa thảo dược, 1 Lõi than hồng

### Chương 4 · Lò than trên núi  `crag`
Cần xong trước: `bridge`

> Mở đầu: Con sông cũ chảy từ núi xuống. Trên Núi Đá Xám có người thợ mỏ tên Tor, vẫn ở lại giữ tiền đồn. Ông biết vì sao ngọn lửa thứ ba tắt.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Lên Núi Đá Xám tìm Tor, thợ mỏ ở tiền đồn (phía đông, sau bụi gai) | · | chờ lựa chọn "crag_miner" trong hội thoại | 120 vàng |
| 2 | 📍 Đến nơi | Đến Tiền đồn thợ mỏ và xem điều Tor để lại | · | đến Tiền đồn thợ mỏ | 📜 Trang nhật ký của Han, khắc trên thanh gỗ ở tiền đồn |
| 3 | 📦 Nộp | Nộp 6 quặng sắt cho Tor để nhóm lại lò | Tor | nộp 6 Quặng sắt cho Tor | 80 vàng |
| 4 | ⚔️ Chiến đấu | Đánh bại 2 Tượng đá chặn đường mỏ | Tor | hạ Tượng đá ×2 | 120 vàng |
| 5 | ⚔️ Chiến đấu | Hạ Cự thạch trên đỉnh núi | Tor | hạ Cự thạch | 200 vàng |

Kết chương: Cự thạch vỡ thành đá vụn, bên trong có một viên than đã nguội. Tor đặt nó vào lò rèn, và nó bén lửa ngay. "Lửa đâu có chết," ông nói. "Nó chờ có người chịu thêm củi." Ngọn lửa thứ ba cháy lên.

Thưởng chương: 500 vàng, 1 Giáp sắt, 1 Lõi than hồng

### Chương 5 · Đền tro  `ash`
Cần xong trước: `bridge`

> Mở đầu: Đồng Tro nằm xa nhất, về phía đông nam. Nhật ký nói ngọn lửa đầu tiên của thế giới cháy ở đó, từ trước khi có làng, trước cả khi có tên gọi.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Đến Đền tro ở Đồng Tro, xa nhất về phía đông nam | · | đến Đền tro | 1 Lõi than hồng, 📜 Trang nhật ký của Han, khắc trên đá ở đền tro |
| 2 | ⚔️ Chiến đấu | Đánh bại 4 Sói than hồng quanh đền | Ilva | hạ Sói than hồng ×4 | 150 vàng |
| 3 | ⚔️ Chiến đấu | Hạ Chúa Tàn Tro trấn giữ đền | Ilva | hạ Chúa Tàn Tro | 250 vàng |

Kết chương: Chúa Tàn Tro tan thành tro ấm. Trên đền, ngọn lửa đầu tiên cháy lại, không rực rỡ nhưng thật. Giờ bạn nghe rõ hơn tiếng gọi đã đưa mình tới làng: nghe như ba ngọn lửa đang tìm nhau.

Thưởng chương: 600 vàng, 1 Bùa than hồng, 1 Lõi than hồng, 4 Thuốc hồi máu

### Chương 6 · Ba ngọn lửa hợp nhất  `union`
Cần xong trước: `swamp`, `crag`, `ash`

> Mở đầu: Bạn về làng với ba tàn lửa trong túi. Ilva đã đứng cạnh ngọn đèn từ sớm, như biết trước bạn sẽ về.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nói chuyện với Ilva bên ngọn đèn | · | chờ lựa chọn "ilva_truth" trong hội thoại | 📜 Trang giấy gấp nhỏ của Ilva |
| 2 | 🔥 Thắp đèn | Thắp Ngọn lửa hợp nhất: góp đủ cho ngọn đèn giai đoạn 3 | Ilva | thắp ngọn đèn giai đoạn 3: Ba ngọn lửa hợp nhất | · |

Kết chương: Ba ngọn lửa xa nhập vào ngọn đèn làng, ánh sáng chạm tới bìa đồng. Ilva im rất lâu rồi cười, lần đầu bạn thấy bà không còn mệt. "Bốn mươi năm tôi giữ lửa một mình," bà nói. "Hóa ra đâu cần phải vậy."

Thưởng chương: 700 vàng, 4 Thuốc hồi máu

### Chương 7 · Dấu chân người đến trước  `trail`
Cần xong trước: `union`

> Mở đầu: Ilva kể người đến trước bạn tên Han. Ông đi tìm hai ngọn lửa còn lại ở phía nam. Dấu vết của ông còn ở nhà một người đánh cá, ở một trại trong rừng sồi, và ở một con sói vẫn nhớ ông.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Đến Chòi bên hồ, nơi Han từng nghỉ chân | Pip | đến Chòi bên hồ | 📜 Trang nhật ký của Han, ở chòi bên hồ |
| 2 | 💬 Trò chuyện | Hỏi Pip, người đánh cá, về người lạ năm xưa | · | chờ lựa chọn "trail_pip" trong hội thoại | 120 vàng |
| 3 | ⚔️ Chiến đấu | Hạ Sói đầu đàn canh con đường rừng sâu | Sera | hạ Sói đầu đàn | 250 vàng |
| 4 | 📍 Đến nơi | Đến Trại rừng sồi ở cực nam, nơi dấu vết Han dừng lại | · | đến Trại rừng sồi | 📜 Trang nhật ký của Han, trang cuối, ở trại rừng sồi |

Kết chương: Sói đầu đàn nằm xuống, thôi gầm gừ. Nó canh đường cho một người chưa bao giờ trở lại. Giờ bạn hiểu vì sao Han thất bại: ông đi một mình, và một người thì không đủ nhóm lửa.

Thưởng chương: 800 vàng, 1 Bùa thợ săn, 1 Lõi than hồng

### Chương 8 · Sa mạc và thung lũng  `lost_lands`
Cần xong trước: `trail`

> Mở đầu: Trước khi mất, Han thắp thêm được hai ngọn, ở sa mạc và thung lũng. Chúng tắt dần vì không ai thêm củi. Muốn Đêm Dài lùi hẳn thì phải thắp lại cả hai.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Hỏi Zahir, lữ khách sa mạc, về con đường Han đã đi | · | chờ lựa chọn "nomad_answer" trong hội thoại | 150 vàng |
| 2 | 📦 Nộp | Nộp 200 vàng cho Zahir để thuê người dẫn đường qua cát | Zahir | nộp 200 vàng cho Zahir | · |
| 3 | 📍 Đến nơi | Đến Giếng cát giữa Sa mạc Cát Đỏ | Zahir | đến Giếng cát | 📜 Trang nhật ký của Han, dưới giếng cát |
| 4 | 📍 Đến nơi | Đến Phế tích thung lũng ở Thung lũng Xanh | · | đến Phế tích thung lũng | · |
| 5 | ⚔️ Chiến đấu | Hạ Vua Xương ở rừng sồi cực nam | Zahir | hạ Vua Xương | 300 vàng |
| 6 | ⚔️ Chiến đấu | Hạ Nữ Hoàng Băng trên đỉnh Núi Đá Xám | Zahir | hạ Nữ Hoàng Băng | 300 vàng |

Kết chương: Vua Xương và Nữ Hoàng Băng đã ngã xuống, sáu ngọn lửa xa cháy lại, nhỏ nhưng đủ để thấy nhau từ đỉnh núi. Còn ngọn thứ bảy, ngọn đèn ở làng, vẫn chưa cháy trọn.

Thưởng chương: 1000 vàng, 1 Bùa chống lạnh, 2 Lõi than hồng

### Chương 9 · Đêm Dài  `long_night`
Cần xong trước: `lost_lands`

> Mở đầu: Đêm nay trăng không mọc. Bóng tối từ chân trời dồn về làng, đông hơn mọi đêm trước. Đêm Dài đã biết ngọn lửa cuối sắp cháy trọn.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 🔥 Thắp đèn | Thắp ngọn đèn trọn vẹn: góp đủ cho giai đoạn 4 | Ilva | thắp ngọn đèn giai đoạn 4: Bình minh | 📜 Trang giấy của Ilva, buổi sáng sau đêm dài |
| 2 | ⚔️ Chiến đấu | Giữ làng qua đêm: đánh bại 12 Bóng ma đèn tắt | Kael | hạ Bóng ma đèn tắt ×12 | 300 vàng |
| 3 | ⚔️ Chiến đấu | Hạ Vua Nhầy ở rìa đầm lầy phía đông | Kael | hạ Vua Nhầy | 400 vàng |

Kết chương: Trời sáng dần. Dân làng đứng giữa quảng trường, nhìn buổi sáng đầu tiên của họ. Từ Đồng Tro vọng lại một tiếng gầm: thứ đã nuốt sáu ngọn lửa đang tỉnh dậy.

Thưởng chương: 1200 vàng, 1 Bùa lõi nhầy, 5 Thuốc hồi máu

### Chương 10 · Buổi sáng  `finale`
Cần xong trước: `long_night`

> Mở đầu: Rồng Tro là cơn đói đầu tiên của Đêm Dài, thứ đã nuốt sáu ngọn lửa trước bạn. Lần này nó gặp bảy ngọn lửa, và cả một ngôi làng đứng sau lưng bạn.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | ⚔️ Chiến đấu | Hạ Rồng Tro ở Đồng Tro | Ilva | hạ Rồng Tro | 800 vàng |
| 2 | 💬 Trò chuyện | Trở về làng, nói chuyện với Ilva | · | chờ lựa chọn "ending" trong hội thoại | 📜 Trang trắng cuối cùng |

Kết chương: Rồng Tro tan vào tro, và trời sáng thật. Dân làng gọi bạn là người giữ lửa, nhưng bạn biết mình chỉ là người đầu tiên chịu góp củi. Ilva đưa bạn chiếc đèn nhỏ của bà. Từ giờ ngọn lửa là của cả làng, và còn người góp thì nó còn cháy.

Thưởng chương: 3000 vàng, 1 Bùa Long Hỏa, 10 Thuốc hồi máu

## 3. Hội thoại và rẽ nhánh

### `bridge_briefing` · Kael
Mở khi truyện ở bước `bridge/kael`.

[hello] (bắt đầu) Kael: "Bạn là người được gọi tới, đúng không? Tôi gác cầu này bốn chục năm. Ai qua lúc tối thì ít khi về đủ người. Bên kia có gì, bạn muốn nghe trước không?"
  1. "Bên kia có gì?" → [beyond]
  2. "Còn Han, người đến trước tôi?" → [han]
  3. "Tôi sẵn sàng. Mở đường đi." ⏹ kết thúc _(đặt `bridge_ready=yes`; +2 thân thiết)_
  4. "Để tôi nghĩ đã." ↩ đóng, mở lại được

[beyond] _(angry)_ Kael: "Rừng hoang, rồi rừng sâu. Trong đó có thứ ăn ánh lửa, tên là Kẻ Nuốt Lửa. Đèn sáng thì nó yếu, đèn tối thì nó mạnh. Nên cái đèn kia không chỉ để thắp cho vui."
  1. "Hiểu rồi. Mở đường đi." ⏹ kết thúc _(đặt `bridge_ready=yes`; +2 thân thiết)_
  2. "Cho tôi hỏi thêm." → [hello]

[han] _(sad)_ Kael: "Han hả. Ít nói. Ổng qua cầu một đêm không trăng, bảo sẽ về trước sáng. Tôi vẫn đứng đây."
  1. "Tôi sẽ đi tìm ông ấy." → [hello]


### `hermit_river` · Orrin
Mở khi truyện ở bước `swamp/hermit`.

[hello] (bắt đầu) Orrin: "Ngươi tới rồi. Đầm này đợi người biết nhìn lâu lắm. Ngươi có muốn biết nó từng là gì không?"
  1. "Nó từng là gì?" → [river]
  2. "Làm sao giúp nó?" → [help]
  3. "Tôi chỉ ghé qua thôi. Đầm này nguy hiểm." ⏹ kết thúc _(đặt `swamp_hermit=yes`, `swamp_heart=brisk`)_
  4. "Để lúc khác." ↩ đóng, mở lại được

[river] _(sad)_ Orrin: "Một con sông. Nước chảy từ núi qua làng, hồi đó lũ nhỏ ra đây tắm. Lửa tắt thì nước quên mình là sông. Giờ nó chỉ còn nhớ cái đau."
  1. "Tôi sẽ giúp nó nhớ lại." ⏹ kết thúc _(đặt `swamp_hermit=yes`, `swamp_heart=kind`; +3 thân thiết)_
  2. "Chỉ tôi cách đi." → [help]

[help] _(normal)_ Orrin: "Hạ Mẹ Đầm, thứ đang giữ nỗi đau của đầm. Nó ngã xuống thì nước chảy lại. Đừng ghét nó. Nó là cái đầm đang nhớ thôi."
  1. "Được, tôi làm." ⏹ kết thúc _(đặt `swamp_hermit=yes`, `swamp_heart=kind`; +2 thân thiết)_
  2. "Nếu nó cản đường, tôi sẽ không nương tay." ⏹ kết thúc _(đặt `swamp_hermit=yes`, `swamp_heart=brisk`)_


### `miner_forge` · Tor
Mở khi truyện ở bước `crag/miner`.

[hello] (bắt đầu) _(sad)_ Tor: "Tiền đồn này từng có mười người. Giờ còn tôi với cái lò, mà lò tắt mười năm rồi. Bạn lên đây làm gì?"
  1. "Tôi lên giúp ông nhóm lại lò." ⏹ kết thúc _(đặt `crag_miner=yes`, `crag_pledge=help`; +3 thân thiết)_
  2. "Nghe nói ông giữ một viên than." → [coal]
  3. "Tôi chỉ đi ngang." ↩ đóng, mở lại được

[coal] _(sad)_ Tor: "Ai nói với bạn? Ừ, nó nằm trong lò, vẫn còn ấm. Tôi không dám nhóm. Lỡ tay làm nó tắt hẳn thì sao."
  1. "Hai người nhóm thì khỏi sợ. Tôi ở đây." ⏹ kết thúc _(đặt `crag_miner=yes`, `crag_pledge=help`; +3 thân thiết)_
  2. "Tôi lấy nó. Làng cần hơn ông." ⏹ kết thúc _(đặt `crag_miner=yes`, `crag_pledge=take`)_


### `keeper_secret` · Ilva
Mở khi truyện ở bước `union/ilva`.

[hello] (bắt đầu) _(normal)_ Ilva: "Con mang ba ngọn lửa về, bà thấy chúng sáng trong túi con. Bà có chuyện chưa kể với ai... Con nghe được không?"
  1. "Bà nói đi." → [confess]
  2. "Để lúc khác." ↩ đóng, mở lại được

[confess] _(sad)_ Ilva: "Đèn không sống bằng dầu. Nó sống bằng người giữ. Bốn chục năm, mỗi đêm bà cho nó một chút tuổi của mình. Mùa đông năm ngoái bà hết sức, đèn tắt. Cả làng không biết."
  1. "Từ giờ bà đừng giữ một mình. Cả làng sẽ cùng giữ." ⏹ kết thúc _(đặt `ilva_truth=shared`; +4 thân thiết)_
  2. "Tôi sẽ giữ kín cho bà." ⏹ kết thúc _(đặt `ilva_truth=secret`; +2 thân thiết)_
  3. "Sao bà không nhờ ai?" → [why]

[why] _(sad)_ Ilva: "Bà sợ. Họ mà biết đèn đòi người đốt mình thì còn ai dám giữ nữa? Bà chỉ muốn họ ngủ yên. Han cũng nghĩ thế, và con biết ông ấy ra sao rồi."
  1. "Tôi hiểu." → [confess]


### `baker_gift` · Marta
Mở khi: {"flag":"ilva_truth","is":"shared"} (không gắn với bước nào).

[hello] (bắt đầu) _(smile)_ Marta: "Nghe nói con kể hết với cả làng chuyện cái đèn rồi. Bà con bàn tán suốt buổi. Bà nướng ít bánh cho con đây, coi như phần của bà góp vào lửa."
  1. "Cảm ơn bà. Tôi sẽ mang góp vào đèn." ⏹ kết thúc _(+2 thân thiết; thưởng 5 Bánh mì)_


### `fisher_lantern` · Pip
Mở khi truyện ở bước `trail/pip`.

[hello] (bắt đầu) Pip: "Han ngồi đúng chỗ bạn ngồi đó, nhìn hồ cả buổi chiều. Bạn tới hỏi chuyện ổng hả?"
  1. "Ông ấy có để lại gì không?" → [lantern]
  2. "Ông ấy nói gì với ông?" → [said]
  3. "Tôi chỉ muốn nghe chuyện thôi." ⏹ kết thúc _(đặt `trail_pip=yes`, `han_lantern=none`)_

[lantern] _(sad)_ Pip: "Một cái đèn nhỏ. Tôi giữ mười năm, chờ ổng quay lại. Bạn là người đầu tiên hỏi tới nó."
  1. "Cho tôi giữ nó." ⏹ kết thúc _(đặt `trail_pip=yes`, `han_lantern=taken`)_
  2. "Ông cứ giữ. Chỗ nó ở là đây." ⏹ kết thúc _(đặt `trail_pip=yes`, `han_lantern=left`; +3 thân thiết)_

[said] _(smile)_ Pip: "Ổng nói ai cũng cần một bàn tay đưa củi. Tôi cứ tưởng ổng đùa."
  1. "Còn gì nữa không?" → [hello]


### `nomad_riddle` · Zahir
Mở khi truyện ở bước `lost_lands/nomad`.

[hello] (bắt đầu) Zahir: "Ngươi đi theo dấu Han. Ta từng hỏi ông ấy một câu, và ông ấy trả lời sai. Ngươi muốn nghe câu hỏi không?"
  1. "Hỏi đi." → [riddle]
  2. "Han đã trả lời sao?" → [wrong]
  3. "Để sau." ↩ đóng, mở lại được

[wrong] _(sad)_ Zahir: "Ông ấy nói: tôi sẽ làm ngọn đèn cho tất cả. Rồi ông ấy đi một mình, và ta không gặp lại."
  1. "Cho tôi nghe câu hỏi." → [riddle]

[riddle] Zahir: "Ngươi muốn làm ngọn đèn, hay làm người tra dầu?"
  1. "Người tra dầu. Lửa cần nhiều tay." ⏹ kết thúc _(đặt `nomad_answer=fuel`; +3 thân thiết)_
  2. "Ngọn đèn. Phải có ai đó sáng." ⏹ kết thúc _(đặt `nomad_answer=lamp`)_
  3. "Ông muốn nghe câu trả lời nào?" → [meaning]

[meaning] Zahir: "Câu nào cũng được. Ta chỉ muốn xem ngươi chọn gì khi không ai chờ ngươi chọn cho đúng."
  1. "Vậy tôi chọn." → [riddle]


### `keeper_farewell` · Ilva
Mở khi truyện ở bước `finale/farewell`.

[hello] (bắt đầu) _(smile)_ Ilva: "Đêm Dài lùi rồi, mà bà vẫn đứng đây, không thấy mệt. Con làm được điều Han không làm được. Giờ con tính sao?"
  - nếu `{"flag":"ilva_truth","is":"shared"}`: "Sáng nay cả làng đứng sau lưng con, con thấy không? Bà không còn phải giữ một mình nữa, vì con đã nói thật. Giờ con tính sao?"
  - nếu `{"flag":"nomad_answer","is":"lamp"}`: "Con chọn làm ngọn đèn, bà nghe ông lữ khách kể. Bà hiểu, hồi trước bà cũng chọn vậy. Nhưng con thấy rồi đó, con không cần phải sáng một mình. Giờ con tính sao?"
  - nếu `{"flag":"han_lantern","is":"left"}`: "Pip giữ lại cái đèn của Han là đúng. Có thứ nên để yên chỗ cũ. Còn con, giờ con tính sao?"
  - nếu `{"flag":"han_lantern","is":"taken"}`: "Cái đèn của Han đang sáng trong túi con, bà thấy rồi. Ông ấy sẽ mừng. Còn con, giờ con tính sao?"
  1. "Tôi ở lại làng. Đây là nhà tôi." ⏹ kết thúc _(đặt `ending=stay`; +5 thân thiết; thưởng 500 vàng, 📜 Trang trắng cuối cùng)_
  2. "Tôi sẽ đi tìm những ngọn lửa còn lại ngoài kia." ⏹ kết thúc _(đặt `ending=wander`; +3 thân thiết; thưởng 500 vàng, 5 Thuốc hồi máu, 📜 Trang trắng cuối cùng)_
  3. "Cho tôi thêm ít thời gian." ↩ đóng, mở lại được


### `hermit_thanks` · Orrin
Mở khi: {"flag":"swamp_heart","is":"kind"} (không gắn với bước nào).

[hello] (bắt đầu) _(smile)_ Orrin: "Ngươi nhớ tới đầm như nhớ một người quen. Ta chẳng có gì quý, chỉ có thảo dược mọc quanh lều. Cầm lấy đi."
  1. "Cảm ơn ông. Tôi sẽ quay lại thăm." ⏹ kết thúc _(+3 thân thiết; thưởng 6 Thảo dược)_


### `hermit_scold` · Orrin
Mở khi: {"flag":"swamp_heart","is":"brisk"} (không gắn với bước nào).

[hello] (bắt đầu) _(sad)_ Orrin: "Ngươi đi vội quá. Đầm không giận ngươi đâu, nhưng ta thấy tiếc. Nó chỉ cần một lời nói nhẹ."
  1. "Ông nói đúng. Tôi xin lỗi, tôi đã vội." → [hello_kind] _(đặt `swamp_heart=kind`; +2 thân thiết)_
  2. "Tôi còn việc phải làm." ↩ đóng, mở lại được

[hello_kind] _(smile)_ Orrin: "Vậy là tốt. Ngươi biết nhận lỗi. Nhiều người đến sau Han không biết."
  1. "Cảm ơn ông." ⏹ kết thúc


### `miner_thanks` · Tor
Mở khi: {"flag":"crag_pledge","is":"help"} (không gắn với bước nào).

[hello] (bắt đầu) _(smile)_ Tor: "Lò sáng rồi, nhờ bạn ở lại nhóm với tôi. Tôi rèn được mấy thỏi sắt, bạn cầm đi, đừng từ chối."
  1. "Cảm ơn ông. Tôi sẽ dùng cho làng." ⏹ kết thúc _(+2 thân thiết; thưởng 2 Thỏi sắt)_


### `miner_grudge` · Tor
Mở khi: {"flag":"crag_pledge","is":"take"} (không gắn với bước nào).

[hello] (bắt đầu) _(sad)_ Tor: "Viên than đó nằm trong lò mười năm. Bạn lấy vì làng, tôi hiểu. Chỉ là cái lò giờ lạnh đi một chút."
  1. "Tôi sẽ quay lại giúp ông nhóm lò." ⏹ kết thúc _(đặt `crag_pledge=help`; +2 thân thiết)_
  2. "Xin lỗi, tôi cần nó hơn." ↩ đóng, mở lại được


### `epilogue_stay` · Kael
Mở khi: {"flag":"ending","is":"stay"} (không gắn với bước nào).

[hello] (bắt đầu) _(smile)_ Kael: "Bạn ở lại làng à. Vậy tôi có thêm một người gác chung. Bốn chục năm tôi đứng một mình, giờ có người đứng cùng."
  1. "Tôi sẽ luôn có mặt ở cầu." ⏹ kết thúc _(+3 thân thiết; thưởng 200 vàng)_


### `epilogue_wander` · Zahir
Mở khi: {"flag":"ending","is":"wander"} (không gắn với bước nào).

[hello] (bắt đầu) Zahir: "Gió đã dẫn ngươi đi tiếp rồi. Ta thấy ánh sáng ở cực nam. Mang theo thuốc này, và nhớ đừng đi một mình."
  1. "Tôi nhớ." ⏹ kết thúc _(+3 thân thiết; thưởng 3 Thuốc hồi máu)_

## 4. Các cờ (lựa chọn) và nơi chúng được dùng

| Cờ | Được đặt bởi (hội thoại=giá trị) | Dùng ở |
|---|---|---|
| `bridge_ready` | bridge_briefing=yes | bước bridge/kael |
| `swamp_hermit` | hermit_river=yes | bước swamp/hermit |
| `swamp_heart` | hermit_river=brisk, hermit_river=kind, hermit_scold=kind | mở hội thoại hermit_thanks; mở hội thoại hermit_scold |
| `crag_miner` | miner_forge=yes | bước crag/miner |
| `crag_pledge` | miner_forge=help, miner_forge=take, miner_grudge=help | mở hội thoại miner_thanks; mở hội thoại miner_grudge |
| `ilva_truth` | keeper_secret=shared, keeper_secret=secret | bước union/ilva; mở hội thoại baker_gift; lời thoại keeper_farewell[hello] |
| `trail_pip` | fisher_lantern=yes | bước trail/pip |
| `han_lantern` | fisher_lantern=none, fisher_lantern=taken, fisher_lantern=left | lời thoại keeper_farewell[hello]; lời thoại keeper_farewell[hello] |
| `nomad_answer` | nomad_riddle=fuel, nomad_riddle=lamp | bước lost_lands/nomad; lời thoại keeper_farewell[hello] |
| `ending` | keeper_farewell=stay, keeper_farewell=wander | bước finale/farewell; mở hội thoại epilogue_stay; mở hội thoại epilogue_wander |

## 5. Hệ quả của các lựa chọn

Mọi cờ đều có hệ quả.

## 6. Trang nhật ký

- Trang nhật ký của Han, ngày thứ ba (`journal-1`, nhận ở: phần thưởng ngày đầu tiên): Ngày thứ ba ở làng Ngọn Đèn. Họ gọi tôi là người được gọi tới, như thể tôi tự chọn đến. Ngọn đèn giữa làng còn sáng nhưng nhỏ đi mỗi đêm. Cô giữ đèn tên Ilva, còn trẻ mà mắt đã mệt như người già. Cô bảo lửa sống nhờ những gì người ta góp vào. Tôi góp tấm ván đầu tiên. Nghĩ lại thấy ngớ ngẩn, nhưng đêm đó tôi ngủ được.
- Trang nhật ký của Han, chữ nghiêng (`journal-2`, nhận ở: ngọn đèn giai đoạn 1): Lửa cháy lại rồi. Dân làng đứng quanh đèn đến khuya, ai cũng cười. Tôi thì cứ nhìn bìa rừng. Bóng tối ngoài đó không lùi, nó đứng chờ, và có thứ gì đó đang học cách đi vòng qua ánh sáng. Nếu bạn đọc được trang này, đừng qua cầu đá lúc trời tối.
- Trang nhật ký của Han, mực đã nhoè (`journal-3`, nhận ở: ngọn đèn giai đoạn 2): Tấm gương bắt ánh trăng rồi hắt ra tận đồng cỏ. Dưới ánh đó vùng hoang trông không chết, nó đang ngủ. Ilva bảo ngọn đèn này là ngọn thứ bảy trong bảy ngọn từng giữ Đêm Dài ở ngoài thế giới. Sáu ngọn kia tắt rồi. Tôi sẽ đi tìm chúng.
- Trang nhật ký của Han, kẹp dưới hòn đá ở trại cũ (`journal-4`, nhận ở: bridge/camp): Tôi dựng trại ở đây để canh rừng sâu. Trong bóng tối có thứ ăn ánh lửa, ăn như người đói ăn bánh. Hễ đèn làng yếu là nó tiến thêm một bước. Tôi để lại thanh kiếm gãy và ít than hồng. Muốn qua bụi gai đen thì ánh sáng phải đủ mạnh, nghĩa là phải có tấm gương trên ngọn đèn.
- Trang nhật ký của Han, viết vội bằng than (`journal-5`, nhận ở: bridge/boss): Nếu bạn đọc được trang này thì Kẻ Nuốt Lửa đã ngã, ít nhất là tới khi bóng tối tụ lại. Nó chỉ là con chó giữ cửa. Thứ nuôi nó là Đêm Dài: một cơn đói, không có hình dạng, chỉ có sức ăn. Tôi đi tìm sáu ngọn lửa kia đây. Cứ theo những ngọn đèn cũ mà đi.
- Trang nhật ký của Han, ướt ở mép (`journal-6`, nhận ở: swamp/hut): Orrin sống giữa đầm, đứng yên như một cái cây. Ông nói đầm này ngày trước là con sông chảy từ núi xuống làng, và ngọn lửa thứ hai cháy bên bờ nó. Lửa tắt thì nước ngừng chảy, rồi quên mình từng là sông. Giờ nó chỉ còn là một con sông đang cố nhớ.
- Trang nhật ký của Han, rách ở mép (`journal-7`, nhận ở: swamp/matron): Mẹ Đầm chính là cái đầm nhớ ra mình từng là sông, và nhớ thì đau. Bà ngã xuống, nước chảy lại, tới tận chân núi. Tôi đi theo dòng nước. Bạn đọc được trang này thì lên núi, chỗ nước bắt đầu. Ở đó có người thợ mỏ giữ một viên than chưa nguội.
- Trang nhật ký của Han, khắc trên thanh gỗ ở tiền đồn (`journal-8`, nhận ở: crag/outpost): Tor bảo lò của ông tắt vì thiếu củi. Tôi không tin, củi chỉ là cớ. Lửa cần người nhóm, mà người nhóm phải biết mình không nhóm một mình. Tôi thấy ông nhìn viên than rất lâu như nhìn một người bạn. Cự thạch trên đỉnh núi không ăn lửa. Nó giữ cho lửa khỏi bị lấy cắp.
- Trang nhật ký của Han, khắc trên đá ở đền tro (`journal-9`, nhận ở: ash/shrine): Ngọn lửa đầu tiên của thế giới cháy ở đây, trước khi có làng, trước khi có tên. Bảy người giữ lửa đã thắp bảy ngọn quanh vùng này, mỗi người một ngọn, và ai cũng tự đốt mình để giữ. Một người kiệt sức thì ngọn của họ tắt. Đêm Dài thắng như vậy đó, nó chờ cho người ta mệt.
- Trang giấy gấp nhỏ của Ilva (`journal-10`, nhận ở: union/ilva): Han hỏi vì sao đèn tắt hồi mùa đông năm ngoái. Tôi chưa trả lời ai bao giờ. Giờ tôi nói: đèn sống nhờ người giữ nó. Bốn mươi năm, mỗi đêm tôi cho nó một chút năm tháng của mình, vì sợ ngừng thì cả làng chìm trong tối. Mùa đông năm ngoái tôi hết sức, đèn tắt. Tôi tưởng thế là hết. Rồi bạn tới.
- Trang nhật ký của Han, ở chòi bên hồ (`journal-11`, nhận ở: trail/cabin): Tôi nghĩ mình hiểu rồi. Sáu ngọn lửa tắt vì sáu người giữ lửa tự đốt mình. Tôi sẽ không làm vậy. Tôi sẽ thắp lại từng ngọn rồi tự đứng giữ, đủ mạnh cho tất cả. Pip bảo tôi điên, rồi cho tôi một bữa cá nướng và một câu tôi đã không nghe: ai cũng cần một bàn tay đưa củi.
- Trang nhật ký của Han, trang cuối, ở trại rừng sồi (`journal-12`, nhận ở: trail/grove): Tôi sai rồi. Tôi thắp thêm được hai ngọn, nhưng chúng tắt dần vì không ai góp củi. Tôi đã làm đúng cái khiến sáu người trước gục xuống. Lửa không cháy nổi bằng sức một người. Bạn đọc trang này thì đừng đi một mình. Gọi cả làng đi. Để Ilva nghỉ. Xin lỗi, tôi không đủ can đảm để tin điều đó sớm hơn.
- Trang nhật ký của Han, dưới giếng cát (`journal-13`, nhận ở: lost_lands/well): Ở Giếng cát tôi mới hiểu ngọn lửa cần người góp, không cần người hùng. Ông lữ khách già cho tôi nước, kể chuyện bảy người giữ lửa, rồi hỏi: "Anh muốn làm ngọn đèn hay người tra dầu?" Tôi đã trả lời sai.
- Trang giấy của Ilva, buổi sáng sau đêm dài (`journal-14`, nhận ở: long_night/dawn): Sáng nay tôi dậy mà không thấy mệt. Lần đầu sau bốn mươi năm. Cả làng góp vào ngọn đèn: ván, đá, bánh, vàng, toàn thứ nhỏ mà tôi từng nghĩ chẳng đáng gì. Hóa ra chính chúng nuôi lửa. Han ơi, ông nói đúng được một nửa. Ngọn lửa cần cả làng, đâu cần một người giữ.
- Trang trắng cuối cùng (`journal-15`, nhận ở: hội thoại keeper_farewell): Trang này để lại cho người đến sau. Nếu bạn đọc được thì ngọn lửa vẫn cháy và làng vẫn có người góp. Đừng đi một mình, đừng tự đốt mình. Góp một tấm ván, một ổ bánh, một lời chào là được.

## 7. Lời thoại thay đổi theo chương

Ilva
- từ chương `swamp`: "Rừng sâu thở lại được là nhờ con. Han cũng từng đi đường đó. Đừng đi quá xa một mình nhé."
- từ chương `union`: "Ba tàn lửa trong túi con đang sáng. Bà thấy chúng từ tận đây."
- từ chương `long_night`: "Bốn chục năm bà giữ lửa một mình. Bà sai rồi. Lẽ ra phải để cả làng cùng giữ."
- từ chương `finale`: "Cảm ơn con. Cái đèn nhỏ này, bà để dành cho con."

Pell
- từ chương `swamp`: "Từ hồi mở cầu ruộng yên hơn. Năm nay chắc được mùa."
- từ chương `union`: "Nghe nói bạn ra tận Đồng Tro. Tôi sống tới chừng này mà chưa dám qua cầu đá."
- từ chương `long_night`: "Đêm nay chó sủa suốt. Bà con nhớ khóa cửa."
- từ chương `finale`: "Đêm Dài tan rồi. Sáng nay lúa trổ đòng sớm hơn mọi năm."

Borra
- từ chương `swamp`: "Lò nóng lại rồi. Kẻ Nuốt Lửa ngã rồi thì tôi rèn được loại thép tốt hơn."
- từ chương `union`: "Tor trên núi nhờ tôi rèn lại cái búa. Hai ông thợ già gặp nhau đúng lúc."
- từ chương `long_night`: "Rồng Tro mà tan thì sắt hết đòi lửa của tôi. Cầm chắc kiếm vào."
- từ chương `finale`: "Bạn rèn được kiếm tốt, còn tôi rèn được kiếm cho cả làng. Cảm ơn."

Mira
- từ chương `swamp`: "Cầu mở thì hàng tới. Mà hàng nào có người mua mới là hàng tốt."
- từ chương `union`: "Nghe nói ở Đồng Tro có tro nóng không bao giờ nguội. Mang về đây, tôi mua giá cao."
- từ chương `long_night`: "Mấy tuyến buôn phía nam im ắng quá. Bạn đi qua đó thì nhớ báo tôi."
- từ chương `finale`: "Làng đông khách hơn bao giờ hết. Ánh đèn bán chạy hơn mọi thứ tôi từng bán."

Kael
- từ chương `swamp`: "Gác bốn chục năm mới thấy cầu mở. Tôi cứ tưởng sẽ không có ngày này."
- từ chương `union`: "Từ cầu tôi thấy ánh lửa xa ở phía đông nam. Bạn thắp cái nào vậy?"
- từ chương `long_night`: "Đêm nay bóng ma đông hơn. Giữ chắc giáo, đừng để chúng lại gần đèn."
- từ chương `finale`: "Tôi chưa thấy bình minh nào đẹp thế này. Được đứng cạnh bạn lúc này, tôi mừng."

Thessa
- từ chương `swamp`: "Rừng sâu có nhiều thảo dược hiếm. Nhớ mang lửa theo."
- từ chương `union`: "Trong đầm có loại nấm phát sáng. Han hay hái về pha thuốc ngủ."
- từ chương `long_night`: "Thuốc của tôi không chữa nổi cơn đói của Đêm Dài. Vết thương của bạn thì chữa được."
- từ chương `finale`: "Hoa nở trước hiên nhà tôi giữa mùa đông. Chắc tại ánh đèn."

Orrin
- từ chương `swamp`: "Rừng sâu thở lại thì sương đầm cũng ấm lên. Ngươi sắp tới tìm ta, phải không?"
- từ chương `union`: "Đầm nhớ ra mình là sông rồi. Ta nợ ngươi chuyện đó."
- từ chương `long_night`: "Bảy ngọn lửa, ngươi đếm được mấy? Sáu. Còn một, ở ngay trong làng ngươi."
- từ chương `finale`: "Nước chảy rồi, ta cũng nên đi theo nó. Ngọn đèn đó tốt."

Tor
- từ chương `swamp`: "Núi tối quá. Bạn mang đèn lên đây, tôi chỉ cho xem mạch quặng."
- từ chương `union`: "Viên than của tôi sáng lại rồi. Tôi cứ nghĩ mình già quá để còn tin vào lửa."
- từ chương `long_night`: "Quặng ở Đồng Tro cháy cả khi nguội. Đừng ham, nhớ mang đủ nước."
- từ chương `finale`: "Đêm qua tôi xuống làng, lần đầu sau mười năm. Bánh của Marta ngon thật."

Bram
- từ chương `swamp`: "Mở cầu thì có thêm gỗ, tôi dựng thêm được nhà."
- từ chương `union`: "Bạn xây thêm đi. Đèn càng sáng thì làng càng rộng."
- từ chương `long_night`: "Ngọn đèn cần thêm ván với đá. Mỗi người góp một ít là đủ."
- từ chương `finale`: "Mai mốt làng này sẽ có quảng trường. Bản vẽ tôi vẽ xong rồi."

Sera
- từ chương `swamp`: "Sói bóng khôn lắm. Đừng đi quá xa khỏi bìa rừng một mình."
- từ chương `union`: "Tôi từng thấy dấu chân Han trong rừng sâu. Tôi vẫn nhớ ông ấy đi hướng nào."
- từ chương `long_night`: "Con sói đầu đàn canh con đường này lâu lắm rồi. Đừng ghét nó. Nó chỉ trung thành."
- từ chương `finale`: "Đêm nay không có tiếng tru. Bao nhiêu năm rồi mới vậy."

Pip
- từ chương `swamp`: "Cá ở hồ cắn câu lạ lắm khi trời tối. Bạn tới thử đi."
- từ chương `union`: "Người đến trước bạn cũng ngồi bên hồ này, nhìn mặt nước hoài."
- từ chương `long_night`: "Han nói với tôi: ai cũng cần một bàn tay đưa củi. Tôi nhớ hoài câu đó."
- từ chương `finale`: "Sáng nay mặt hồ phẳng như gương, cá bơi sát bờ. Làng sống lại rồi."

Marta
- từ chương `swamp`: "Lò bà cần củi khô. Con mang về giúp bà ít gỗ nhé."
- từ chương `union`: "Bột mì mới về rồi, bà làm cho con ổ bánh còn ấm."
- từ chương `long_night`: "Bà con góp bánh vào đèn nhiều lắm. Bà vui vì bánh của mình thành ánh sáng."
- từ chương `finale`: "Hôm nay bà nướng bánh cho cả làng ăn. Miễn phí, mừng bình minh."

Zahir
- từ chương `swamp`: "Ngươi vừa nhóm lại một ngọn lửa. Gió sa mạc kể ta nghe rồi."
- từ chương `union`: "Ta từng nghe tên Han. Ông ấy uống nước giếng cát của ta, rồi đi một mình."
- từ chương `long_night`: "Ta đã nói với ông ấy về bảy ngọn lửa. Ông ấy nghe, nhưng không tin."
- từ chương `finale`: "Gió đổi hướng rồi. Đêm Dài đã lùi. Ta nghỉ chân được rồi."

