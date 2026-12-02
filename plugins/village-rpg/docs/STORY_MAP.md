# Bản đồ cốt truyện

> File này được sinh tự động từ nội dung game (`npm run story-map`). Muốn đổi, sửa nội dung trong `plugins/village-rpg/ui/content` rồi chạy lại.

## 1. Tổng quan

- 10 chương, 37 bước, 15 trang nhật ký, 14 cuộc hội thoại.
- Thứ tự chương (mũi tên = phải xong trước): **arrival**; arrival → **bridge**; bridge → **swamp**; bridge → **crag**; bridge → **ash**; swamp + crag + ash → **union**; union → **trail**; trail → **lost_lands**; lost_lands → **long_night**; long_night → **finale**.

## 2. Các chương và bước

### Chương 1 · Ngọn lửa của làng  `arrival`

> **Mở đầu:** Một lá thư không đề tên đưa bạn tới làng Ngọn Đèn. Giữa làng là ngọn đèn canh đã tắt từ mùa đông, và bà giữ đèn Sơ Ilva nhìn bạn như nhìn người bà đã đợi từ rất lâu.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📖 Làm quen | Hoàn thành ngày đầu tiên | · | hoàn thành ngày đầu tiên | · |
| 2 | 🔥 Thắp đèn | Thắp lửa ngọn đèn canh (góp ván, đá, vàng ở ngọn đèn) | · | thắp ngọn đèn giai đoạn 1: Thắp lửa | · |

**Kết chương:** Ngọn lửa cháy lại, yếu ớt nhưng bền. Dân làng đứng quanh đèn tới khuya, và lần đầu sau nhiều tháng, Kael mở rào chắn cây cầu đá. Sơ Ilva chỉ nói khẽ: "Lửa này sống nhờ những gì người ta góp vào. Đừng bao giờ quên điều đó."

**Thưởng chương:** 150 vàng, 3 Thuốc hồi máu

### Chương 2 · Bên kia cây cầu đá  `bridge`
Cần xong trước: `arrival`

> **Mở đầu:** Cây cầu đá đã mở. Kael đang chờ ở đầu cầu, tay siết cán giáo: bên kia sông, bóng tối không lùi đi, nó chỉ đứng chờ.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nói chuyện với Kael ở đầu cầu đá (phía đông làng) | · | chờ lựa chọn "bridge_ready" trong hội thoại | 1 Kiếm gỗ, 2 Thuốc hồi máu |
| 2 | 🛡 Trang bị | Cầm vũ khí lên (C → Trang bị) | · | mặc trang bị (weapon) | · |
| 3 | ⚔️ Chiến đấu | Đánh bại 3 Chất nhờn bóng bên kia cầu | Kael | hạ Chất nhờn bóng ×3 | 60 vàng |
| 4 | 📍 Đến nơi | Tìm trại cũ của người đến trước trong rừng hoang | Kael | đến Trại cũ | 1 Lõi than hồng, 📜 Trang nhật ký của Han, kẹp dưới hòn đá ở trại cũ |
| 5 | 🔥 Thắp đèn | Thắp Gương phản chiếu trên ngọn đèn để soi sáng rừng sâu | Sơ Ilva | thắp ngọn đèn giai đoạn 2: Gương phản chiếu | · |
| 6 | ⚔️ Chiến đấu | Hạ Kẻ Nuốt Lửa trong rừng sâu | Kael | hạ Kẻ Nuốt Lửa | 📜 Trang nhật ký của Han, viết vội bằng than |

**Kết chương:** Kẻ Nuốt Lửa ngã xuống và rừng sâu thở ra một làn sương ấm. Trong trại cũ, bạn tìm thấy những trang nhật ký: người đến trước bạn đã đi tìm sáu ngọn lửa khác, và không ai về. Ngọn đèn của làng là ngọn thứ bảy.

**Thưởng chương:** 300 vàng, 1 Bùa đèn nhỏ

### Chương 3 · Tiếng gọi trong sương  `swamp`
Cần xong trước: `bridge`

> **Mở đầu:** Trang nhật ký cuối chỉ có một dòng: "Ngọn lửa thứ hai tắt ở nơi có nước." Phía nam, đầm lầy phủ sương, và ở đó có một ẩn sĩ không ai dám làm phiền.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Tìm Lão Rêu, ẩn sĩ ở sâu trong Đầm lầy Sương (phía nam, theo đường mòn) | · | chờ lựa chọn "swamp_hermit" trong hội thoại | 2 Thuốc hồi máu |
| 2 | 📍 Đến nơi | Đến Lều ẩn sĩ giữa đầm để đọc những gì ông giữ | · | đến Lều ẩn sĩ | 📜 Trang nhật ký của Han, ướt ở mép |
| 3 | ⚔️ Chiến đấu | Đánh bại 5 Chất nhờn đầm | Lão Rêu | hạ Chất nhờn đầm ×5 | 100 vàng |
| 4 | ⚔️ Chiến đấu | Hạ Mẹ Đầm ở giữa đầm lầy | Lão Rêu | hạ Mẹ Đầm | 200 vàng, 📜 Trang nhật ký của Han, rách ở mép |

**Kết chương:** Mẹ Đầm ngã xuống, và mặt nước lặng đi như vừa thở ra. Lão Rêu nói đầm này từng là một con sông chảy qua làng, trước khi Đêm Dài nuốt mất nó. Ngọn lửa thứ hai đã cháy lại, nhỏ như đốm đóm trên bàn tay bạn.

**Thưởng chương:** 400 vàng, 1 Bùa thảo dược, 1 Lõi than hồng

### Chương 4 · Lò than trên núi  `crag`
Cần xong trước: `bridge`

