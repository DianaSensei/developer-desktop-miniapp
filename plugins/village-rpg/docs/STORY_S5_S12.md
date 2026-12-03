# Kịch bản Mùa 5–12 (bản viết tiếp)

> Viết tiếp từ dàn ý `STORY_SEASONS.md` theo văn phong dữ liệu Mùa 1–4: câu ngắn, Thủ Hộ xưng "ta" gọi "ngươi", người làng gọi "bạn", Lira gọi "anh/chị". Đã áp dụng các cách sửa trong `STORY_REVIEW.md` (R1–R15) và khớp hình dáng với model chibi trong `output-game`.
>
> Mỗi mùa gồm: cuộc gặp lớn (hình dáng theo model, giọng, ba lựa chọn), các chương ở mức bước chơi, lời thoại chính, hậu quả theo cờ, và danh sách việc cần làm khi đưa vào dữ liệu. Tên cờ theo quy ước có sẵn: `<id>_end` = `kill` / `spare` / `bond`.
>
> Hai đồng hành mới (bạn chốt ngày 2026-12-03): quỷ nhỏ **Brin** (Mùa 8) và thần bị xóa **Ovan** (gài Mùa 6, gặp Mùa 9, lộ tên Mùa 11).

---

## Mùa 5 · Sa mạc Cát Đỏ · Sahrem

Chủ đề: *Bạn có bao nhiêu thời gian, và ai đang giữ nó?* · Cấp đề nghị 14 · 4 chương + 1 chương Isolde.

### Sahrem, thần cát (model `sahrem`, 3,2 m)

**Hình dáng.** Một pho tượng sa thạch đỏ cao gấp đôi người, ngồi xổm giữa đền như đã ngồi từ trước khi có sa mạc. Khăn trùm xanh thẫm phủ đầu và rủ sau lưng. Đai vàng quấn cổ tay, cổ chân và thắt lưng. Hai mắt là hai vạch ký tự xanh phát sáng; trên ngực có một ký tự lớn hơn, chính là mặt đồng hồ của sa mạc. Quanh eo ông có mười viên đá cát bay vòng chậm. Vòng ấy có chỗ cho mười hai viên. Hai chỗ trống.

**Ông là ai.** Thủ Hộ Cổng Cát. Ông giữ giờ của khế ước: mỗi viên đá là một giờ của ngày. Ông nhìn mọi thời gian cùng lúc nên nói câu trước lẫn câu sau, đôi khi trả lời trước khi bạn hỏi. Hai giờ đã mất: một giờ bị Giáo hội lấy khỏi lịch sử làng Ngọn Đèn (giờ Han chết và ngọn đèn lần đầu được thắp bằng một đời người); giờ còn lại là "giờ của ngươi", giờ bạn mở Cổng Gốc. Ông không trả giờ đó.

**Giọng.** Chậm, lặp, như cát chảy. Hay nói một câu hai lần với hai thì khác nhau.

> *"Ngươi tới. Ngươi đã tới. Mỗi lần ngươi tới, ngươi hỏi cùng một câu."*
> *"Lời ngươi viết cho ngươi vẫn còn đó. Ngươi đã đặt tay lên tường. Ngươi sẽ đặt tay lên tường."*
> *"Cát đếm giờ cho kẻ không có giờ."* (Tiên tri câu 4)

**Ba lựa chọn** (cờ `sahrem_end`):

| | Điều kiện | Nhận | Hậu quả |
|---|---|---|---|
| Giết | Không | *Đồng Hồ Cát Vỡ* (vũ khí: đòn thứ ba làm chậm quái 3 giây) | Cát chảy ngược: ngày game ngắn đi 2 giờ suốt Mùa 5–6, mùa vụ trễ một ngày. Đền sụp, mảnh khắc f15 chỉ lấy được trước khi giết. Quái `sand_wraith` (bóng cát) lang thang ở sa mạc |
| Tha | Không | 3 *Hạt Cát Vàng* (cây chín đúng một giờ trong ngày, bán giá gấp đôi) | Bão cát vẫn về mỗi ba ngày. Zahir ở lại sa mạc giữ đền, chỉ về làng ngày yên |
| Kết giao | Trả lại "giờ đã mất" của làng (chương 5.2b) | *Một Giờ Trả Lại* (quay lại một lựa chọn Thủ Hộ từ Mùa 5 trở đi, dùng một lần) | Viên đá thứ mười một trở về vòng. Đồng hồ ở Thị trấn Đồng Hồ Dừng chạy lại một phút rồi dừng. Seramis sẽ nhận ra ở Mùa 12 (R7). Zahir về làng ở hẳn |

Câu theo phe khi gặp (`variants`): Hội Làng *"Ngươi mang mùi bánh mì. Ta đã quên mùi đó bao lâu rồi."*; Giáo hội *"Áo ngươi mặc từng tới đây đào cát. Họ tìm giờ, không tìm ta."*; Hội kín *"Kẻ đi đêm, ngươi không có đồng hồ nào. Tốt."*; Hội Thợ *"Ngươi nhìn bánh răng của ta như nhìn việc."*

### Chương 5.1 · Cát và giờ

Mở: Lira đã ngủ ba ngày liền sau đêm nói về bàn đá. Thanh Mạch tụt nhanh hơn. Zahir tới gặp bạn lần đầu tiên không phải để bán hàng.

1. **Zahir tự nhận.** Ông là tu sĩ cuối cùng của Sahrem. *"Ngươi cần thời gian cho em ngươi. Ta biết một kẻ có nhiều thời gian hơn ai hết."*
2. **Thị trấn Đồng Hồ Dừng** (R4). Ở rìa tro, trên đường xuống sa mạc. Kết giao Kalrath thì cô đưa bạn tới, đứng chờ ở cổng thị trấn; không thì Zahir dẫn. Mọi đồng hồ dừng đúng giờ thứ bảy. Nhà còn bát cơm, không có người. Trên cửa nhà thị trưởng: một tờ chiếu chỉ của Giáo hội *"Vinh dự cho cả thị trấn: dâng một đêm cho Lò Lọc"*. Manh mối gài T6 và người rỗng Mùa 7. Sổ điều tra mở mục mới "Thị trấn không người".
3. **Hai đền giờ** (câu đố thời gian). Đền Bình Minh chỉ mở giờ 6–8, Đền Hoàng Hôn chỉ mở giờ 17–19, cách nhau một ngày đường nếu đi bộ. Người chơi phải ngủ ở trạm đá giữa đường hoặc dùng lạc đà thuê của Zahir (40 vàng). Sai giờ thì cửa đóng tới ngày sau.
4. **Bão cát** (đếm ngược). Sau đền thứ hai, bão tới trong 10 phút game. Tới trạm đá kịp thì an toàn; không kịp thì mất ngẫu nhiên 1/3 túi đồ thường (không mất đồ truyện).
5. **Dấu tay trong tường** (gài T11). Đền thứ hai có một dấu bàn tay in sâu vào đá cổ hàng trăm năm. Đặt tay vào thì khớp từng đường chỉ. Zahir không giải thích. Mảnh khắc f13 nằm dưới dấu tay.
6. **Giếng Giờ** (công trình ngầm 4/6, R1). Dưới đền thứ ba: một cái giếng Giáo hội đào để hút cát giờ của Sahrem về Thánh Thành. Trên thành giếng có dấu bàn tay mười ba ngón còn mới. Phá bằng Găng Ấn: xoay ba vòng van theo thứ tự giờ trên ngực Sahrem (đã thấy từ xa). Phá thì Sahrem tỉnh hẳn và chịu nói chuyện; không phá vẫn gặp được nhưng ông nói rối gấp đôi.

### Chương 5.2 · Người đã thấy hết

1. Gặp Sahrem trong đền thứ ba. Hội thoại dài, nhiều nút; nút đầu đổi theo việc có phá Giếng Giờ hay không.
2. *"Mỗi lần ngươi tới, ngươi hỏi cùng một câu."* Lựa chọn hỏi: "Câu gì?" thì ông đáp đúng câu bạn định hỏi tiếp theo trong danh sách lựa chọn (chữ hiện ra trước khi bạn chọn).
3. Ông chỉ hai chỗ trống trên vòng đá. Kể về giờ của làng và giờ của bạn. Hé lộ T11 (gợi): *"Lời ngươi viết cho ngươi vẫn còn đó."*
4. Ba lựa chọn. Kết giao mở chương phụ 5.2b.

