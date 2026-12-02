# Bản đồ cốt truyện

> File này được sinh tự động từ nội dung game (`npm run story-map`). Muốn đổi, sửa nội dung trong `plugins/village-rpg/ui/content` rồi chạy lại.

## 1. Tổng quan

- 4 chương, 12 bước, 3 trang nhật ký, 9 cuộc hội thoại.
- Thứ tự chương (mũi tên = phải xong trước): lamp_wake; lamp_wake → lamp_lira; lamp_lira → lamp_village; lamp_village → lamp_night.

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
| 3 | 🔥 Thắp đèn | Thắp ngọn đèn bậc 1: góp ván, đá, vàng ở ngọn đèn | · | thắp ngọn đèn giai đoạn 1: Thắp lửa | · |
| 4 | 💬 Trò chuyện | Nói chuyện với Lira bên ngọn đèn | Lira | chờ lựa chọn "lira_teach1" trong hội thoại | · |

Kết chương: Ngọn đèn sáng hơn và Lira cười. Bạn chưa hiểu vì sao nhìn nụ cười ấy lại thấy lo.

Thưởng chương: 120 vàng

### Chương 3 · Người ở bìa rừng  `lamp_village`
Cần xong trước: `lamp_lira`

> Mở đầu: Ngọn đèn đã sáng, và tin lan nhanh. Ở bìa rừng có một ông già đã nhìn bạn từ xa mấy ngày nay.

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

## 5. Hệ quả của các lựa chọn

Cờ đặt ra nhưng chưa có hệ quả nào trong truyện: `chicken`, `lira_lamp_intro`. Đây là chỗ có thể mở rộng thêm nhánh.

## 6. Trang nhật ký

- Trang nhật ký của Han, ngày thứ ba (`journal-1`, nhận ở: hội thoại wake_scene): Ngày thứ ba ở làng Ngọn Đèn. Họ gọi tôi là người được gọi tới, như thể tôi tự chọn đến. Ngọn đèn giữa làng còn sáng nhưng nhỏ đi mỗi đêm. Cô giữ đèn tên Ilva, còn trẻ mà mắt đã mệt như người già. Cô bảo lửa sống nhờ những gì người ta góp vào. Tôi góp tấm ván đầu tiên. Nghĩ lại thấy ngớ ngẩn, nhưng đêm đó tôi ngủ được.
- Trang nhật ký của Han, chữ nghiêng (`journal-2`, nhận ở: ngọn đèn giai đoạn 1): Lửa cháy lại rồi. Dân làng đứng quanh đèn đến khuya, ai cũng cười. Tôi thì cứ nhìn bìa rừng. Bóng tối ngoài đó không lùi, nó đứng chờ, và có thứ gì đó đang học cách đi vòng qua ánh sáng. Nếu bạn đọc được trang này, đừng qua cầu đá lúc trời tối.
- Trang nhật ký của Han, mực đã nhoè (`journal-3`, nhận ở: ngọn đèn giai đoạn 2): Tấm gương bắt ánh trăng rồi hắt ra tận đồng cỏ. Dưới ánh đó vùng hoang trông không chết, nó đang ngủ. Ilva bảo ngọn đèn này là ngọn thứ bảy trong bảy ngọn từng giữ Đêm Dài ở ngoài thế giới. Sáu ngọn kia tắt rồi. Tôi sẽ đi tìm chúng.

## 7. Lời thoại thay đổi theo chương

Ilva
- từ chương `lamp_night`: "Bà không ngủ nổi từ đêm đó. Con cũng nên nghỉ."

Kael
- từ chương `lamp_night`: "Họ sẽ quay lại. Tôi chưa biết khi nào."