> **Mở đầu:** Con sông cũ chảy từ núi xuống. Trên Núi Đá Xám, một thợ mỏ tên Tor vẫn giữ tiền đồn, và ông biết vì sao ngọn lửa thứ ba tắt.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Lên Núi Đá Xám tìm Tor, thợ mỏ ở tiền đồn (phía đông, sau bụi gai) | · | chờ lựa chọn "crag_miner" trong hội thoại | 120 vàng |
| 2 | 📍 Đến nơi | Đến Tiền đồn thợ mỏ và xem điều Tor để lại | · | đến Tiền đồn thợ mỏ | 📜 Trang nhật ký của Han, khắc trên thanh gỗ ở tiền đồn |
| 3 | 📦 Nộp | Nộp 6 quặng sắt cho Tor để nhóm lại lò | Tor | nộp 6 Quặng sắt cho Tor | 80 vàng |
| 4 | ⚔️ Chiến đấu | Đánh bại 2 Tượng đá chặn đường mỏ | Tor | hạ Tượng đá ×2 | 120 vàng |
| 5 | ⚔️ Chiến đấu | Hạ Cự thạch trên đỉnh núi | Tor | hạ Cự thạch | 200 vàng |

**Kết chương:** Cự thạch vỡ thành đá vụn, và trong lòng nó là một viên than đã nguội. Tor áp viên than vào lò rèn: nó bén lửa ngay. "Lửa không chết," ông nói. "Nó chỉ chờ người chịu góp củi." Ngọn lửa thứ ba cháy lên.

**Thưởng chương:** 500 vàng, 1 Giáp sắt, 1 Lõi than hồng

### Chương 5 · Đền tro  `ash`
Cần xong trước: `bridge`

> **Mở đầu:** Đồng Tro nằm xa nhất về phía đông nam. Theo nhật ký, ngọn lửa đầu tiên của thế giới cháy ở đó, trước khi có làng, trước khi có tên gọi.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Đến Đền tro ở Đồng Tro, xa nhất về phía đông nam | · | đến Đền tro | 1 Lõi than hồng, 📜 Trang nhật ký của Han, khắc trên đá ở đền tro |
| 2 | ⚔️ Chiến đấu | Đánh bại 4 Sói than hồng quanh đền | Sơ Ilva | hạ Sói than hồng ×4 | 150 vàng |
| 3 | ⚔️ Chiến đấu | Hạ Chúa Tàn Tro trấn giữ đền | Sơ Ilva | hạ Chúa Tàn Tro | 250 vàng |

**Kết chương:** Chúa Tàn Tro tan thành tro ấm, và trên đền, ngọn lửa đầu tiên cháy lại: không rực rỡ, nhưng thật. Từ đây bạn nghe rõ hơn tiếng gọi đã đưa bạn tới làng: không phải giọng ai, mà là hơi thở của ba ngọn lửa đang tìm nhau.

**Thưởng chương:** 600 vàng, 1 Bùa than hồng, 1 Lõi than hồng, 4 Thuốc hồi máu

### Chương 6 · Ba ngọn lửa hợp nhất  `union`
Cần xong trước: `swamp`, `crag`, `ash`

> **Mở đầu:** Bạn trở về làng với ba tàn lửa trong túi. Sơ Ilva đứng bên ngọn đèn từ sáng sớm, như thể đã biết bạn sẽ về.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Nói chuyện với Sơ Ilva bên ngọn đèn | · | chờ lựa chọn "ilva_truth" trong hội thoại | 📜 Trang giấy gấp nhỏ của Sơ Ilva |
| 2 | 🔥 Thắp đèn | Thắp Ngọn lửa hợp nhất: góp đủ cho ngọn đèn giai đoạn 3 | Sơ Ilva | thắp ngọn đèn giai đoạn 3: Ba ngọn lửa hợp nhất | · |

**Kết chương:** Ba ngọn lửa xa hợp vào ngọn đèn của làng và ánh sáng chạm tới tận bìa đồng. Sơ Ilva lặng đi rất lâu rồi cười: lần đầu bạn thấy bà không còn mệt. "Bốn mươi năm," bà nói, "tôi giữ lửa một mình. Hoá ra không ai phải làm vậy."

**Thưởng chương:** 700 vàng, 4 Thuốc hồi máu

### Chương 7 · Dấu chân người đến trước  `trail`
Cần xong trước: `union`

> **Mở đầu:** Sơ Ilva kể: người đến trước bạn tên Han. Ông đi tìm hai ngọn lửa còn lại, ở phía nam. Một người đánh cá, một cái trại trong rừng sồi, và một con sói canh đường vẫn nhớ ông.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 📍 Đến nơi | Đến Chòi bên hồ, nơi Han từng nghỉ chân | Pip | đến Chòi bên hồ | 📜 Trang nhật ký của Han, ở chòi bên hồ |
| 2 | 💬 Trò chuyện | Hỏi Pip, người đánh cá, về người lạ năm xưa | · | chờ lựa chọn "trail_pip" trong hội thoại | 120 vàng |
| 3 | ⚔️ Chiến đấu | Hạ Sói đầu đàn canh con đường rừng sâu | Sera | hạ Sói đầu đàn | 250 vàng |
| 4 | 📍 Đến nơi | Đến Trại rừng sồi ở cực nam, nơi dấu vết Han dừng lại | · | đến Trại rừng sồi | 📜 Trang nhật ký của Han, trang cuối, ở trại rừng sồi |

**Kết chương:** Sói đầu đàn nằm xuống, không còn gầm gừ: nó chỉ canh đường cho một người đã không bao giờ về. Bạn hiểu vì sao Han thất bại: ông đi một mình, và ngọn lửa không cháy bằng sức một người.

**Thưởng chương:** 800 vàng, 1 Bùa thợ săn, 1 Lõi than hồng

### Chương 8 · Những vùng đất quên lãng  `lost_lands`
Cần xong trước: `trail`