**5.2b · Giờ của làng.** Hỏi ba người già về đêm ngọn đèn được thắp lại lần đầu: Pell nhớ tiếng chuông, Marta nhớ mùi bánh cháy, Ilva nhớ tên Han nhưng không nhớ giờ. Đọc trang nhật ký Han trong sổ. Ghép ba chi tiết thành một giờ (giờ thứ tư, đêm không trăng) và nói với Sahrem. Đúng thì viên đá thứ mười một trở về.

### Chương 5.3 · Thầy và trò (T3)

1. Trên đường về, ở trạm đá, bạn gặp Valdor. Ông đã đi theo bạn suốt ba ngày.
2. Ông tự thú: Đại Lục Sự, người xóa ký ức bạn theo lệnh Giáo hội, và cũng là người lén gieo hạt ký ức.
3. Lựa chọn lớn *tha thứ hay đối đầu* (cờ `valdor_trust` = `forgive` / `confront`). Tha thứ: nhận *Hạt Ký Ức* sớm, mở một mảnh ký ức thật (phòng đá, cây bút). Đối đầu: ông chịu trói; chọn giữ ông ở làng, thả, hay giao Thanh Vệ (giao thì ông biến mất tới Mùa 9, Giáo hội +2).
4. Dạy Lira lần 6, khi về làng: Lira hỏi sao bạn giận. TB kể thật, TD nói không sao, PK nói giận là đúng.

> Valdor: *"Ta đã hứa với một đứa trẻ rằng ta sẽ giữ người học trò kế tiếp sống. Ta giữ con sống. Ta chỉ không giữ được con là con."*

### Chương 5.4 · (Chơi Isolde) Thánh Thành

1. Loa tuyên truyền, giới nghiêm, trạm kiểm soát. Isolde điều tra "kẻ mang dấu".
2. **Thư viện Lọc Hỏa** (lẻn, ký hiệu thư mục). Mảnh khắc f14 nằm trong ngăn sách cấm, chỉ lấy được ở chương này; Sổ điều tra đã báo trước *"Một mảnh nằm ở nơi người của Giáo hội cất"*.
3. **Ống hút dưới thư viện** (công trình ngầm 5/6, R1). Isolde tìm thấy dấu bàn tay mười ba ngón trên ống dẫn Mạch dưới tầng hầm. Lựa chọn của Isolde (cờ `isolde_pipe`): báo lên Giáo hội (ống bị khóa, tính là đã phá; Isolde được tin hơn; Elric bị chuyển đi nơi khác, chậm Origin một mùa) hoặc giấu và tự theo dấu (không tính là đã phá; Isolde tìm ra Elric ở nhà an dưỡng sớm hơn). Đây là công trình "phải đánh đổi" thứ nhất.
4. Nhà an dưỡng: những người rỗng ngồi thành hàng. Isolde tìm Elric, không thấy.
5. Gặp Giáo Chủ Haldren (model `haldren`, hiền, giọng ấm). *"Đưa con bé về, trước khi nó mờ hết."*

Chuyện Ẩn: f13 (dấu tay), f14 (thư viện), f15 (cát dưới chân Sahrem). Easter egg: con lạc đà có biển *"Không phải rồng"*; cho nó ăn Hạt Lửa Rồng thì nó ợ ra một tia lửa nhỏ và đổi biển thành *"Có lẽ hơi rồng"*.

Thưởng: bộ Sahrem (mảnh 5), Hạt Cát Vàng, Một Giờ Trả Lại (nếu kết giao), Hạt Ký Ức (nếu tha thứ), f13–f15, Zahir thành đồng minh.

Hook: Isolde nhìn xuống Thánh Thành: *"Mình sẽ cứu thầy, kể cả phải cứu cả đứa bé đó."*

**Đưa vào dữ liệu:** địa danh `clockwatch_town`, `dawn_temple`, `dusk_temple`, `hour_well`; quái `sand_wraith`, `sand_beetle`; vật phẩm `gear:sahrem_*`, `seed:gold_sand`, `item:returned_hour`; cờ `sahrem_end`, `valdor_trust`, `isolde_pipe`, `hourwell_broken`.

---

## Mùa 6 · Thung lũng Xanh · Lilune · tận thế

Chủ đề: *Một đời người nở thành gì?* · Cấp 16 · 5 chương.

### Lilune, hoa thần (model `lilune`, 2,3 m)

**Hình dáng.** Một người đàn bà cao, da là vỏ cây nâu, mặt hiền, mắt sáng xanh lá non. Trên đầu là một vương miện mười hai cánh hoa hồng, giữa vương miện có một nụ phấn vàng: đóa hoa lớn nhất thung lũng, nơi cô nở ra mỗi sáng. Váy làm bằng lá, xanh đậm xen xanh nhạt. Dây leo quấn hai cánh tay, lá to trên vai. Tay phải cầm gậy gỗ, đầu gậy nở sáu cánh hoa quanh một hạt phấn sáng.

**Cô là ai.** Thủ Hộ Cổng Hoa. Mỗi bông trong thung lũng là một phần đời người dân đã hiến để nuôi cổng: người hiến một năm thì già đi một năm, bông nở thêm một mùa. Ban đầu họ tự nguyện. Mười năm nay, Giáo hội thu "năm hiến" như thu thuế. Hạt phấn ở đầu gậy là đời của người hiến đầu tiên, cô chưa bao giờ dám buông.

**Giọng.** Nói như hát, vần nhẹ, không bao giờ nói "không".

> *"Hoa nở bằng đời người. Ta không xin. Họ cho."* (Tiên tri câu 5)
> *"Nhưng gần đây, người ta cho bằng tay người khác."*

**Ba lựa chọn** (cờ `lilune_end`):

| | Điều kiện | Nhận | Hậu quả |
|---|---|---|---|
| Giết | Không | *Vòng Lilune* (bùa: hồi 1 máu mỗi 3 giây) | Hoa tàn cả thung lũng. Người dân mất hẳn những năm đã hiến, già đi ngay trong một đêm. Mạch lục địa giảm (Lira mờ nhanh thêm 1/4) |
| Tha | Không | 3 *Hạt Hoa Linh* | Thung lũng vẫn đẹp, người dân vẫn bị thu năm. Một bà già cho bạn hạt hoa và nói *"Tôi hai mươi tuổi."* |
| Kết giao | Thả các đời đã bị ép hiến về lại người (chương 6.1b) | *Phấn Lilune* (rắc lên ruộng: cây lớn gấp đôi một ngày) và Lilune thành đồng minh | Tốn ba ngày game. Đêm Không Bình Minh tới sớm ba ngày, nên mất cơ hội phá công trình 6 nếu chưa phá (đánh đổi thời gian, đúng như bible B17) |

### Chương 6.1 · Thung lũng của hoa

1. Người dân thung lũng trông già hơn tuổi. Một cậu bé tóc bạc.
2. **Trồng đúng thứ tự** (câu đố môi trường). Sáu ô đất trước cổng vườn; trồng Hạt Hoa Linh theo thứ tự giờ nở ghi trên sáu bia (sáng sớm, trưa, chiều, hoàng hôn, nửa đêm, gần sáng). Phải trồng đúng giờ thật trong game. Đúng thì cổng vườn mở.
3. Gặp Lilune giữa vườn. Hội thoại có nhánh.
4. **Con bù nhìn không tên** (gài Ovan). Giữa ruộng hoa có một con bù nhìn rơm không mặt, đứng quay về phía đông. Nhấn vào: "Nó không nói gì. Nhưng bạn có cảm giác nó vừa quay đầu." Sổ điều tra ghi một dòng.

**6.1b · Trả đời** (kết giao). Tìm năm người bị ép hiến (danh sách trong sổ thu thuế của Giáo hội ở nhà trưởng thung lũng), mang mỗi người tới đúng bông hoa của họ. Mỗi người một phản ứng: có người khóc, có người không muốn lấy lại vì "năm đó buồn quá".

### Chương 6.2 · Hai dòng chảy

