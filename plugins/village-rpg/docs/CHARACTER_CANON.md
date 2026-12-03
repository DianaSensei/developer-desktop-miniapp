# Canon nhân vật người cho thread thiết kế (2026-12-03)

Viết từ thread cốt truyện. Nguồn: dữ liệu game Mùa 0–4 (`ui/content/*.json`), `STORY_BIBLE.md`, `STORY_SEASONS.md`, `STORY_S5_S12.md`. Chỗ ghi **[canon]** là đã có trong game hoặc tài liệu, không đổi. Chỗ ghi **[đề xuất]** là game chưa tả, thread cốt truyện chọn cho khớp mạch truyện; thiết kế có thể đề nghị khác nhưng báo lại trước khi chốt.

## 1. Danh sách và thứ tự

Thứ tự của bạn ổn. Sửa vài chỗ:

- **Đợt 1** giữ nguyên: Lira, Nhân vật chính (Lục Sự), Rook, Isolde, Valdor, Kael (+ dạng Kẻ Đồ Tể), Zeph, Ilva.
  - Nhân vật chính cần **hai bản nam và nữ** (người chơi chọn giới; Lira gọi "anh" hoặc "chị").
  - Zeph cần **ba giai đoạn**: hạt nảy mầm (Mùa 0–3), cây con (Mùa 4–8), cây nhỏ (Mùa 9–11).
  - Valdor cần **bản trẻ** (40 năm trước) cho chương chơi Valdor ở Mùa 9.
- **Đợt 2**: Neris, Skadira, **Haldren** (thêm: người, Giáo Chủ, xuất hiện từ Mùa 5; đã có model chibi ở `output-game/haldren.glb` nhưng là bản quái, nên kiểm lại cho khớp bộ người), Ayla, Elric, Brin, Ovan.
  - Ưu tiên trong đợt 2 theo lúc truyện cần: Haldren, Ayla, Elric (Mùa 5–7) trước; Brin (Mùa 8), Ovan (gài Mùa 6, cần ở Mùa 9).
  - Brin và Ovan không phải người, nhưng là đồng hành nên để bên thiết kế nhân vật là hợp lý.
- **Đợt 3**: cư dân như bạn liệt kê, thêm:
  - **Ông Chủ Vườn** (dạng giả người của quỷ Vorth, Mùa 8): đàn ông trung niên, áo gấm tím, cười hiền, huy chương vàng trên ngực, tay cầm sổ. Màu tím và huy chương phải khớp dạng quỷ thật.
  - **Anwen** (học trò đầu tiên của Valdor, chỉ trong chương Valdor Mùa 9): bé gái khoảng 11 tuổi, áo nghi lễ trắng của Giáo hội. Không được giống Lira (người chơi phải không nhầm).
  - **Vua giả / Skiv** (Mùa 8, chương Isolde): vua trung niên mặc lễ phục, bóng không khớp dáng (hiệu ứng trong game, không phải model).
- **Đợt 4** (lính và nhóm, dùng chung thân): Thanh Vệ (áo choàng xám, đuốc, giáp), người áo xám của Ngón Tay Thứ Mười Ba, người rỗng (biến thể của dân thường: mắt trống, dáng đứng thẳng đờ), người tị nạn.
- Không cần làm: Han, Torvin (đã chết, chỉ có nhật ký, tên). Gà và Ếch có thể dùng hàm vẽ gà trong `farm3d` sẵn có.

## 2. Concept Lira

Nhìn chung khớp. Ghi chú từng điểm:

- **12 tuổi, chibi ~2,6 đầu, cao 0,82 người lớn, tóc mật ong hai bím, mắt hổ phách, váy xanh, tạp dề có túi mầm cây, khăn len, bốt nâu, giỏ củ cải, đèn đồng nhỏ ở thắt lưng**: đồng ý. Tạp dề túi mầm cây và giỏ củ cải hợp với tuyến làm vườn cùng bạn. Đèn đồng nhỏ hợp với làng Ngọn Đèn.
- **Kẹp tóc** [canon]: "kẹp tóc nhỏ, có một vết cháy cũ ở mép"; Lira không nhớ vì sao có vết cháy. Đây là vật phẩm có ký ức (Mùa 0) và là thứ Rook mang theo ở Mùa 6–7. Hình ngọn đèn bằng đồng thì được, **bắt buộc giữ vết cháy ở mép**, đủ rõ để nhìn gần thấy.
- **(a) Lọn tóc trắng là dấu đã chết**: không đặt ở model mặc định. Lira chết là twist T1, chỉ hé lộ ở cuối Mùa 3, chính thức Mùa 4; trước đó manh mối phải kín đáo (không có bóng dưới trăng máu, không ăn, kẹp tóc cháy). Một lọn tóc trắng ai cũng thấy sẽ lộ quá sớm. Đề xuất: lọn tóc trắng chỉ hiện ở biến thể Mạch thấp (dưới 40%) hoặc từ Mùa 4 trở đi, rộng dần khi Mạch tụt. Như vậy nó thành thước đo Lira mờ đi, rất hợp.
- **(b) Mặt dây đá ấn nứt phát sáng, dấu Cổng Gốc**: **bỏ**. Nó trùng chức năng với kẹp tóc, và một viên đá ấn phát sáng trên cổ Lira sẽ khiến Ilva, Valdor, Thanh Vệ (đang săn Lira ở Mùa 0) nhận ra ngay, mâu thuẫn với cảnh Đêm Thanh Vệ.
- **Không bóng**: Lira không có bóng dưới trăng máu [canon]. Đây là việc của game (tắt bóng theo điều kiện), model không cần làm gì, chỉ cần bóng là đối tượng tách được.
- **Lớn dần mỗi mùa** [canon: "trông như đã lớn thêm một chút mỗi mùa mà không ai hiểu"]: một model, tăng tỉ lệ nhẹ theo mùa trong game là được. Đề xuất +1,5% chiều cao mỗi mùa từ Mùa 1, tối đa khoảng +18% ở Mùa 12, giữ tỉ lệ đầu để vẫn đọc là trẻ con.
- **Bản mờ** (`Lira_ghost` đã có trong character-kit): giữ, dùng khi Mạch rất thấp và ở cảnh Đỉnh Vọng Nguyệt nếu Lira tan.

## 3. Ngoại hình canon

### Nhân vật chính (Lục Sự)
- [canon] Tỉnh dậy trên đường đá, không nhớ tên, mặc đồ lữ khách bình thường. Ký ức giả nói bạn là lính đánh thuê, nhưng **sẹo trên tay là sẹo của người dùng dây**, không phải sẹo kiếm (Lục Sự dùng dây ấn trong nghi lễ): những vệt sẹo mảnh quấn quanh cổ tay và lòng bàn tay.
- [canon] **Găng Ấn**: găng da khắc một vòng ký hiệu, vừa như may riêng, nhận ở Mùa 0. [đề xuất] Đeo tay phải.
- [canon] **Dấu Kẻ Chăn Giả** hiện trên tay từ cuối Mùa 0. [đề xuất] Mu bàn tay trái, ba vạch cong như ngọn lửa; mặc định ẩn, bật được bằng vật liệu riêng.
- [đề xuất] Khoảng 20–24 tuổi, cùng màu tóc mật ong với Lira nhưng sẫm hơn (anh em cùng dòng máu Khế), mắt hổ phách giống Lira. Áo khoác lữ khách xám nâu, túi đeo chéo đựng lá thư. Không mặc gì của Giáo hội.

### Rook
- [canon] Kẻ trộm, từng là lính Thanh Vệ đào ngũ. Hài hước. Ném dao (đòn hỗ trợ). Phe Hội kín: dao găm, áo choàng đêm.
- [canon] **Vết xăm hình vòng tròn có ba vạch, ở cổ tay trái**, màu đen, nhỏ. Rook luôn kéo tay áo che lại. Model cần tay áo trái dài phủ cổ tay, và vết xăm là mảng riêng để hiện khi xắn tay áo.
- [đề xuất] Khoảng 19 tuổi, gầy, nhanh nhẹn, tóc đen rối, khăn quấn cổ, túi vải phồng (cảnh gặp đầu tiên ôm túi vải căng). Còn sót một món đồ Thanh Vệ cũ (miếng giáp vai xám đã cạo huy hiệu).

### Isolde
- [canon] Pháp quan trẻ của Giáo hội, đối thủ cùng mục tiêu. Nhìn người không chớp mắt. Đồ phe Giáo hội: Dấu Ấn Pháp Quan, kiếm Thanh Vệ.
- [đề xuất] Khoảng 22 tuổi, tóc bạch kim búi gọn, áo choàng trắng ngà viền xám của Giáo hội Lọc Hỏa, huy hiệu ngọn lửa trong vòng tròn ở ngực, Dấu Ấn Pháp Quan đeo ở cổ như con dấu. Dáng thẳng, gọn, không trang sức thừa. Cần dáng đi lẻn (chương chơi Isolde Mùa 5, 8).

### Valdor
- [canon] Người dẫn đường già, Đại Lục Sự đã xóa ký ức bạn. Trong vảy ký ức: "giáo sĩ già, tóc bạc, mắt mệt", đưa bạn một cây bút. Ông trao Găng Ấn.
- [đề xuất] Khoảng 65 tuổi, tóc và râu bạc cắt ngắn, áo chùng nâu sờn của người đi đường che bên trong một lớp áo Lục Sự xám có viền chữ cổ (lộ khi ông tự thú ở Mùa 5). Gậy đi đường, túi đựng bút và giấy.
- Bản trẻ (Mùa 9.4, 40 năm trước): khoảng 25 tuổi, tóc đen, cùng áo Lục Sự nhưng mới.