> **Mở đầu:** Han đã thắp được thêm hai ngọn lửa trước khi mất: ở sa mạc và thung lũng. Nhưng chúng tắt dần vì không ai góp củi. Muốn Đêm Dài lùi hẳn, phải thắp lại cả hai.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 💬 Trò chuyện | Hỏi Ông Sa, lữ khách sa mạc, về con đường Han đã đi | · | chờ lựa chọn "nomad_answer" trong hội thoại | 150 vàng |
| 2 | 📦 Nộp | Nộp 200 vàng cho Ông Sa để thuê người dẫn đường qua cát | Ông Sa | nộp 200 vàng cho Ông Sa | · |
| 3 | 📍 Đến nơi | Đến Giếng cát giữa Sa mạc Cát Đỏ | Ông Sa | đến Giếng cát | 📜 Trang nhật ký của Han, dưới giếng cát |
| 4 | 📍 Đến nơi | Đến Phế tích thung lũng ở Thung lũng Xanh | · | đến Phế tích thung lũng | · |
| 5 | ⚔️ Chiến đấu | Hạ Vua Xương ở rừng sồi cực nam | Ông Sa | hạ Vua Xương | 300 vàng |
| 6 | ⚔️ Chiến đấu | Hạ Nữ Hoàng Băng trên đỉnh Núi Đá Xám | Ông Sa | hạ Nữ Hoàng Băng | 300 vàng |

**Kết chương:** Vua Xương và Nữ Hoàng Băng đã ngã xuống, và sáu ngọn lửa xa cháy trở lại, nhỏ nhưng đủ để thấy nhau từ đỉnh núi. Chỉ còn ngọn đèn của làng: ngọn thứ bảy, và là ngọn cuối cùng cần được thắp trọn vẹn.

**Thưởng chương:** 1000 vàng, 1 Bùa chống lạnh, 2 Lõi than hồng

### Chương 9 · Đêm Dài  `long_night`
Cần xong trước: `lost_lands`

> **Mở đầu:** Đêm nay trăng không mọc. Từ chân trời, bóng tối dồn về làng, nhiều hơn mọi đêm trước. Đêm Dài biết ngọn lửa cuối cùng sắp cháy trọn.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | 🔥 Thắp đèn | Thắp ngọn đèn trọn vẹn: góp đủ cho giai đoạn 4 | Sơ Ilva | thắp ngọn đèn giai đoạn 4: Bình minh | 📜 Trang giấy của Sơ Ilva, buổi sáng sau đêm dài |
| 2 | ⚔️ Chiến đấu | Giữ làng qua đêm: đánh bại 12 Bóng ma đèn tắt | Kael | hạ Bóng ma đèn tắt ×12 | 300 vàng |
| 3 | ⚔️ Chiến đấu | Hạ Vua Nhầy ở rìa đầm lầy phía đông | Kael | hạ Vua Nhầy | 400 vàng |

**Kết chương:** Trời hửng dần, và dân làng đứng giữa quảng trường, lặng nhìn ánh sáng đầu tiên của buổi sáng thật sự. Nhưng từ Đồng Tro vọng lại một tiếng gầm: thứ đã ăn sáu ngọn lửa đang thức dậy.

**Thưởng chương:** 1200 vàng, 1 Bùa lõi nhầy, 5 Thuốc hồi máu

### Chương 10 · Ngọn lửa của tất cả  `finale`
Cần xong trước: `long_night`

> **Mở đầu:** Rồng Tro là cơn đói đầu tiên của Đêm Dài, thứ đã nuốt sáu ngọn lửa trước bạn. Lần này, nó đối mặt với bảy ngọn, và với cả một ngôi làng đứng sau lưng bạn.

| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |
|---|---|---|---|---|---|
| 1 | ⚔️ Chiến đấu | Hạ Rồng Tro ở Đồng Tro | Sơ Ilva | hạ Rồng Tro | 800 vàng |
| 2 | 💬 Trò chuyện | Trở về làng, nói chuyện với Sơ Ilva | · | chờ lựa chọn "ending" trong hội thoại | 📜 Trang trắng cuối cùng |

**Kết chương:** Rồng Tro tan vào tro, và buổi sáng lên thật. Dân làng gọi bạn là người giữ lửa, nhưng bạn biết mình chỉ là người đầu tiên chịu góp củi. Sơ Ilva trao bạn chiếc đèn nhỏ của bà. Ngọn lửa bây giờ là của tất cả, và sẽ không bao giờ tắt chừng nào còn người góp vào. Cảm ơn bạn đã ở lại.

**Thưởng chương:** 3000 vàng, 1 Bùa Long Hỏa, 10 Thuốc hồi máu

## 3. Hội thoại và rẽ nhánh

### `bridge_briefing` · Kael
Mở khi truyện ở bước `bridge/kael`.

**[hello] (bắt đầu)** Kael: “Bạn là người được gọi tới, phải không? Bốn mươi năm tôi đứng gác cây cầu này, chưa ai đi qua lúc tối mà về nguyên vẹn. Bên kia sông có gì, bạn muốn biết trước chứ?”
  1. “Kể tôi nghe bên kia có gì.” → [beyond]
  2. “Còn Han? Người đến trước tôi.” → [han]
  3. “Tôi sẵn sàng. Mở đường cho tôi.” ⏹ kết thúc _(đặt `bridge_ready=yes`; +2 thân thiết)_
  4. “Để tôi nghĩ thêm.” ↩ đóng, mở lại được

**[beyond]** _(angry)_ Kael: “Rừng hoang, rồi rừng sâu. Ở đó có thứ ăn ánh lửa: Kẻ Nuốt Lửa. Nó yếu đi khi ngọn đèn sáng, mạnh lên khi đèn tắt. Vì thế ngọn đèn không chỉ là cái đèn.”
  1. “Tôi hiểu rồi. Mở đường cho tôi.” ⏹ kết thúc _(đặt `bridge_ready=yes`; +2 thân thiết)_
  2. “Tôi muốn hỏi thêm.” → [hello]