1. Isolde và Thanh Vệ tới thung lũng (R6). Cô tới để giữ chân bạn. Đối đầu bằng lời: hai người cùng muốn cứu một người, khác cách.
2. Hội kín lộ cả hai phe. Gãy Xích Thật muốn tháo các ống hút; Ngón Tay Thứ Mười Ba muốn đảo chiều tất cả cùng lúc. Hé lộ T4. Cả hai đều đúng khi chỉ vào Giáo hội (R2).
3. **Bom dưới vườn Lilune** (công trình ngầm 6/6). Ký hiệu bàn tay mười ba ngón; Rook nhìn đi chỗ khác. Đánh đổi thứ hai: tháo bom phải cắt rễ cây mẹ của vườn. Tháo thì Lilune mất nửa thung lũng hoa (kết giao vẫn được nhưng cô buồn, câu cuối khác); không tháo thì giữ vườn.
4. Lựa chọn Thủ Hộ.
5. Tin từ làng: Ilva gửi chim. *"Có người lạ quanh nhà Lira."*

### Chương 6.3 · Phản bội của Rook (T5)

1. Chạy về làng. Trên đường, Rook đưa bạn lá thư Ngón Tay Thứ Mười Ba gửi cậu: *"Đưa chúng tôi con bé, Ayla được trả lại."* Ayla là em gái Rook, người rỗng (R9).
2. Rook đã dẫn đường cho họ trước khi đưa thư. Cậu đưa thư vì không chịu được nữa.
3. Tại làng, Rook đứng giữa bạn và Ngón Tay. Cờ `rook_fate`:
   - Đã giúp Rook tìm Ayla ở Mùa 1–5 (chuỗi bên lề `rook_search` ≥ 3 bước) hoặc tim Rook ≥ 6: Rook quay lại phía bạn giữa trận. `stay`.
   - Không: Rook đi theo Ngón Tay, mang theo một món đồ của Lira (kẹp tóc). `gone` tới Mùa 7, có thể cứu lại ở nhà an dưỡng.
4. Dạy Lira lần 7 (sớm): Lira hỏi *"Anh Rook có phải người xấu không?"* TB, TD, PK.

### Chương 6.4 · Đêm Không Bình Minh

1. Ngón Tay Thứ Mười Ba đảo chiều các ống hút cùng lúc. Một cột sáng đen vọt lên ở phía đông. Mức tận thế theo số công trình đã phá (cờ `apocalypse` = `heavy` 0–1, `mid` 2–4, `light` 5–6).
2. **Đêm tấn công làng** (báo trước bằng lời Kael ba ngày trước: *"Góc đông yếu quá."*). Giữ đèn, giữ Lira, giữ cư dân. Có thể mất một cư dân vĩnh viễn: người đứng ở góc yếu nhất theo số rào đã dựng (Marta nếu rào phía bắc < 6, Pell nếu ruộng không có rào).
3. **Kael trên cầu.** Giữa trận, Kael cầm dao trước một xác mới, tay run. *"Tôi không muốn... Tôi nghe thấy tiếng nó."* Hé lộ: Kẻ Đồ Tể là Kael.
4. **Cô bé hỏi tại sao** (R5). Kael kể: anh là một trong bốn Thanh Vệ áp giải một cô bé tới Vườn quả. Cô bé hỏi anh "tại sao". Anh không trả lời. Anh không ngủ được từ đêm đó. Rồi Giáo hội cho anh "Thánh Dược". Anh không biết cô bé ấy là Lira. Người chơi biết (đã nghe Lira nói "bàn đá"), Kael thì chưa.
5. Lựa chọn (cờ `kael_fate`): cứu (trả lại lửa cho anh bằng một cống phẩm: một nấc Mạch của Lira hoặc 20 máu tối đa của bạn, vĩnh viễn); giết; để Giáo hội bắt.
6. Ilva thú nhận bà đã phát thuốc ngủ "Thánh Dược" cho Kael dù biết là thí nghiệm, vì bị ép.
7. Trời không sáng nữa.

Chuyện Ẩn: f16 (bia thứ sáu trong vườn), f17 (dưới bom), f18 (sau cầu, chỗ Kael đứng). Nhật ký Đồ Tể trang 4–6 trong nhà Kael. Easter egg: con bù nhìn không tên.

Thưởng: bộ Lilune (mảnh 6), Hạt Hoa Linh, f16–f18, kết quả Kael.

Hook: Trời tối mãi. Người sống sót đổ về làng. Skadira nói trong mơ: *"Ngươi đã mở cổng đầu tiên. Giờ ngươi sẽ đóng nó."*

**Đưa vào dữ liệu:** cờ `lilune_end`, `rook_fate`, `kael_fate`, `apocalypse`, `valley_bomb`; địa danh `flower_garden`, `mother_root`; NPC `scarecrow` (chưa nói); bản đồ thêm trạng thái đêm vĩnh viễn từ cuối Mùa 6.

---

## Mùa 7 · Vùng hồ · Mairo · hậu tận thế

Chủ đề: *Mặt hồ phản chiếu kẻ quên mặt mình.* · Cấp 18 · 3 chương.

### Mairo, hải long (model `mairo`, nhô 2,9 m khỏi mặt nước)

**Hình dáng.** Một con rồng nước thân dài, vảy xanh ngọc, bụng màu trắng ngà. Cô nhô thân lên khỏi hồ, phần đuôi nằm dài trên mặt nước như một con đường. Hai vây bên sườn phát sáng xanh, mỗi lần cô nói, vây rung và mặt hồ gợn thành chữ. Hai sừng ngà ngắn, cong về sau.

**Cô là ai.** Thủ Hộ Cổng Gương. Cô không nói bằng miệng; lời cô là gợn sóng, người nghe đọc được trên mặt hồ. Cô là Thủ Hộ duy nhất đã đọc toàn bộ khế ước gốc, vì nó từng được rửa mực trong hồ cô. Cô biết dòng thứ mười ba.

**Giọng.** Câu hỏi nhiều hơn câu khẳng định. Không bao giờ nói thẳng điều người nghe chưa sẵn sàng.

> *"Ngươi nhớ mặt mình không?"*
> *"Giáo hội thêm một dòng vào khế ước. Ngươi biết dòng nào."*
> *"Hồ phản chiếu kẻ quên mặt mình."* (Tiên tri câu 6)

**Ba lựa chọn** (cờ `mairo_end`):

| | Điều kiện | Nhận | Hậu quả |
|---|---|---|---|
| Giết | Không | *Ngọc Mairo* (bùa: miễn chậm, thấy quái ẩn) | Hồ không còn phản chiếu. Mất một đường tới T7: chỉ có nửa bằng chứng Điều Khoản 13 (từ nhà an dưỡng). Ngư dân Pip không câu được cá ở hồ nữa |
| Tha | Không | 3 *Hạt Sóng* (cây không cần tưới) | Hồ vẫn soi; mỗi đêm ở hồ thấy một phiên bản khác của bạn |
| Kết giao | Nói một lời thật về tội của bạn (lựa chọn "Tôi đã đặt em tôi lên bàn đá", chỉ hiện nếu đã nghe Lira nói "bàn đá" ở Mùa 4). Lần đầu bạn nói ra với ai đó | *Vảy Gương* (nhìn vào: đọc được ký ức của một NPC một lần mỗi mùa) và đủ bằng chứng T7 | Mairo đồng minh; ở Mùa 12 cô soi Cổng Gốc cho bạn thấy các vòng trước |

### Chương 7.1 · Làng sau đêm dài

1. Ngày yên đầu tiên của thế giới mới: dọn đổ nát, chia thức ăn, dựng lều (bước `built`: 4 lều tị nạn).
2. Năm cư dân tị nạn mới có tên và chuyện riêng (một người là kẻ của Ngón Tay, gài cho Mùa 9: giày có bùn đỏ của sa mạc dù nói mình từ phía bắc).
3. Giá hạt tăng gấp đôi. Hạt hiếm thành của quý.
4. Vùng Hư đầu tiên ở rìa làng. Quái phản chiếu dấu vết G/T/K: giết nhiều thì gặp bóng của Thủ Hộ đã giết (`void_guardian_shade`); tha nhiều thì gặp kẻ xin ăn rồi ăn cắp.
5. Người rỗng đi ngang làng. Thessa nhận ra một người là con trai bà đỡ cũ. Chuỗi bên lề nặng: dẫn anh về nhà, anh ngồi đúng chỗ cũ, không nói.