### Kael và dạng Kẻ Đồ Tể
- [canon] Lính gác cầu đá, từng là Thanh Vệ. Mất ngủ, tay run, giữ cán giáo. Bùn đầm dưới giày, uống thuốc ngủ Ilva phát.
- [đề xuất] Khoảng 35 tuổi, quầng mắt thâm, râu lởm chởm, giáp da cũ của lính gác, áo choàng xám Thanh Vệ đã bạc màu. Giáo.
- **Dạng Kẻ Đồ Tể** (Mùa 6): vẫn là Kael, **không biến thành quái**. Bible chốt mức kinh dị "gợi hơn tả": cùng model, đổi tư thế (vai sụp, đầu cúi), cầm dao ngắn thay giáo, mắt có đốm lửa đỏ nhỏ (dấu "kẻ lấy lửa" do thí nghiệm). Không máu. Dấu ký hiệu ba nhát là của nạn nhân, không phải của Kael.

### Zeph
- [canon] Hạt giống biết nói, mọc cạnh ngọn đèn, cạnh cái cuốc. Vui tính, dạy làm vườn, rồi xúi giết. Lớn thành một cây nhỏ ở Mùa 11. Thật ra là một Lục Sự đầu tiên bị biến thành hạt.
- [đề xuất] Giai đoạn 1: hạt to bằng nắm tay nứt vỏ, một mầm hai lá, một khuôn mặt nhỏ trên vỏ hạt (hai mắt, miệng). Giai đoạn 2: cây con cao đến gối, mặt trên thân. Giai đoạn 3: cây nhỏ cao bằng người, mặt trên thân bắt đầu giống mặt người. Không tay chân. Màu xanh non, vỏ nâu.

### Ilva
- [canon] Người giữ đèn, gọi là "bà", thầy thuốc của làng (bắt mạch Lira), phát thuốc ngủ "Thánh Dược", người đứng đầu Hội Làng. Từng là người giữ lửa của một làng khác đã mất.
- [đề xuất] Khoảng 60 tuổi, tóc xám búi thấp, khăn choàng màu than, tạp dề có túi thuốc, đèn lồng nhỏ cầm tay, bàn tay có vết bỏng cũ (người giữ lửa).

### Đợt 2
- **Neris** [canon]: người lai rắn, da nâu xanh, nhiều chỗ đã thành vảy, hay co lại và giơ hai tay. [đề xuất] Trẻ, gầy, áo rách của người chạy trốn, mắt đồng tử dọc.
- **Skadira** [canon]: nhà tiên tri, "bà", sống trên đỉnh Núi Đá Xám, ngồi giữa vòng sương lạnh, mắt nhắm. Còn được gọi Nữ Hoàng Băng. Đã có bản trong character-kit.
- **Haldren** [canon]: Giáo Chủ, ba trăm tuổi nhưng không ai thấy ông già, hiền từ, giọng ấm. [đề xuất] Trông khoảng 50, tóc trắng mượt, áo lễ trắng vàng, gương mặt hiền đến mức đáng sợ.
- **Ayla** [đề xuất, R9]: em gái Rook, 15 tuổi, người rỗng. Tóc đen như Rook, mắt trống không ánh sáng, áo nhà an dưỡng màu xám nhạt. Trên ngực có **ký hiệu thứ hai của Cổng Mười Ba**, khác ký hiệu của những người rỗng khác.
- **Elric** [canon tên, thầy của Isolde, mất tích trong Lò Lọc, thành người rỗng]: [đề xuất] khoảng 60 tuổi, áo Pháp quan cũ, gầy, cùng dáng người rỗng như Ayla.
- **Brin**: tiểu quỷ cỡ con mèo, da xám tro, hai sừng mầm, đuôi có chùm lông như bút lông. Biết chữ, kiêu.
- **Ovan**: bù nhìn rơm **không mặt** (bắt buộc: "ai nhìn cũng thấy người mình nhớ"), áo nông dân cũ, mũ rơm. Gặp ở thung lũng Mùa 6 (không nói), theo bạn từ Mùa 9.

## 4. Quy tắc chung để không lệch truyện
- Màu Giáo hội: trắng ngà, xám, ngọn lửa trong vòng tròn. Hội kín: đen, vòng tròn ba vạch. Ngón Tay Thứ Mười Ba: áo xám, dấu bàn tay mười ba ngón. Hội Làng: màu đất, khăn len. Hội Thợ: tạp dề da.
- Lira và nhân vật chính có chung tóc mật ong và mắt hổ phách (dòng máu Khế). Không nhân vật nào khác dùng đúng cặp màu đó, trừ Anwen không được giống.
- Tên nhân vật không đổi, theo quy ước bible A1.
- Trước khi thêm nhân vật mới hoặc đổi hình một nhân vật có trong truyện, hỏi thread cốt truyện.