**[han]** _(sad)_ Kael: “Han? Một người ít nói. Ông ấy đi qua cầu vào một đêm không trăng, nói sẽ về trước bình minh. Tôi vẫn đứng đây chờ.”
  1. “Tôi sẽ tìm ông ấy.” → [hello]


### `hermit_river` · Lão Rêu
Mở khi truyện ở bước `swamp/hermit`.

**[hello] (bắt đầu)** Lão Rêu: “Ngươi tới rồi. Đầm này đã đợi một người biết nhìn. Ngươi có muốn biết nó từng là gì không?”
  1. “Nó từng là gì?” → [river]
  2. “Làm sao để giúp nó?” → [help]
  3. “Tôi chỉ ghé qua. Đầm này nguy hiểm.” ⏹ kết thúc _(đặt `swamp_hermit=yes`, `swamp_heart=brisk`)_
  4. “Để lúc khác.” ↩ đóng, mở lại được

**[river]** _(sad)_ Lão Rêu: “Một con sông. Nước chảy từ núi qua làng, ngày trước trẻ con tắm ở đây. Khi lửa tắt, nước quên mất mình là sông. Giờ nó chỉ nhớ đau.”
  1. “Tôi sẽ giúp nó nhớ lại.” ⏹ kết thúc _(đặt `swamp_hermit=yes`, `swamp_heart=kind`; +3 thân thiết)_
  2. “Hãy chỉ tôi cách.” → [help]

**[help]** _(normal)_ Lão Rêu: “Hạ Mẹ Đầm, thứ giữ nỗi đau của đầm. Khi nó ngã xuống, nước sẽ chảy lại. Đừng căm nó: nó chỉ là đầm đang nhớ.”
  1. “Tôi sẽ làm.” ⏹ kết thúc _(đặt `swamp_hermit=yes`, `swamp_heart=kind`; +2 thân thiết)_
  2. “Nếu nó cản đường tôi, tôi sẽ không nương tay.” ⏹ kết thúc _(đặt `swamp_hermit=yes`, `swamp_heart=brisk`)_


### `miner_forge` · Tor
Mở khi truyện ở bước `crag/miner`.

**[hello] (bắt đầu)** _(sad)_ Tor: “Tiền đồn này từng có mười người. Giờ chỉ còn tôi và cái lò. Lò tắt mười năm rồi. Bạn lên đây làm gì?”
  1. “Tôi tới giúp ông nhóm lại lò.” ⏹ kết thúc _(đặt `crag_miner=yes`, `crag_pledge=help`; +3 thân thiết)_
  2. “Ông giữ một viên than, phải không?” → [coal]
  3. “Tôi chỉ đi ngang qua.” ↩ đóng, mở lại được

**[coal]** _(sad)_ Tor: “Chà, ai kể cho bạn thế? Phải, nó nằm trong lò, vẫn còn ấm sau bao năm. Tôi không dám nhóm nó, sợ mình là người làm nó tắt hẳn.”
  1. “Hai người cùng nhóm thì không sao. Tôi ở đây.” ⏹ kết thúc _(đặt `crag_miner=yes`, `crag_pledge=help`; +3 thân thiết)_
  2. “Tôi sẽ lấy nó. Nó cần cho cả làng.” ⏹ kết thúc _(đặt `crag_miner=yes`, `crag_pledge=take`)_


### `keeper_secret` · Sơ Ilva
Mở khi truyện ở bước `union/ilva`.

**[hello] (bắt đầu)** _(normal)_ Sơ Ilva: “Bạn mang ba ngọn lửa về, tôi thấy chúng sáng trong túi bạn. Có điều tôi chưa nói với ai. Bạn có muốn nghe không?”
  1. “Tôi nghe.” → [confess]
  2. “Chưa phải lúc.” ↩ đóng, mở lại được

**[confess]** _(sad)_ Sơ Ilva: “Ngọn đèn không sống nhờ dầu. Nó sống nhờ người giữ nó. Bốn mươi năm, mỗi đêm một chút, tôi cho nó những năm tháng của mình. Mùa đông năm ngoái tôi hết sức, và đèn tắt. Dân làng không biết.”
  1. “Từ giờ bà không phải giữ một mình. Cả làng sẽ cùng giữ.” ⏹ kết thúc _(đặt `ilva_truth=shared`; +4 thân thiết)_
  2. “Tôi sẽ giữ bí mật này cho bà.” ⏹ kết thúc _(đặt `ilva_truth=secret`; +2 thân thiết)_
  3. “Sao bà không nhờ ai giúp?” → [why]

**[why]** _(sad)_ Sơ Ilva: “Tôi sợ. Nếu họ biết đèn cần người đốt mình, ai sẽ dám làm người giữ lửa? Tôi muốn họ ngủ ngon. Han cũng nghĩ vậy, và bạn thấy ông ấy ra sao.”
  1. “Tôi hiểu.” → [confess]


### `baker_gift` · Bà Hạnh
Mở khi: {"flag":"ilva_truth","is":"shared"} (không gắn với bước nào).

**[hello] (bắt đầu)** _(smile)_ Bà Hạnh: “Tôi nghe nói bạn nói với cả làng về ngọn đèn rồi. Bà con xôn xao cả buổi. Tôi nướng cho bạn ít bánh: đây là phần của tôi cho ngọn lửa.”
  1. “Cảm ơn bà. Tôi sẽ góp vào ngọn đèn.” ⏹ kết thúc _(+2 thân thiết; thưởng 5 Bánh mì)_


### `fisher_lantern` · Pip
Mở khi truyện ở bước `trail/pip`.

**[hello] (bắt đầu)** Pip: “Han ngồi đúng chỗ bạn đang ngồi, nhìn hồ cả buổi chiều. Bạn tới hỏi chuyện ông ấy à?”
  1. “Ông ấy có để lại gì không?” → [lantern]
  2. “Ông ấy nói gì với ông?” → [said]
  3. “Tôi chỉ muốn nghe chuyện.” ⏹ kết thúc _(đặt `trail_pip=yes`, `han_lantern=none`)_