### Chương 7.2 · Hồ gương

1. Mặt hồ cho thấy ba phiên bản của bạn: người cầm dao, người khóc, người đứng trong ánh sáng (gài T11).
2. **Ba tảng gương nổi** (câu đố môi trường và mật mã). Dùng Găng Ấn xoay từng tảng để chiếu ký hiệu đúng xuống đáy hồ. Đáp án: thứ tự ba phiên bản theo thời gian (dao, khóc, ánh sáng). Chiếu sai thì mặt hồ đen trong một giờ game.
3. Mairo nhô lên. Hội thoại có nhánh; nếu đã xếp ký ức đúng ở Mùa 4 thì có thêm lựa chọn trả lời trọn câu "Ngươi nhớ mặt mình không?".
4. Lựa chọn Thủ Hộ. Hé lộ T7 (một nửa hoặc trọn, theo lựa chọn).

### Chương 7.3 · Nhà an dưỡng

1. Ven hồ có nhà an dưỡng người rỗng do Giáo hội điều hành. Lẻn vào ban đêm (Thanh Vệ tuần, đèn quét).
2. Bị phát hiện thì truy bắt; Rook giúp nếu `rook_fate = stay`. Nếu `gone`, Rook đang ở đây, canh cửa cho Ngón Tay: lựa chọn cứu cậu về (cần kẹp tóc của Lira đã thấy trong sổ) hoặc để cậu đi hẳn.
3. Hồ sơ: danh sách cống phẩm ba trăm năm của Giáo Chủ, có tên cả Thị trấn Đồng Hồ Dừng. Hé lộ T6.
4. Cùng hồ sơ: hiệp ước phụ giữa Giáo hội và Yrenne. Chữ ký quỷ trùng ký hiệu ở xưởng đầm và trong sổ Kael. Hé lộ T13.
5. Ký hiệu thứ hai của Cổng Mười Ba: trên ngực một người rỗng, khác với ký hiệu những người còn lại. Người đó là Ayla. Nếu Rook ở cạnh, cậu nhận ra em.
6. **Đếm ngược nghi lễ**: một làng gần đang làm lễ tế sống. Ba ngày game để tới. Kịp thì cứu được; chậm thì làng ấy mất, và người sống sót của nó đổ về làng bạn.
7. Dạy Lira lần 8: Lira muốn đi cứu người trong nhà an dưỡng. Cho đi (TB), cấm (TD), nói đợi (PK).

Chuyện Ẩn: f19 (đáy hồ), f20 (nhà an dưỡng), f21 (ngực người rỗng). Easter egg: vịt đội mão, cho ăn Hạt Sóng thì đẻ trứng vàng.

Thưởng: bộ Mairo (mảnh 7), Hạt Sóng, bằng chứng Điều Khoản 13, f19–f21, ký hiệu Cổng 13 (2/3).

Hook: Lira nói trong mơ: *"Quỷ hỏi giá. Anh biết giá chưa?"*

---

## Mùa 8 · Vườn quả · Vorth · sự thật về Lira

Chủ đề: *Bạn trả giá bằng gì?* · Cấp 20 · 4 chương + 1 chương Isolde.

### Vorth, quỷ tham (model `vorth`, 2,6 m; dạng giả dùng thân người)

**Hai dạng.**
- **Ông Chủ Vườn** (dạng giả): một người đàn ông trung niên áo gấm tím, cười hiền, cài một huy chương vàng trên ngực, tay luôn cầm sổ. Lịch thiệp, nhớ tên mọi người, không bao giờ ngắt lời.
- **Dạng thật** (model): quỷ béo da tím, cao gần gấp rưỡi người. Bụng to, hai sừng xoắn như vỏ ốc, mắt xanh ngọc phát sáng, miệng cười kín răng vàng. Xích vàng to quanh cổ, huy chương to bằng bàn tay. Tay trái kéo một bao tải. Bao không chứa vàng: chứa giấy khế ước. Mỗi đồng xu trên xích là một khế ước nhỏ ai đó đã ký.

**Ông là ai.** Một trong ba tiểu quỷ hoạt động ngoài sáng (bible B19). Ông không ép ai. Ông chỉ hỏi giá, và luôn nói đúng giá. Ông giữ Cổng Quả vì Giáo hội ký hợp đồng với ông, sau khi Thủ Hộ cũ chết. Vườn quả là nơi Lira chết.

**Giọng.** Lễ độ, chính xác, thích chữ "thưa". Không bao giờ nói dối, chỉ không nói hết.

> *"Thưa, quỷ hỏi giá, thần không hỏi."* (Tiên tri câu 7)
> *"Ngài muốn nhớ. Nhớ có giá. Quên cũng có giá, chỉ là ngài đã trả rồi."*

**Ba lựa chọn** (cờ `vorth_end`):

| | Điều kiện | Nhận | Hậu quả |
|---|---|---|---|
| Giết | Đánh dạng thật | *Giáp Tham* (giáp: +vàng khi hạ quái, −1 máu mỗi lần mua hàng) | Mọi khế ước nhỏ đổ lên dân vườn: họ mất luôn thứ đã đổi. Bao tải rơi xuống; Brin bò ra (xem dưới) |
| Tha | Không | *Quả Cấm* (ăn: nhớ lại một ký ức của bất kỳ NPC nào đã chết) | Dân vườn tiếp tục ký. Vorth sẽ có mặt ở Mùa 12 để "mua" một chữ ký trên khế ước mới |
| Kết giao | Trả một giá nhỏ: ký ức vui nhất của bạn (một cảnh với Lira ở Mùa 0 biến khỏi Sổ điều tra; Lira nhắc tới thì bạn không nhớ) | Vorth xé mọi khế ước nhỏ của dân vườn; *Sổ của Vorth* (đọc được điều khoản ẩn trong mọi hợp đồng về sau) | Vorth đồng minh, theo cách của quỷ: ông sẽ ký khế ước mới ở Mùa 12 miễn phí, "lần đầu trong đời" |

### Brin, quỷ nhỏ (đồng hành Origin mới)

Một tiểu quỷ cỡ con mèo, da xám tro, hai sừng mầm, đuôi có chùm lông như bút lông. Brin là khế ước số 1 trong bao của Vorth: cậu đã tự bán mình cho Vorth để được ở lại Cõi Sáng, vì ở Cõi Hư "không có ai gọi tên". Brin trốn ra khi bao mở (giết Vorth), hoặc khi Vorth xé khế ước (kết giao), hoặc tự cắn rách bao nếu bạn tha (chậm một chương, ở 8.4).

- Muốn: được ở lại thế giới người, có một cái tên ai cũng gọi.
- Bị truy: phe quỷ (Yrenne) muốn đưa cậu về, vì cậu biết chữ khế ước của quỷ.
- Năng lực: đọc chữ quỷ (mở câu đố mật mã ở Mùa 11, 12), ăn bóng tối nhỏ (giảm quái Vùng Hư quanh làng).
- Kết Origin (Mùa 12): ký tên mình vào khế ước mới (Viết lại), trở về Cõi Hư làm sứ giả (Giữ), hoặc biến mất cùng quỷ khi khế ước vỡ (Phá), trừ khi bạn đã đặt tên cho cậu bằng một món đồ có ký ức.

> Brin: *"Đừng nhìn tôi như nhìn con chuột. Tôi là con chuột có học."*

### Chương 8.1 · Quả cấm

1. Vườn quả đẹp lạ lùng giữa thế giới tối: cây trĩu quả, mật ngọt, có ánh sáng riêng.
2. Dân vườn khỏe mạnh, vui vẻ, nhưng mỗi người quên một thứ: một người quên tên con, một người quên mình biết hát.
3. **Đừng ký vào gì** (câu đố lời thoại). Năm người trong vườn đề nghị trao đổi. Mỗi lời đề nghị có một câu bẫy; đối chiếu với Sổ điều tra (ví dụ: "trả bằng thứ bạn không dùng tới" mà bạn đã ghi rằng Lira không ăn được). Chỉ hai lời an toàn. Ký sai thì mất một thứ thật (một công thức, một nấc tim với một cư dân).
4. Một cây trong vườn khắc tên bạn, nét chữ của bạn.

### Chương 8.2 · Quỷ hỏi giá

1. Ông Chủ Vườn mời trà. Ông đưa một mảnh giấy cũ: cùng chất giấy với lá thư trong túi bạn (manh mối thứ hai về người viết thư).
2. Ông đưa quả cấm. Ăn: bạn thấy mình ở đúng cây này, đêm trăng. Lira nằm trên bàn đá. Bốn Thanh Vệ đứng quanh, một người quay mặt đi (Kael). Bạn cầm dao. Bạn làm lễ.
3. Hé lộ T12 lớp đầu: Lira chết vì bạn, theo lệnh. Bạn chạy về làng, mở Cổng Gốc.
4. Nói chuyện với Lira (nếu Lira đã đi cùng, hoặc ngay khi về): nói thật, nói dối, hay im lặng. Ảnh hưởng giá trị Lira và độ mờ.
5. Vorth hiện dạng thật khi bạn đứng dậy. Lựa chọn Thủ Hộ.

### Chương 8.3 · (Chơi Isolde) Cung điện

1. Isolde vào cung điện theo lệnh Giáo Chủ để xác nhận vua.
2. Lẻn và điều tra: ký hiệu quỷ trên chiếu chỉ ký vào những đêm không trăng; bóng nhà vua không khớp với dáng.
3. Hé lộ T8: vua là Skiv, quỷ Dối, do phe Vorth cài. Skiv nói đúng một câu thật: *"Cô cũng đang đi tìm người đã mất, như tôi vậy."*
4. Lựa chọn của Isolde: báo Giáo Chủ hay giấu (cờ `isolde_king`). Danh sách người mất tích trong Lò Lọc có tên Elric.

### Chương 8.4 · Về làng

1. Ilva và Valdor nhìn bạn. Họ biết một phần.
2. Lira và bạn ngồi dưới gốc cây. TB cao: *"Em không giận anh."* TD/PK cao: *"Em nhớ cái đau."*
3. Lira nói tâm nguyện: *"Em muốn thấy bình minh. Một lần thôi. Ở trên cao."* Bạn hứa đưa Lira lên Đỉnh Vọng Nguyệt.
4. Brin lần đầu ở làng. Gà và Brin ghét nhau ngay.

Chuyện Ẩn: f22 (cây có tên bạn), f23 (cung điện), f24 (dưới bàn đá). Easter egg: cây táo biết nói, cằn nhằn bạn rửa tay.

Thưởng: bộ Vorth (mảnh 8), Quả Cấm, bằng chứng T8, f22–f24, lời hứa Đỉnh Vọng Nguyệt, Brin.

Hook: Skadira: *"Giờ ngươi đã biết. Giờ ngươi sẽ làm gì?"*

---

## Mùa 9 · Cánh đồng xa · Terrahn

Chủ đề: *Thứ nuôi sống chúng ta lấy từ đâu?* · Cấp 22 · 3 chương + 1 chương Valdor thời trẻ.

### Terrahn, thần mùa (model `terrahn`, 2,7 m)

**Hình dáng.** Cao gần gấp đôi người, đứng giữa đồng lúa vàng. Trên đầu là đôi gạc như gạc hươu, đầu mỗi nhánh mọc một chiếc lá: bên phải lá xuân và hạ, bên trái lá thu và đông. Mặt ông đeo một chiếc mặt nạ trắng che từ trán tới môi. Áo choàng chia bốn phần bốn màu: xanh non, vàng nắng, cam đỏ, trắng tuyết. Bốn quả cầu mùa bay quanh vai; giờ quả cầu mùa đông sáng nhất. Tay cầm gậy gỗ có vòng vàng ở đầu.

**Ông là ai.** Thủ Hộ Cổng Mùa. Ông biến cống phẩm thành hạt: mỗi người chết vì khế ước trở thành một mùa hạt cho lục địa. Chiếc mặt nạ là mặt nạ Lễ Mùa, Giáo hội đeo cho ông từ ba trăm năm trước để dân thấy một vị thần trẻ, tươi. Sau mặt nạ là một ông già nông dân mệt mỏi.

**Giọng.** Chậm, mộc, như người vừa đi làm đồng về. Gọi người chơi là "con" (người lớn tuổi).

> *"Cống phẩm không bao giờ biến mất. Nó chỉ đổi dạng."*
> *"Ta giữ con sống bằng cái chết của người khác."*
> *"Hạt giống mang cái chết đi gieo."* (Tiên tri câu 8)

**Ba lựa chọn** (cờ `terrahn_end`):

| | Điều kiện | Nhận | Hậu quả |
|---|---|---|---|
| Giết | Không | *Liềm Terrahn* (vũ khí: thu hoạch cả ô 3×3 một lần) | Mùa màng cạn: hạt mua ở cửa hàng giảm một nửa số lượng tới hết truyện. Đói bắt đầu; hai cư dân tị nạn bỏ đi |
| Tha | Không | 3 *Hạt Mùa* (trồng được ở mọi mùa) | Hạt vẫn từ cống phẩm. Pell không bao giờ trồng hạt mua nữa |
| Kết giao | Chuỗi "trả tên cho hạt" (chương 9.2b) | Terrahn tháo mặt nạ; công thức *Đánh thức hạt hiếm* | Hạt sinh ra từ nay không cần người chết, nhưng chậm hơn: mọi cây lâu chín thêm một ngày tới Mùa 12 |

### Ovan, thần bị xóa (đồng hành Origin mới)

Con bù nhìn rơm không mặt từng đứng ở thung lũng (Mùa 6) nay đứng ở rìa cánh đồng xa. Lần này nó nói, và nó biết tên bạn. Nó không nhớ mình là ai, chỉ nhớ "ta từng giữ một cánh cửa". Ovan là Người Thứ Mười Ba: Thủ Hộ của cổng bị Giáo hội xóa khỏi lịch sử khi thêm Điều Khoản Thứ Mười Ba (một cổng bị xóa để nhường chỗ cho một dòng luật).

- Muốn: nhớ lại mình từng giữ cổng nào.
- Năng lực: đứng yên giữa ruộng thì quái không tới gần ruộng đó; hát ru (easter egg cũ) làm Lira ngủ ngon, Mạch tụt chậm một đêm.
- Gặp: đặt một hạt dưới chân nó thì nó hát ru, và đi theo bạn về làng.
- Lộ tên thật ở Mùa 11 (cánh diều). Kết Origin ở Mùa 12 và Cổng thứ Mười Ba.

> Ovan: *"Ta không có mặt. Nên ai nhìn ta cũng thấy người mình nhớ. Ngươi thấy ai?"*

### Chương 9.1 · Hạt từ đâu ra

1. Cánh đồng xa ngả vàng vô lý giữa thế giới tối. Nông dân không gieo, chỉ thu.
2. **Cối đá** (giả kim hạt giống). Ba công thức trộn hạt thường với một chất phụ: tro Đồng Tro (đúng), cát vàng (vô dụng), phấn hoa Lilune (biến hạt thành độc). Manh mối nằm ở ba nơi người chơi đã đi qua. Chọn sai lần đầu chỉ mất nguyên liệu; chọn hạt độc rồi đem trồng thì ruộng hỏng 3 ngày.
3. Trong hạt có một mảnh nhỏ giống đốt ngón tay người.
4. Gặp Ovan ở rìa đồng.

### Chương 9.2 · Thần Mùa

1. Terrahn đứng giữa đồng. Hội thoại: ông thừa nhận ông nuôi lục địa bằng cống phẩm hóa hạt.
2. Zeph lần đầu lớn tiếng: *"Đừng nghe ông ta. Giết đi."* Lần đầu bạn thấy nó sợ.
3. Lựa chọn Thủ Hộ.

**9.2b · Trả tên cho hạt** (kết giao). Năm bao hạt có năm cái tên viết mờ trên miệng bao. Tìm người thân của năm người đó (hai ở làng, một ở thung lũng, một trong danh sách Thị trấn Đồng Hồ Dừng, một là Torvin, ngư dân chết ở Mùa 2). Đọc tên họ trước cối đá. Terrahn tháo mặt nạ: *"Cảm ơn con. Ba trăm năm ta không dám nhìn thẳng ai."*

### Chương 9.3 · Đêm lớn nhất