**[lantern]** _(sad)_ Pip: “Một chiếc đèn nhỏ. Tôi giữ nó mười năm, chờ ông ấy về. Giờ bạn là người đầu tiên hỏi.”
  1. “Cho tôi giữ nó.” ⏹ kết thúc _(đặt `trail_pip=yes`, `han_lantern=taken`)_
  2. “Ông cứ giữ. Nó thuộc về chỗ này.” ⏹ kết thúc _(đặt `trail_pip=yes`, `han_lantern=left`; +3 thân thiết)_

**[said]** _(smile)_ Pip: “Ông ấy bảo: ai cũng cần một bàn tay đưa củi. Tôi tưởng ông nói đùa.”
  1. “Còn gì nữa không?” → [hello]


### `nomad_riddle` · Ông Sa
Mở khi truyện ở bước `lost_lands/nomad`.

**[hello] (bắt đầu)** Ông Sa: “Ngươi theo dấu Han. Ta đã hỏi ông ấy một câu mà ông ấy trả lời sai. Ngươi muốn nghe câu hỏi không?”
  1. “Hỏi đi.” → [riddle]
  2. “Han đã trả lời sao?” → [wrong]
  3. “Để sau.” ↩ đóng, mở lại được

**[wrong]** _(sad)_ Ông Sa: “Ông ấy bảo: tôi sẽ là ngọn đèn cho tất cả. Rồi ông ấy đi một mình, và ta không thấy ông ấy nữa.”
  1. “Tôi sẽ nghe câu hỏi.” → [riddle]

**[riddle]** Ông Sa: “Ngươi muốn là ngọn đèn, hay là người tra dầu?”
  1. “Người tra dầu. Lửa cần nhiều tay.” ⏹ kết thúc _(đặt `nomad_answer=fuel`; +3 thân thiết)_
  2. “Ngọn đèn. Ai đó phải sáng.” ⏹ kết thúc _(đặt `nomad_answer=lamp`)_
  3. “Ông muốn nghe câu trả lời nào?” → [meaning]

**[meaning]** Ông Sa: “Ta không muốn câu trả lời nào. Ta muốn xem ngươi chọn gì khi không ai chờ ngươi chọn đúng.”
  1. “Vậy thì tôi chọn.” → [riddle]


### `keeper_farewell` · Sơ Ilva
Mở khi truyện ở bước `finale/farewell`.

**[hello] (bắt đầu)** _(smile)_ Sơ Ilva: “Đêm Dài lùi rồi, và tôi vẫn đứng đây, không mệt. Bạn đã làm điều mà Han không làm được. Giờ bạn muốn làm gì?”
  - nếu `{"flag":"ilva_truth","is":"shared"}`: “Cả làng đứng sau lưng bạn sáng nay, bạn thấy không? Tôi không còn phải giữ một mình, và đó là nhờ bạn đã nói thật. Giờ bạn muốn làm gì?”
  - nếu `{"flag":"nomad_answer","is":"lamp"}`: “Bạn đã chọn làm ngọn đèn, tôi nghe ông lữ khách kể. Tôi hiểu, tôi cũng từng chọn vậy. Nhưng bạn cũng thấy rồi: bạn không cần phải sáng một mình. Giờ bạn muốn làm gì?”
  - nếu `{"flag":"han_lantern","is":"left"}`: “Pip giữ lại chiếc đèn của Han là phải. Có những thứ nên ở yên chỗ cũ. Còn bạn, giờ bạn muốn làm gì?”
  - nếu `{"flag":"han_lantern","is":"taken"}`: “Chiếc đèn của Han đang sáng trong túi bạn, tôi thấy. Ông ấy sẽ vui. Còn bạn, giờ bạn muốn làm gì?”
  1. “Tôi ở lại làng. Đây là nhà tôi.” ⏹ kết thúc _(đặt `ending=stay`; +5 thân thiết; thưởng 500 vàng, 📜 Trang trắng cuối cùng)_
  2. “Tôi sẽ đi tìm những ngọn lửa còn lại ngoài kia.” ⏹ kết thúc _(đặt `ending=wander`; +3 thân thiết; thưởng 500 vàng, 5 Thuốc hồi máu, 📜 Trang trắng cuối cùng)_
  3. “Cho tôi thêm chút thời gian.” ↩ đóng, mở lại được


### `hermit_thanks` · Lão Rêu
Mở khi: {"flag":"swamp_heart","is":"kind"} (không gắn với bước nào).

**[hello] (bắt đầu)** _(smile)_ Lão Rêu: “Ngươi nhớ đến đầm như nhớ một người bạn. Ta không có gì quý, chỉ có thảo dược mọc quanh lều. Nhận lấy.”
  1. “Cảm ơn ông. Tôi sẽ quay lại thăm.” ⏹ kết thúc _(+3 thân thiết; thưởng 6 Thảo dược)_


### `hermit_scold` · Lão Rêu
Mở khi: {"flag":"swamp_heart","is":"brisk"} (không gắn với bước nào).

**[hello] (bắt đầu)** _(sad)_ Lão Rêu: “Ngươi đi vội quá. Đầm không oán ngươi, nhưng ta thì thấy tiếc. Nó chỉ cần một lời nhẹ nhàng.”
  1. “Ông nói đúng. Tôi xin lỗi vì đã vội.” → [hello_kind] _(đặt `swamp_heart=kind`; +2 thân thiết)_
  2. “Tôi có việc phải làm.” ↩ đóng, mở lại được

**[hello_kind]** _(smile)_ Lão Rêu: “Vậy thì tốt. Ngươi biết cách nhận lỗi, thứ mà nhiều người đến sau Han không biết.”
  1. “Cảm ơn ông.” ⏹ kết thúc


### `miner_thanks` · Tor
Mở khi: {"flag":"crag_pledge","is":"help"} (không gắn với bước nào).

**[hello] (bắt đầu)** _(smile)_ Tor: “Lò sáng rồi, nhờ bạn đã ở lại nhóm cùng tôi. Tôi rèn được mấy thỏi sắt, bạn cầm lấy, đừng từ chối.”
  1. “Cảm ơn ông. Tôi sẽ dùng chúng cho làng.” ⏹ kết thúc _(+2 thân thiết; thưởng 2 Thỏi sắt)_


### `miner_grudge` · Tor
Mở khi: {"flag":"crag_pledge","is":"take"} (không gắn với bước nào).

**[hello] (bắt đầu)** _(sad)_ Tor: “Viên than ấy nằm trong lò mười năm. Bạn lấy nó vì làng, tôi hiểu. Chỉ là lò của tôi giờ lạnh hơn một chút.”
  1. “Tôi sẽ quay lại giúp ông nhóm lò.” ⏹ kết thúc _(đặt `crag_pledge=help`; +2 thân thiết)_
  2. “Xin lỗi, tôi cần nó hơn.” ↩ đóng, mở lại được


### `epilogue_stay` · Kael
Mở khi: {"flag":"ending","is":"stay"} (không gắn với bước nào).

**[hello] (bắt đầu)** _(smile)_ Kael: “Bạn ở lại làng, vậy tôi có thêm một người gác chung. Bốn mươi năm đứng một mình, giờ có người đứng cùng.”
  1. “Tôi sẽ luôn có mặt ở cầu.” ⏹ kết thúc _(+3 thân thiết; thưởng 200 vàng)_


### `epilogue_wander` · Ông Sa
Mở khi: {"flag":"ending","is":"wander"} (không gắn với bước nào).

**[hello] (bắt đầu)** Ông Sa: “Gió dẫn ngươi đi tiếp rồi. Ta đã thấy ánh sáng ở cực nam. Mang theo thuốc này, và nhớ: đừng đi một mình.”
  1. “Tôi sẽ nhớ.” ⏹ kết thúc _(+3 thân thiết; thưởng 3 Thuốc hồi máu)_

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