1. Vùng Hư dồn vào làng, nhiều đợt.
2. Giữ đèn, dựng rào, cứu cư dân, trấn an Lira đang chớm mờ.
3. Phản bội nhỏ: người tị nạn có bùn đỏ dưới giày (gài Mùa 7) tắt đèn góc đông. Nếu bạn đã điều tra ra người đó, Kael (nếu sống) hoặc Bram giữ được góc ấy.
4. Có thể mất một cư dân thân quen (báo trước bằng lời Kael hoặc Bram: *"Góc đông yếu quá."*).
5. Ovan đứng giữa ruộng, quái không vào ruộng.
6. Dạy Lira lần 9: Lira nhặt vũ khí. Cho dùng (PK), bắt đưa lại (TD), ôm em và dẫn trốn (TB).

### Chương 9.4 · (Chơi Valdor thời trẻ) Lễ ký ức

1. Bốn mươi năm trước. Valdor đứng trước Anwen, học trò đầu tiên, nằm trên bàn đá.
2. Câu đố nghi lễ: chọn ký hiệu xóa, đủ để chừa lại một hạt ký ức.
3. Câu đố trí nhớ: sắp lại những ký ức muốn giữ cho đứa trẻ.
4. Gợi T11: một người mặc áo giống bạn đứng ngoài cửa rồi biến mất. Valdor thì thầm: *"Lại là con."*
5. Lời thề với Anwen. Quyết định cuối chương của Valdor: trốn hay ở lại chịu tội.
6. Kết theo `valdor_trust`: tha thứ thì một cái ôm; đối đầu thì kết lạnh, ông tự nguyện nhận phạt ở Mùa 10.

Chuyện Ẩn: f25 (cối đá), f26 (trong một hạt hiếm), f27 (ký ức Valdor). Mồi dẫn: trang đầu Biên Niên Sử hé *"Có một người thứ mười ba."* Easter egg: bù nhìn hát ru (chính là Ovan).

Thưởng: bộ Terrahn (mảnh 9), Hạt Mùa, f25–f27, công thức đánh thức hạt hiếm, thêm một hạt ký ức, Ovan.

Hook: Ossuar gửi một sứ xương đưa thư: *"Người đã trả lại người đã đi, ta có lời."*

---

## Mùa 10 · Rừng sồi · Ossuar · tiễn biệt

Chủ đề: *Cái chết có thể đảo ngược, nhưng có nên không?* · Cấp 24 · 4 chương.

### Ossuar, vua xương (model `ossuar`, 2,65 m)

**Hình dáng.** Một bộ xương vua ngồi trên ngai bằng rễ sồi giữa rừng. Trên sọ là vương miện vàng; từ hai bên vương miện mọc lên hai nhánh sồi như gạc, đầu nhánh còn vài chiếc lá xanh, thứ màu xanh duy nhất trong rừng. Hốc mắt cháy lửa xanh nhạt. Áo choàng xanh rêu rách mép, giáp nâu cũ. Một thanh đại kiếm cắm xuống đất trước ngai: đó là ranh giới sống chết, ông chưa từng rút nó lên.

**Ông là ai.** Thủ Hộ Cổng Xương. Ông đón người chết về Mạch. Ông biết rõ nhất ranh giới đã rạn từ ngày bạn mở Cổng Gốc, vì từ đó có những người không về.

**Giọng.** Chậm, chính xác, từng chữ một, như đang khắc. Gọi bạn là "kẻ trả lại người đã đi".

> *"Xương không nói dối, chỉ nói muộn."* (Tiên tri câu 9)
> *"Mỗi người chết, Seramis nhận một phần. Hắn chưa bao giờ hỏi."*
> *"Ta có thể đón em ngươi. Ta sẽ đi chậm. Em ấy sẽ không sợ."*

**Ba lựa chọn** (cờ `ossuar_end`):

| | Điều kiện | Nhận | Hậu quả |
|---|---|---|---|
| Giết | Đánh, ông chỉ đỡ, không rút kiếm | *Mão Xương* (mũ: miễn hiệu ứng sợ) | Kiếm đổ, ranh giới vỡ hẳn: người chết sống (cả Lira) mất lối về. Ở Mùa 12 Lira không thể "yên nghỉ"; chỉ còn ba kết cục sống, tan, thành Thủ Hộ |
| Tha | Không | 3 *Hạt Xương Sáng* (cây phát sáng trong đêm vĩnh viễn) | Ranh giới vẫn rạn, người chết sống vẫn lang thang |
| Kết giao | Một lời thật về cái chết của Lira (chỉ hiện nếu đã ăn quả cấm hoặc nói thật với Lira ở Mùa 8) | Ossuar đồng minh, hứa đưa Lira về khi tới lúc, nếu bạn chọn | Ở Mùa 12 thêm kết cục "Lira yên nghỉ có tiễn đưa" |

### Chương 10.1 · Rừng không có chim

1. Rừng sồi tối, sương dày, không tiếng chim. Âm thanh lạnh, ánh sáng xanh.
2. **Luật không ánh sáng.** Vùng cấm đèn: cầm đuốc thì cây quanh bạn khép lại, đường biến mất. Đi bằng âm thanh (tiếng chuông gió treo trên cành) và Găng Ấn cảm ký hiệu. Mảnh khắc f29 chỉ hiện trong bóng tối (mồi dẫn đã ghi).
3. Gặp những người chết sống khác. Một người cười với Lira, một người quay đi. Một nhóm người sống sót gọi họ là "xác biết đi" và đòi đuổi khỏi làng (lựa chọn chính trị Mùa 10: che chở hay đuổi).

### Chương 10.2 · Vua Xương

1. Ossuar trên ngai. Hội thoại dài.
2. Ông nói thẳng: Lira không nên ở đây. Muốn em sống thêm thì phải trả giá; muốn em yên nghỉ thì ông đón.
3. Hé lộ T9.
4. Lựa chọn Thủ Hộ.

### Chương 10.3 · Tiễn

1. Giá: nuôi Lira thêm một mùa cần một cống phẩm là một người bạn yêu quý. Người tự nguyện tùy trạng thái: Kael (nếu được cứu, anh tự xin: "Tôi nợ cô bé một câu trả lời"), Ilva, Valdor (nếu đối đầu hoặc ông tự nguyện), Rook (nếu còn).
2. Ba đường (báo trước, có giá thật):
   - Dâng một người. Người đó tự nguyện; bạn có thể ngăn. Lira sống thêm.
   - Không dâng. Lira mờ thêm. Bạn có một ngày yên đẹp nhất với Lira.
   - Đường thứ ba: nếu ≥ 5 lần Kết giao và TB hoặc PK đủ cao, chia Mạch của chính bạn với Lira. Bạn mất vĩnh viễn 25% máu tối đa; không ai mất.
3. Cảnh tiễn: dù thế nào, một nhân vật rời đi. Viết bằng hành động và im lặng, không lời sến.
4. Dạy Lira lần 10: Lira hiểu chuyện gì đang xảy ra. Em nói điều quan trọng nhất, theo giá trị.

### Chương 10.4 · Sau tiễn biệt

1. Ba ngày yên không sự kiện. Làm vườn, nấu ăn, nhìn ghế trống.
2. Rook (nếu còn) ngồi cạnh: *"Tôi không biết nói gì. Nên tôi ngồi đây."*
3. Isolde gửi thư: cô đã tìm thấy Elric. Ông là một người rỗng ở Lò Lọc.
4. Skadira: *"Ngươi sắp thấy bản gốc."*

Chuyện Ẩn: f28 (hầm xương), f29 (trong bóng tối), f30 (lòng bàn tay một người chết sống). Easter egg: quạ xương đòi bánh, đọc thơ buồn.

Thưởng: bộ Ossuar (mảnh 10), Hạt Xương Sáng, f28–f30, ký ức cuối của người rời đi.

Hook: Gió từ Đồng cỏ Gió mang tiếng hát: *"Gió nhắc lại điều chưa ai viết."*

---

## Mùa 11 · Đồng cỏ Gió · Aelith

Chủ đề: *Lời nào là của bạn?* · Cấp 26 · 4 chương.

### Aelith, sứ giả gió (model `aelith`, 2,2 m, bay)