- **Trang nhật ký của Han, ngày thứ ba** (`journal-1`, nhận ở: phần thưởng ngày đầu tiên): Ngày thứ ba ở làng Ngọn Đèn. Họ gọi tôi là 'người được gọi tới', như thể tôi tự chọn đến. Ngọn đèn giữa làng còn sáng nhưng nhỏ dần mỗi đêm. Cô gái giữ đèn, Sơ Ilva, còn trẻ mà mắt đã mệt như người già. Cô bảo lửa sống nhờ những gì người ta góp vào. Tôi góp tấm ván đầu tiên. Nghe thì ngớ ngẩn, nhưng đêm đó tôi ngủ ngon.
- **Trang nhật ký của Han, chữ nghiêng** (`journal-2`, nhận ở: ngọn đèn giai đoạn 1): Lửa đã cháy lại. Dân làng đứng quanh đèn tới khuya. Nhưng bóng tối ngoài bìa rừng không lùi đi, nó chỉ đứng chờ. Có thứ gì đó đang học cách đi vòng qua ánh sáng. Nếu bạn đọc được trang này: đừng đi về phía cây cầu đá khi trời tối.
- **Trang nhật ký của Han, mực đã nhoè** (`journal-3`, nhận ở: ngọn đèn giai đoạn 2): Tấm gương bắt ánh trăng và hắt nó ra tận đồng cỏ. Dưới ánh sáng ấy, vùng hoang không phải đất chết, mà là đất đang ngủ. Sơ Ilva kể ngọn đèn này là ngọn thứ bảy trong bảy ngọn lửa từng giữ Đêm Dài ngoài thế giới. Sáu ngọn kia đã tắt. Tôi sẽ đi tìm chúng.
- **Trang nhật ký của Han, kẹp dưới hòn đá ở trại cũ** (`journal-4`, nhận ở: bridge/camp): Tôi dựng trại ở đây để canh khu rừng sâu. Có một thứ sống trong bóng tối ấy: nó ăn ánh lửa, như người đói ăn bánh. Mỗi lần đèn làng yếu đi, nó tiến thêm một bước. Tôi để lại thanh kiếm gãy và ít than hồng. Muốn đi qua bụi gai đen phải có ánh sáng đủ mạnh: tấm gương trên ngọn đèn.
- **Trang nhật ký của Han, viết vội bằng than** (`journal-5`, nhận ở: bridge/boss): Nếu bạn đọc được trang này thì Kẻ Nuốt Lửa đã ngã xuống, ít nhất cho tới khi bóng tối lại tụ về. Nó không phải chủ nhân của khu rừng, chỉ là con chó canh cửa. Thứ nuôi nó là Đêm Dài: một cơn đói, không có hình thù, chỉ có sức ăn. Tôi sẽ đi tìm sáu ngọn lửa kia. Hãy theo dấu những ngọn đèn cũ.
- **Trang nhật ký của Han, ướt ở mép** (`journal-6`, nhận ở: swamp/hut): Lão Rêu sống giữa đầm như một cái cây. Ông bảo đầm này từng là một con sông chảy từ núi xuống làng, và ngọn lửa thứ hai cháy bên bờ nó. Khi lửa tắt, nước ngừng chảy, rồi quên mất mình từng là sông. Đầm lầy chỉ là một con sông đang nhớ.
- **Trang nhật ký của Han, rách ở mép** (`journal-7`, nhận ở: swamp/matron): Mẹ Đầm chỉ là cái đầm nhớ lại mình từng là một con sông, và bà đau vì nhớ. Khi bà ngã xuống, nước lại chảy, tới tận chân núi. Tôi đi theo dòng nước. Nếu bạn đọc được trang này, hãy lên núi, nơi dòng nước bắt đầu. Có một thợ mỏ đang giữ một viên than chưa nguội.
- **Trang nhật ký của Han, khắc trên thanh gỗ ở tiền đồn** (`journal-8`, nhận ở: crag/outpost): Tor nói lò rèn của ông tắt vì thiếu củi, nhưng củi chỉ là cái cớ. Lửa cần người nhóm, và người nhóm cần biết mình không nhóm một mình. Tôi thấy ông nhìn viên than rất lâu, như nhìn một người bạn. Cự thạch trên đỉnh núi không ăn lửa. Nó chỉ giữ cho lửa không bị đánh cắp.
- **Trang nhật ký của Han, khắc trên đá ở đền tro** (`journal-9`, nhận ở: ash/shrine): Ngọn lửa đầu tiên của thế giới cháy ở đây, trước khi có làng, trước khi có tên gọi. Bảy người giữ lửa đã thắp bảy ngọn quanh vùng đất này, mỗi người một ngọn, và mỗi người đều tự đốt mình để giữ. Một người kiệt sức thì ngọn của họ tắt. Đó là cách Đêm Dài thắng: không phải bằng sức, mà bằng thời gian.
- **Trang giấy gấp nhỏ của Sơ Ilva** (`journal-10`, nhận ở: union/ilva): Han hỏi tôi vì sao ngọn đèn tắt mùa đông năm ngoái. Tôi chưa từng trả lời ai. Tôi nói với ông ấy bây giờ: ngọn đèn sống nhờ người giữ nó. Bốn mươi năm, mỗi đêm một chút, tôi đã cho nó những năm tháng của mình, vì tôi sợ nếu ngừng, cả làng sẽ chìm vào bóng tối. Mùa đông năm ngoái tôi hết sức, và đèn tắt. Tôi đã nghĩ đó là hết. Rồi bạn tới.
- **Trang nhật ký của Han, ở chòi bên hồ** (`journal-11`, nhận ở: trail/cabin): Tôi nghĩ mình hiểu rồi: sáu ngọn lửa tắt vì sáu người giữ lửa tự đốt mình. Vậy tôi sẽ không như họ. Tôi sẽ thắp lại từng ngọn rồi tự đứng giữ, đủ mạnh cho tất cả. Pip bảo tôi điên. Ông ấy cho tôi một bữa cá nướng và một lời khuyên mà tôi đã không nghe: 'Ai cũng cần một bàn tay đưa củi.'
- **Trang nhật ký của Han, trang cuối, ở trại rừng sồi** (`journal-12`, nhận ở: trail/grove): Tôi đã sai. Tôi thắp được thêm hai ngọn nhưng chúng tắt dần vì không ai góp củi: tôi đã quên mình đang làm đúng điều khiến sáu người giữ lửa trước tôi gục ngã. Lửa không cháy bằng sức một người. Nếu bạn đọc trang này: đừng đi một mình. Hãy gọi cả làng. Hãy để Sơ Ilva nghỉ. Tôi xin lỗi vì không đủ can đảm tin vào điều đó sớm hơn.
- **Trang nhật ký của Han, dưới giếng cát** (`journal-13`, nhận ở: lost_lands/well): Giếng cát là nơi tôi nhận ra ngọn lửa không cần người hùng, nó cần người góp. Ông lữ khách già cho tôi nước và kể chuyện bảy người giữ lửa. Ông hỏi tôi: 'Ngươi muốn là ngọn đèn hay là người tra dầu?' Tôi đã trả lời sai.
- **Trang giấy của Sơ Ilva, buổi sáng sau đêm dài** (`journal-14`, nhận ở: long_night/dawn): Sáng nay tôi thức dậy mà không thấy mệt. Lần đầu sau bốn mươi năm. Cả làng góp vào ngọn đèn: ván, đá, bánh, vàng, những thứ nhỏ bé mà tôi đã từng nghĩ không đáng gì. Hoá ra chính chúng nuôi lửa. Han ơi, ông đã đúng một nửa: ngọn lửa không cần một người giữ, nó cần cả làng.
- **Trang trắng cuối cùng** (`journal-15`, nhận ở: hội thoại keeper_farewell): Trang này để lại cho người đến sau. Nếu bạn đọc được những dòng này, ngọn lửa vẫn cháy, và làng vẫn còn người góp. Đừng đi một mình. Đừng đốt mình. Hãy góp một tấm ván, một ổ bánh, một lời chào. Ngọn lửa sống nhờ những gì người ta góp vào.

## 7. Lời thoại thay đổi theo chương

**Sơ Ilva**
- từ chương `swamp`: “Rừng sâu đã thở lại, nhờ bạn. Han cũng từng đi con đường ấy, đừng đi quá xa một mình.”
- từ chương `union`: “Ba tàn lửa trong túi bạn đang sáng lên. Tôi cảm thấy chúng từ đây.”
- từ chương `long_night`: “Tôi đã giữ lửa bốn mươi năm một mình. Tôi sai: lẽ ra phải để cả làng cùng giữ.”
- từ chương `finale`: “Cảm ơn, người đến sau. Cái đèn nhỏ này, tôi để dành cho bạn.”

**Già Pell**
- từ chương `swamp`: “Ruộng yên ổn hơn từ khi cầu mở. Thóc năm nay chắc nhiều.”
- từ chương `union`: “Nghe nói bạn ra tận Đồng Tro. Tôi sống ngần này tuổi mà chưa dám bước qua cầu đá.”
- từ chương `long_night`: “Đêm nay chó sủa suốt. Bà con nên khoá cửa.”
- từ chương `finale`: “Đêm Dài tan rồi. Sáng nay lúa trổ đòng sớm hơn mọi năm.”

**Borra**
- từ chương `swamp`: “Lò rèn nóng lại rồi. Kẻ Nuốt Lửa đã ngã thì ta rèn được loại thép tốt.”
- từ chương `union`: “Tor trên núi nhờ tôi rèn lại cái búa của ông ấy. Hai ông thợ già gặp nhau đúng lúc.”
- từ chương `long_night`: “Rồng Tro tan thì sắt mới thôi đòi lửa của ta. Cầm chắc tay kiếm.”
- từ chương `finale`: “Bạn rèn được thanh kiếm tốt, và tôi rèn được thanh kiếm cho cả làng. Cảm ơn.”

**Mira**
- từ chương `swamp`: “Cầu mở thì hàng hoá tới. Mà hàng nào có người mua mới là hàng tốt.”
- từ chương `union`: “Nghe nói ở Đồng Tro có tro nóng không bao giờ nguội. Mang về tôi mua giá cao.”
- từ chương `long_night`: “Các tuyến buôn phía nam im ắng quá. Bạn đi qua đó, nhớ báo tôi.”
- từ chương `finale`: “Làng giờ đông khách hơn bao giờ hết. Ánh đèn quả là món hàng đáng giá nhất.”

**Kael**
- từ chương `swamp`: “Đứng gác bốn mươi năm mới thấy cầu mở. Cảm ơn bạn đã tới.”
- từ chương `union`: “Từ cầu, tôi thấy ánh lửa xa ở phía đông nam. Bạn thắp cái nào vậy?”
- từ chương `long_night`: “Đêm nay bóng ma đông hơn. Giữ vững tay giáo, đừng để chúng lại gần đèn.”
- từ chương `finale`: “Tôi chưa từng thấy bình minh đẹp thế này. Bạn đứng cạnh tôi, đó là vinh dự.”

**Thảo**
- từ chương `swamp`: “Rừng sâu có nhiều thảo dược hiếm. Nhưng nhớ mang lửa theo.”
- từ chương `union`: “Trong đầm có loại nấm phát sáng. Han ngày xưa hay hái về pha thuốc ngủ.”
- từ chương `long_night`: “Thuốc của tôi không chữa được cơn đói của Đêm Dài. Nhưng chữa được vết thương của bạn.”
- từ chương `finale`: “Hoa nở trước hiên nhà tôi rồi, giữa mùa đông. Ánh đèn làm điều kỳ diệu.”

**Lão Rêu**
- từ chương `swamp`: “Rừng sâu thở lại thì sương đầm cũng ấm. Bạn sắp tới tìm tôi, phải không?”
- từ chương `union`: “Đầm nhớ ra mình là sông rồi. Cảm ơn bạn đã nhắc nó.”
- từ chương `long_night`: “Bảy ngọn lửa, ngươi đếm được mấy? Sáu rồi. Còn một, ngay trong làng ngươi.”
- từ chương `finale`: “Nước chảy rồi, ta cũng nên đi theo. Ngọn đèn tốt đấy.”

**Tor**
- từ chương `swamp`: “Núi đá tối quá. Bạn mang đèn lên đây, tôi cho bạn xem mạch quặng.”
- từ chương `union`: “Viên than của tôi sáng lại rồi. Tôi cứ tưởng mình đã già quá để tin vào lửa.”
- từ chương `long_night`: “Quặng ở Đồng Tro cháy cả lúc nguội. Đừng ham, nhớ mang đủ nước.”
- từ chương `finale`: “Đêm qua tôi xuống làng. Lần đầu sau mười năm. Bánh của Bà Hạnh ngon ghê.”

**Bram**
- từ chương `swamp`: “Cầu mở thì có thêm gỗ. Tôi dựng được thêm nhà.”
- từ chương `union`: “Bạn xây thêm công trình đi, đèn càng sáng thì làng càng rộng.”
- từ chương `long_night`: “Ngọn đèn cần thêm ván và đá. Mỗi người góp một ít là đủ.”
- từ chương `finale`: “Làng này mai mốt sẽ có cả quảng trường. Tôi vẽ xong bản thiết kế rồi.”

**Sera**
- từ chương `swamp`: “Sói bóng khôn lắm. Đi một mình đừng đi xa quá bìa rừng.”
- từ chương `union`: “Tôi thấy dấu chân Han năm xưa ở rừng sâu. Tôi vẫn còn nhớ hướng ông ấy đi.”
- từ chương `long_night`: “Con sói đầu đàn đã canh con đường này quá lâu. Đừng hận nó, nó trung thành thôi.”
- từ chương `finale`: “Đêm nay không còn tiếng tru. Lần đầu sau bao nhiêu năm.”

**Pip**
- từ chương `swamp`: “Cá ở hồ cắn câu rất lạ khi trời tối. Bạn tới thử đi.”
- từ chương `union`: “Người đến trước bạn cũng ngồi bên hồ này, nhìn mặt nước lâu lắm.”
- từ chương `long_night`: “Han bảo tôi: ai cũng cần một bàn tay đưa củi. Tôi vẫn nhớ.”
- từ chương `finale`: “Sáng nay mặt hồ phẳng như gương, cá bơi lên tận bờ. Làng sống lại rồi.”

**Bà Hạnh**
- từ chương `swamp`: “Lò bánh của tôi cần củi khô. Bạn mang về giúp tôi ít gỗ nhé.”
- từ chương `union`: “Bột mì mới rồi, tôi làm cho bạn ổ bánh còn ấm.”
- từ chương `long_night`: “Bà con góp bánh vào đèn nhiều lắm. Tôi vui vì bánh mình thành ánh sáng.”
- từ chương `finale`: “Hôm nay tôi nướng bánh cho cả làng ăn. Miễn phí, mừng bình minh.”

**Ông Sa**
- từ chương `swamp`: “Ngươi vừa nhóm lại một ngọn lửa. Gió sa mạc đã kể cho ta rồi.”
- từ chương `union`: “Ta từng nghe tên Han. Ông ấy uống nước giếng cát của ta, rồi bỏ đi một mình.”
- từ chương `long_night`: “Bảy ngọn, ta đã nói với ông ấy. Ông ấy nghe, nhưng không tin.”
- từ chương `finale`: “Gió đổi hướng rồi. Đêm Dài đã lùi. Ta có thể nghỉ chân.”