**Hình dáng.** Một bóng người bay cách mặt cỏ một sải tay. Mũ trùm xanh đậm, dưới mũ là mặt nạ trắng trơn, hai khe mắt sáng vàng. Sau đầu là một vòng hào quang vàng mảnh. Áo trắng nhiều lớp dài chấm cỏ, lớp giữa viền xanh. Tay phải cầm gậy vàng, đầu gậy gắn một chiếc tù và. Tay trái ôm một cuộn giấy: bản gốc Thập Nhị Ngôn.

**Cô là ai.** Thủ Hộ Cổng Gió, sứ giả của khế ước: mọi lời trong khế ước đi qua miệng cô trước khi thành luật. Cô giữ bản gốc bài ca, bị Giáo hội sửa ba chỗ.

**Giọng.** Như đọc thơ, câu ngắn, thường kết bằng một chữ lặp.

> *"Gió nhắc lại điều chưa ai viết."* (Tiên tri câu 10)
> *"Ngươi đã viết, nhưng ngươi quên. Quên."*
> *"Quỷ Vương chỉ đòi lại phần của mình. Ngươi đã nợ hắn từ lâu."*

**Ba lựa chọn** (cờ `aelith_end`):

| | Điều kiện | Nhận | Hậu quả |
|---|---|---|---|
| Giết | Không | *Tù Và Aelith* (đổi tên từ "Sáo Aelith" cho khớp model; thổi: quái quanh bạn choáng 2 giây) | Mất bản gốc. Lời tiên tri thành tin đồn: câu 12 ở Mùa 12 chỉ nghe được nửa đầu |
| Tha | Không | 3 *Hạt Gió* (cây tự lan sang ô bên cạnh) | Giữ bản gốc trong Sổ điều tra (đọc được, đã có ba chỗ sửa) |
| Kết giao | Nói một "lời chưa ai viết" của bạn: người chơi tự gõ một câu (lưu lại, Aelith đọc lại ở Mùa 12) | Aelith hát trọn mười hai câu bản gốc | Ở Mùa 12, câu của bạn được khắc lên khế ước mới nếu chọn Viết lại |

### Chương 11.1 · Gió nhắc lại

1. Đồng cỏ bạc vô tận. Gió mang những mảnh giấy, những lời thì thầm.
2. **Cột gió** (câu đố âm thanh). Bảy cột phát nốt. Làm theo chuỗi nốt Aelith hát để mở đường lên gò cao. Chuỗi đổi theo mùa trong game.
3. Gió mang tới hàng chục lá thư giống hệt lá thư trong túi bạn: cùng nét chữ Lira, cùng câu *"Anh ơi, em ở làng có ngọn đèn"*, mỗi lá một ngày tháng khác. Manh mối thứ ba: thư đến từ nhiều vòng.
4. **Cánh diều** (lộ tên Ovan). Một cánh diều biết đọc chữ cái, đọc từng chữ khi gió đổi hướng. Ghép đủ thì thành **O-V-A-N**. Ovan nghe tên mình và nhớ lại: ông là Thủ Hộ Cổng thứ Mười Ba, cổng của "những điều không được ghi". Giáo hội xóa cổng ấy để có chỗ viết Điều Khoản Thứ Mười Ba.

### Chương 11.2 · Sứ giả

1. Aelith trên gò cao. Cô cho nghe bản gốc.
2. Ba chỗ bị sửa: *"rồng không giữ"* gốc là *"rồng không canh"*; *"quỷ hỏi giá"* gốc là *"quỷ đòi giá"*; *"thần không hỏi"* gốc là *"thần không trả"*.
3. **Bảng chữ ngược** (mật mã): ghép mười hai câu theo thứ tự cổng bằng sổ ký hiệu. Brin đọc được chữ quỷ ở câu 11, nếu có Brin thì bớt một bước.
4. Lựa chọn Thủ Hộ.

### Chương 11.3 · Giáo Chủ

1. Haldren mời bạn tới Thánh Thành. Đi hay bị bắt.
2. Truy đuổi cuối: giới nghiêm, trạm kiểm soát, Thanh Vệ.
3. Hội thoại lớn với Haldren. Ông từng là Lục Sự trẻ, từng chứng kiến cống phẩm sống đầu tiên, và chọn tin rằng nó cần thiết. Ba trăm năm.
4. Lựa chọn (cờ `haldren_end`): tranh luận; tấn công (boss ngắn, model `haldren`); gài bằng chứng (cần T6, T7, T8 đủ) giải thoát dân thành.
5. Hé lộ T10 (mở): *"Khế ước không bảo vệ các ngươi. Nó giam các ngươi. Chúng ta là người giữ nhà tù, và chúng ta tự tin mình tử tế."*

### Chương 11.4 · Zeph lộ mặt

1. Zeph đã lớn thành một cây nhỏ. Giọng thật: *"Tôi là người đầu tiên mở cổng trước cậu."*
2. Nó kể: cũng vì người thân; chết, hồi sinh một phần, bị thí nghiệm thành hạt. Xúi giết vì sợ bạn lặp lại; chỉ đường vì muốn bạn thắng.
3. Dưới cây có ký hiệu thứ ba của Cổng Mười Ba. Ovan nhìn ký hiệu ấy rất lâu: đó là chữ ký của chính ông. *Hạt Thật của Zeph*.
4. Dạy Lira lần 11: Lira ngồi bên cây. Cây nói câu cuối với bạn qua Lira.

Chuyện Ẩn: f31 (gió mang), f32 (thư viện Thánh Thành), f33 (nhánh cây Zeph). Mồi dẫn: *"Còn ba mảnh nữa, một ở nơi cuối cùng, một ở nơi đầu tiên."*

Thưởng: bộ Aelith (mảnh 11), Hạt Gió, Hạt Thật của Zeph, bản gốc Thập Nhị Ngôn, f31–f33, ký hiệu Cổng 13 (3/3), tên Ovan.

Hook: Aelith cười buồn: *"Quỷ Vương chỉ đòi lại phần của mình. Ngươi đã nợ hắn từ lâu."*

---

## Mùa 12 · Đầm lầy Sâu · Đỉnh Vọng Nguyệt · Cổng Gốc

Chủ đề: *Bạn chọn khế ước nào?* · Cấp 28 · 5 chương.

### Mordhain, quỷ vương (model `mordhain`, 3,3 m; hai dạng)

**Hai dạng.**
- **Tàn ảnh** ở kinh đô chìm: cùng hình dáng model nhưng là một bóng tối đặc, chỉ thấy viền: đôi sừng lớn, gai vương miện, vai giáp. Lửa trên áo choàng và kiếm đều tắt. Giọng nhẹ, dùng từ chính xác, như một vị vua xưa đang đọc luật. Đây là phần người còn lại của ông.
- **Thân thật** dưới Cổng Gốc (model nguyên bản): quỷ da đỏ, giáp gai đen, sừng lớn, tim lửa trên ngực, áo choàng cháy viền, đại kiếm lửa. *"Thứ ngươi thấy là phần đói của ta. Phần còn lại của ta là cái bóng ngươi gặp ở Đầm Sâu."*

**Ông là ai.** Không phải Thủ Hộ (R8). Vị vua của kinh đô chìm thời Chưa Khế, người từ chối ký Điều Khoản Thứ Mười Ba nên bị giam dưới Cổng Gốc. Ông không muốn diệt nhân loại; ông muốn ra. Nhưng một nửa ông là đói, và ông biết nếu ra, đói sẽ không dừng.

> *"Quỷ Vương chỉ đòi lại phần của mình."* (Tiên tri câu 11)
> *"Ta từ chối ký một dòng. Ngươi đã ký nó, mỗi vòng, bằng tay em ngươi."*

**Ba lựa chọn** (cờ `mordhain_end`, chọn ở 12.1 với tàn ảnh):

| | Điều kiện | Nhận | Hậu quả |
|---|---|---|---|
| Giết | Đánh tàn ảnh | *Vương Miện Tro* | Phần người của ông chết; thân thật dưới Cổng Gốc chỉ còn đói, trận cuối nặng hơn, Phá không còn lối đi an toàn |
| Tha | Không | *Hạt Đêm* | Ông chờ ở Cổng Gốc, sẽ chọn phe theo khế ước bạn chọn |
| Kết giao | Đủ ba lời thật: về tội của bạn (Mairo), về cái chết của Lira (Ossuar hoặc quả cấm), về cống phẩm (Terrahn hoặc nhà an dưỡng) | Ông đưa bạn tới Cổng Gốc bằng lối kinh đô | Ông ký khế ước mới nếu chọn Viết lại, tự giữ phần đói của mình |

### Seramis, Thần Trọng Tài (model `seramis`, 2,5 m, bay)

**Hình dáng.** Bay cao giữa cột sáng của Cổng Gốc. Đôi cánh lông trắng, đầu cánh viền vàng. Tóc vàng dài, vòng hào quang, vòng vàng trên trán, áo trắng thắt đai vàng. Gương mặt trung tính: mỗi người nhìn thấy một gương mặt giống người mình tin nhất (R14). Tay cầm một cán cân (thay cho ngọn giáo trong model tạm): đĩa bên trái luôn nặng hơn.

**Ngài là ai.** Thủ Hộ Cổng Gốc, người giữ Đồng Hồ của khế ước. Ngài không giữ cán cân; ngài giữ phần cống phẩm và sống nhờ nó. Mỗi lần thế giới sụp, ngài quay đồng hồ về đêm Lira chết.

> *"Mỗi lần ngươi mở, ta quay đồng hồ. Ta cần cống phẩm. Ngươi cần em ngươi. Chúng ta, hóa ra, cần nhau."*
> Nếu đã dùng Một Giờ Trả Lại: *"Ngươi đã mượn đồng hồ của người khác. Ta thấy dấu ngón tay."*

### Chương 12.1 · Đầm Sâu

1. Kinh đô chìm thời Chưa Khế. Không có cổng.
2. Câu đố tổng hợp: Găng Ấn, ký hiệu, giả kim, mảnh khắc. Số lối mở bằng số mảnh khắc đã gom; ≥ 30/36 mở lối thật. Brin đọc chữ quỷ trên cửa thành.
3. Tàn ảnh Mordhain. Hội thoại dài nhất truyện. Lựa chọn.
4. Easter egg: ghế vàng *"Dành cho khách"*; ngồi vào, một con cá đội mão bơi tới tặng quà.

### Chương 12.2 · Đỉnh Vọng Nguyệt

1. Giữ lời hứa. Ba vùng, mỗi vùng một khoảnh khắc với Lira, kể lại kỷ niệm từ những vật phẩm có ký ức đã gom.
2. Không đánh nhau.
3. Trên đỉnh: bình minh đầu tiên từ Đêm Không Bình Minh. TB: *"Cảm ơn anh. Em không giận nữa."* TD: *"Em hiểu rồi. Mình phải sống."* PK: *"Em sẽ không để ai làm vậy với người khác."*
4. Lira đã mờ hết thì tan thành ánh sáng ở đây. Còn thì nắm tay bạn bước xuống.

### Chương 12.3 · Cổng Gốc

1. Cổng Gốc mở dưới ngọn đèn. Có mặt: Ilva, Kael (nếu sống), Valdor (nếu sống), Rook, Isolde, Haldren (nếu chưa bị hạ), Hội kín, các Thủ Hộ đã kết giao, Brin, Ovan.
2. Mordhain thân thật nói bằng miệng thật.
3. Seramis hiện. Hé lộ T9 trọn.
4. Thử thách cuối theo ba mặt: tranh luận (nhiều K), chiến đấu (nhiều G), câu đố cuối (mảnh khắc ≥ 30).
5. Hé lộ T11 trọn: câu 12 trên tường Cổng Gốc, nét chữ của bạn. Skadira, Sahrem, Aelith, Mairo (nếu kết giao) cho thấy các vòng trước.
6. Hé lộ T12 trọn: tội kép và vòng lặp.

### Chương 12.4 · Chọn khế ước

- **Giữ**: vá khế ước, đóng Cổng Gốc. Nuôi cổng bằng hiến tế tiếp hoặc chia gánh cho nhiều người tự nguyện (cần danh tiếng Dân làng cao). Mordhain trở lại phong ấn. Brin về Cõi Hư làm sứ giả. Ovan chờ ở Cổng thứ Mười Ba.
- **Phá**: thả cả quỷ lẫn thần. Người tự do, đói của Mordhain tràn ra (nhẹ hơn nếu đã kết giao ông). Brin biến mất cùng quỷ, trừ khi đã được đặt tên. Ovan tự do, không còn cổng để nhớ.
- **Viết lại**: khế ước mới, cần danh sách người cùng ký: đồng hành, Thủ Hộ đã kết giao, Vorth (nếu tha hoặc kết giao), Mordhain (nếu kết giao), Brin ký tên mình, Ovan ký bằng chữ ký đã thấy dưới cây Zeph. Câu "chưa ai viết" của bạn (Mùa 11) được khắc vào.

Kết cục Lira: sống tiếp, tan biến, hóa Thủ Hộ, yên nghỉ có tiễn đưa (cần kết giao Ossuar, ranh giới còn), hoặc chính bạn thành Thủ Hộ để Lira sống.

Đóng mùa: một bình minh khác nhau cho mỗi hướng. Dòng chữ *"Cổng thứ mười ba chưa mở."* Ovan nhìn về phía cổng ấy. Skadira cười: *"Ngươi đã thấy phần của ngươi chưa?"*

Chuyện Ẩn: f34 (Đầm Sâu), f35 (Đỉnh Vọng Nguyệt), f36 (Cổng Gốc). Đủ 36/36 thì mở Biên Niên Sử Gãy trọn (T10).

Thưởng: bộ Mordhain (mảnh 12), Áo Thập Nhị Cổng khi đủ 12 mảnh, tước hiệu theo kết cục.

---

## Bảng tóm tắt mười hai cuộc gặp lớn

| Mùa | Cuộc gặp | Model | Giết | Tha | Kết giao (điều kiện) |
|---|---|---|---|---|---|
| 1 | Veyra | `veyra` | Nanh Veyra | Hạt Rễ Xà | Lời hứa, 10 gỗ |
| 2 | Naiya | character-kit | Áo Nước Mẹ | Hạt Sen Đêm | Lọc nước 2:1:3 |
| 3 | Ordun | `ordun` | Búa Ordun | Hạt Hoa Đá | Đoán tên Marik |
| 4 | Kalrath | `kalrath` | Vảy Kalrath | Hạt Lửa Rồng | Ba mảnh khắc cũ + Găng Ấn |
| 5 | Sahrem | `sahrem` | Đồng Hồ Cát Vỡ | Hạt Cát Vàng | Trả giờ đã mất của làng |
| 6 | Lilune | `lilune` | Vòng Lilune | Hạt Hoa Linh | Trả đời cho năm người (tốn 3 ngày) |
| 7 | Mairo | `mairo` | Ngọc Mairo | Hạt Sóng | Nói thật về tội của bạn |
| 8 | Vorth | `vorth` + thân người | Giáp Tham | Quả Cấm | Trả ký ức vui nhất |
| 9 | Terrahn | `terrahn` | Liềm Terrahn | Hạt Mùa | Trả tên cho năm bao hạt |
| 10 | Ossuar | `ossuar` + ngai | Mão Xương | Hạt Xương Sáng | Lời thật về cái chết của Lira |
| 11 | Aelith | `aelith` | Tù Và Aelith | Hạt Gió | Một lời chưa ai viết |
| 12 | Mordhain | `mordhain` (2 dạng) | Vương Miện Tro | Hạt Đêm | Đủ ba lời thật |
| 12 | Seramis | `seramis` | (thử thách cuối theo ba mặt) | | |

## Việc cho model khi đưa các mùa này vào game

1. Sahrem: vòng đá 12 vị trí, trống 2.
2. Vorth: thêm dạng giả (thân người áo gấm, huy chương vàng).
3. Terrahn: biến thể không mặt nạ.
4. Ossuar: ngai rễ sồi, clip ngồi.
5. Mordhain: vật liệu bóng cho tàn ảnh.
6. Seramis: cán cân thay giáo, mặt trung tính.
7. Mới: Brin (tiểu quỷ cỡ mèo), Ovan (bù nhìn rơm không mặt), quái sa mạc (`sand_wraith`, `sand_beetle`), bóng Thủ Hộ (`void_guardian_shade`).
