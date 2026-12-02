# Truyện gắn với game: cách mỗi mùa nối vào cách chơi

> Phần bảng được **sinh tự động** từ `plugins/village-rpg/ui/content/story-plan.json` (`npm run story-plan`); sửa kế hoạch ở đó. Test `sim/storyplan.test.ts` kiểm tra kế hoạch có chặt chẽ không (twist có manh mối trước, bí mật có người biết, hệ thống có trước khi cần...).

## 1. Nguyên tắc: vòng chơi nuôi truyện, truyện nuôi lại vòng chơi

Người chơi không xem truyện như một bộ phim chen vào giữa game. Mọi bước truyện **đòi một việc chơi cụ thể** và mọi việc chơi **làm truyện phản ứng**.

| Cầu nối | Game đưa gì cho truyện | Truyện đòi gì ở game |
|---|---|---|
| **Nông trại** | Hạt hiếm, vụ mùa, thức ăn, thời gian chờ | Hạt hiếm là chìa khóa câu đố và nguyên liệu giả kim; vụ mùa nuôi người tị nạn; Mạch nuôi Lira |
| **Xây dựng** | Rào, đèn, giếng, nhà, công trình | Rào và đèn quyết định đêm tấn công mất gì; nhà ở cho người tị nạn; công trình phụ mở khu mới |
| **Chiến đấu** | Cấp, kỹ năng, trang bị, vùng quái | Cấp đề nghị mỗi mùa; Thủ Hộ có ba đường Giết/Tha/Kết giao; vùng cấm luật khế ước |
| **Chế tạo** | Bếp, bàn mộc, lò rèn, giả kim | Công thức cấm giải từ manh mối; bộ trang bị thần thoại theo cổng; vật phẩm có ký ức |
| **Con người** | Thân thiết, quà, nhiệm vụ nhờ | Dạy Lira, đồng hành ở lại hay đi, chuỗi bên lề, ai đứng cạnh bạn ở trận cuối |
| **Thời gian** | Ngày, đêm, mùa, ngày yên | Câu đố đúng giờ/đúng mùa, đếm ngược nghi lễ, đồng hồ của Lira |
| **Khám phá** | Bản đồ, sương mù, vùng | Mảnh khắc, công trình ngầm, vùng ẩn, ký hiệu Cổng Mười Ba |

### Ví dụ hai chiều

| Bạn làm | Truyện phản ứng |
|---|---|
| Dựng rào phía đông sớm | Đêm tấn công mất ít hơn; Kael nhận xét; một cư dân phụ sống sót |
| Trồng Hạt Hoa Linh sai giờ | Cửa vào vườn Lilune không mở; Zeph chế nhạo |
| Nhận người tị nạn vào làng | Danh tiếng Dân làng tăng, Giáo hội giảm; thiếu hạt hơn; thêm chuỗi bên lề |
| Giết nhiều quái quan trọng | Vùng Hư phản chiếu bằng quái bạn đã giết; Lira mờ nhanh hơn |
| Kết giao nhiều Thủ Hộ | Đêm tấn công đến sớm hơn; nhưng nhiều đồng minh ở cuối |
| Tặng đúng món cho cư dân | Mở lời thoại bí mật, mảnh khắc, hoặc chuỗi bên lề |

## 2. Nguyên tắc rõ ràng: người chơi luôn biết mình đang làm gì và vì sao

1. **Một mục tiêu hiện tại, nói bằng động từ**: *"Đến Lều Orrin và nghe ông kể."*, không phải *"Tìm hiểu về đầm."* Cấu trúc câu: **động từ + đối tượng + nơi + lý do ngắn** (mục tiêu hiện ở dòng mục tiêu, phím G).
2. **Chỉ đường rõ**: bước đi tới nơi hoặc hạ quái đánh dấu trên bản đồ nhỏ (đã có). Bước chờ hội thoại hiện dấu ❗ trên tab Trò chuyện của người đó (đã có).
3. **Mọi thứ ẩn có mồi dẫn rõ ràng** trong truyện chính (Sổ điều tra mở mục, n/N luôn hiển thị).
4. **Báo trước mọi quyết định không đảo ngược**: một nhân vật nói rõ hậu quả trước khi chọn (xem bảng ở mục 4).
5. **Nhắc lại khi quay về**: nếu người chơi nghỉ lâu, một dòng "Trước đó" ở đầu phiên (tóm tắt chương trước, mục tiêu hiện tại, ai đang chờ).
6. **Không bắt đoán**: câu đố luôn có manh mối đủ trong Sổ điều tra; gợi ý tăng dần (NPC nhắc nhẹ, rồi rõ).
7. **Hậu quả hiện ngay và hiện lâu**: sau một lựa chọn, một dòng xác nhận ngắn; hậu quả dài hạn nằm trong lời thoại và Sổ điều tra.

## 3. Mỗi mùa gắn với game thế nào

| Mùa | Vùng | Cấp đề nghị | Nông trại | Xây dựng | Chiến đấu | Chế tạo | Con người |
|---|---|---|---|---|---|---|---|
| 0 · Lá thư và ngọn đèn | `village` | 1 | Cuốc, gieo, tưới, thu hoạch ở ruộng thuê; nấu bữa ăn cùng Lira | Góp ván, đá, vàng thắp ngọn đèn bậc 1; sửa rào | Trận đêm đầu với bóng tối; vũ khí gỗ | Làm ván ở bàn mộc, nấu món đầu tiên | Gặp mọi cư dân; dạy Lira lần 1 |
| 1 · Rừng sâu · Xà thần Veyra | `deep` | 3 | Hạt Rễ Xà trồng ở ven rừng cho nguyên liệu đầu tiên | Dựng hàng rào ranh giới quanh ruộng khi sương đổi lối | Thanh Vệ tuần tra, sói rừng; trận bảo vệ Veyra | Làm Găng Ấn nâng cấp (kéo xa) | Rook gia nhập; dạy Lira lần 2 |
| 2 · Đầm lầy Sương · Mẫu Thủy Naiya | `swamp` | 6 | Hạt Sen Đêm và thảo dược lọc nước; trồng đúng loại cho công thức | Dựng rào chống bầy lai trước đêm tấn công (báo trước) | Bầy lai, bóng ma đầm; boss Naiya | Bàn giả kim lọc nước theo tỉ lệ 2:1:3 | Điều tra án mạng với Kael; Orrin cố vấn giả kim |
| 3 · Núi Đá Xám · Cự thạch Ordun | `crag` | 9 | Hạt Đá Nở mọc trên đất đá, cho khoáng nhẹ | Chống hầm bằng cột gỗ; cứu người kẹt cần vật liệu | Quái đá, tượng đá, Hội viên; boss Ordun | Rèn Búa Ordun; dùng cân ba đĩa | Tor; gặp Hội Gãy Xích lần đầu; dạy Lira lần 4 |
| 4 · Đồng Tro · Rồng Tro Kalrath | `ash` | 12 | Hạt Lửa Rồng nuôi Lira tạm; trồng trên tro nóng | Dựng trạm nghỉ ở rìa tro; xây nhà cho người sống sót | Vùng cấm giết: đối thoại thay đánh; boss Kalrath | Phá chuỗi xích bằng ấn thu từ ba mùa | Ilva nói sự thật; đồng hồ Lira bắt đầu; Valdor lộ qua ký ức |
| 5 · Sa mạc Cát Đỏ · Thần Cát Sahrem | `desert` | 14 | Hạt Cát Vàng chịu hạn; nước và thời điểm tưới quyết định | Dựng trạm đá chống bão cát | Quái sa mạc; hộ tống qua bão | Giả kim chống nóng; đồng hồ cát | Valdor: tha thứ hay đối đầu; Zahir đồng minh; chương Isolde |
| 6 · Thung lũng Xanh · Hoa Thần Lilune | `valley` | 16 | Hạt Hoa Linh phải trồng đúng thứ tự giờ/mùa; hoa là đời người | Phòng thủ làng cho Đêm Không Bình Minh; dựng đèn phụ | Đêm tấn công lớn; Kael trên cầu | Chuẩn bị thuốc, bẫy, rào | Rook, Kael, Ilva; dạy Lira; hai tuyến gặp nhau |
| 7 · Vùng hồ · Hải Long Mairo | `lakes` | 18 | Thiếu hạt hậu tận thế: nông trại nuôi người tị nạn; Hạt Sóng | Lều cho người tị nạn, nhà bếp chung | Vùng Hư phản chiếu dấu vết G/T/K; Thanh Vệ nhà an dưỡng | Thuốc, thức ăn số lượng lớn | Người tị nạn có tên; chuỗi bên lề người rỗng |
| 8 · Vườn quả · Quỷ Tham Vorth | `orchard` | 20 | Quả Cấm và hạt vườn: ăn thì nhớ, trồng thì dụ | Dựng khu an toàn cho dân vườn thoát khế ước nhỏ | Không bắt buộc đánh: dụ dỗ và bẫy; Vorth | Giả kim giải khế ước nhỏ | Lira biết sự thật; hứa Đỉnh Vọng Nguyệt; chương Isolde ở cung |
| 9 · Cánh đồng xa · Thần Mùa Terrahn | `farmland` | 22 | Cối đá đánh thức hạt hiếm; nguồn hạt giống và cống phẩm | Rào và đèn góc đông; bảo vệ đêm lớn nhất | Nhiều đợt Vùng Hư; Kael giúp nếu được cứu | Công thức hạt giống | Origin Valdor; Lira lần 8 |
| 10 · Rừng sồi · Vua Xương Ossuar | `grove` | 24 | Hạt Xương Sáng; làm vườn trong ngày yên dài nhất | Dựng nơi tưởng niệm; nhà an dưỡng người chết sống | Vùng Hư nặng nhất; luật không ánh sáng | Đèn không lửa; vật phẩm có ký ức | Tiễn biệt: chọn dâng, chia hoặc từ chối; Lira lần 9 |
| 11 · Đồng cỏ Gió · Sứ giả Aelith | `meadowfar` | 26 | Hạt Gió; hạt Zeph cho Zeph nói thật | Cầu gió và cột nốt | Truy đuổi Thanh Vệ; Haldren (tùy chọn chiến đấu) | Giải mã bản gốc Thập Nhị Ngôn | Haldren; Zeph lộ mặt; Lira lần 10 |
| 12 · Đầm lầy Sâu · Đỉnh Vọng Nguyệt · Cổng Gốc | `marsh` | 28 | Mọi hạt hiếm đã gom; nấu bữa ăn cuối cùng ở Đỉnh Vọng Nguyệt | Cổng Gốc dưới làng; toàn làng đứng lại | Trận cuối theo ba mặt | Áo Thập Nhị Cổng khi đủ 12 bộ | Mọi đồng hành và cư dân; kết cục Lira |

### Dẫn đường người chơi từng mùa

| Mùa | Kênh dẫn đường | Mồi dẫn Chuyện Ẩn | Câu đố |
|---|---|---|---|
| 0 | goal, quest-tab, journal, investigation | Bích họa dưới ngọn đèn: Sổ điều tra tự mở Biên Niên Sử Gãy 1/36 | environment |
| 1 | goal, map, quest-tab, investigation | Veyra: Cột thứ mười hai chỉ hiện khi trăng đứng (Sổ điều tra ghi rõ) | environment, dialogue |
| 2 | goal, map, quest-tab, journal, investigation | Sổ điều tra liệt kê: Mảnh trong túi người đã chết? | investigation, alchemy |
| 3 | goal, map, quest-tab, journal, investigation | Skadira trao Nhật ký Đồ Tể 0/9 | balance, environment, rule |
| 4 | goal, map, quest-tab, journal, investigation | Vảy Kalrath khắc 'Bảy lần ba': mục Cổng Mười Ba 0/3 | rule, memory |
| 5 | goal, map, quest-tab, journal, investigation | Sổ điều tra: Một mảnh nằm ở nơi người của Giáo hội cất | time, dialogue |
| 6 | goal, map, quest-tab, journal, investigation | Nhật ký Đồ Tể 3/9 tiến độ hiển thị | environment, dialogue |
| 7 | goal, map, quest-tab, journal, investigation | Sổ điều tra: Người rỗng nào cũng có một ký hiệu trên ngực | environment, cipher |
| 8 | goal, map, quest-tab, journal, investigation | Sổ điều tra: Bàn đá của nghi lễ chắc còn một dòng khắc | dialogue, investigation |
| 9 | goal, map, quest-tab, journal, investigation | Trang đầu Biên Niên Sử: Có một người thứ mười ba | alchemy, memory |
| 10 | goal, map, quest-tab, journal, investigation | Sổ điều tra: Một mảnh chỉ hiện khi không có ánh sáng | rule, sound |
| 11 | goal, map, quest-tab, journal, investigation | Sổ điều tra: Còn ba mảnh nữa, một ở nơi cuối cùng, một ở nơi đầu tiên | sound, cipher, dialogue |
| 12 | goal, map, quest-tab, journal, investigation | Ba ký hiệu Cổng Mười Ba mở cổng bí mật sau truyện | environment, alchemy, time, cipher, memory, investigation, dialogue, rule, sound, balance |

## 4. Quyết định không đảo ngược và lời báo trước

| Quyết định | Mùa | Điều gì không quay lại được | Báo trước (mùa, cách) |
|---|---|---|---|
| `veyra-gtk` | 1 | Giết/Tha/Kết giao Veyra | mùa 1: Veyra nói ranh giới sẽ tan nếu cô chết |
| `naiya-night` | 2 | Có thể mất một cư dân phụ ở đêm bầy lai | mùa 2: Kael báo hàng rào phía đông còn yếu |
| `ordun-rescue` | 3 | Cứu cả ba người hay cứu Tor | mùa 3: Tor nói cỗ máy sẽ chạy nếu để nguyên |
| `rook-betrayal` | 6 | Rook phản bội hay không | mùa 5: Rook hỏi về Lira nhiều; hội thoại nhắc giúp Rook tìm người thân |
| `kael-fate` | 6 | Cứu hay giết Kael | mùa 6: Kael nói anh nghe tiếng nó; Ilva xin tha |
| `night-9` | 9 | Mất cư dân ở đêm lớn nhất | mùa 9: Kael/Bram báo góc đông yếu |
| `sacrifice` | 10 | Dâng một người để nuôi Lira | mùa 10: Ossuar nói giá rõ ràng trước khi chọn |
| `covenant` | 12 | Giữ, Phá hay Viết lại khế ước | mùa 12: Seramis, Mordhain, Haldren nói hậu quả từng hướng |

## 5. Ai biết điều gì, từ khi nào (để lời thoại không tự mâu thuẫn)

| Bí mật | Ai biết (từ mùa) | Người chơi biết qua | Mùa |
|---|---|---|---|
| Lira đã chết trong nghi lễ | Valdor (0), Ilva (1), Skadira (3), Isolde (5) | Ilva | 4 |
| Ký ức bạn bị xóa | Valdor (0), Haldren (0) | Valdor | 5 |
| Kael là Kẻ Đồ Tể | Ilva (2), Yrenne (0), Haldren (0) | Ilva | 6 |
| Giáo Chủ ba trăm năm | Haldren (0), Isolde (5) | documents | 7 |
| Hiệp ước phụ Giáo hội và quỷ | Haldren (0), Yrenne (0) | documents | 7 |
| Vua đã chết, quỷ giả dạng | Skiv (0), Haldren (0), Isolde (8) | Isolde | 8 |
| Vòng lặp của Seramis | Seramis (0), Valdor (0), Skadira (3), Sahrem (5), Aelith (11), Mordhain (12) | Seramis | 12 |
| Zeph từng là Lục Sự | Zeph (0), Valdor (0) | Zeph | 11 |
| Seramis hưởng cống phẩm | Seramis (0), Ossuar (10) | Ossuar | 10 |

Quy tắc viết: **không nhân vật nào nói ra điều họ chưa biết** (test chặn). Muốn đổi ai biết gì, sửa ở `story-plan.json`.

## 6. Sổ cái manh mối cho từng twist

| Twist | Hé lộ mùa | Manh mối đã gài (mùa: nội dung) |
|---|---|---|
| **T1** Lira đã chết | 4 | 0: Lira không có bóng dưới trăng · 0: Lira không ăn, nói no rồi · 3: Ảo ảnh Skadira: bé gái, dao · 3: Lira ngất, tim không đập |
| **T2** Ký ức giả | 4 | 0: Bạn đọc được chữ cổ · 0: Sẹo không khớp quá khứ lính · 1: Nhận ra ký hiệu cấm |
| **T3** Valdor xóa ký ức bạn | 5 | 0: Ông biết nhiều hơn người thường · 1: Ông dạy Găng Ấn quá thạo · 4: Vảy ký ức: phòng đá, giáo sĩ già |
| **T4** Hội kín chia hai | 6 | 3: Hội viên áo xám mười ba ngón · 3: Ký hiệu khác với xăm của Rook · 5: Hai kiểu ký hiệu trên bom |
| **T5** Rook bị ép phản bội | 6 | 1: Vết xăm cổ tay trái · 3: Biến mất ban đêm · 5: Hỏi về Lira quá nhiều |
| **Kael** Kael là Kẻ Đồ Tể | 6 | 0: Kael không ngủ · 2: Tay run, bùn dưới giày · 2: Mùi Thánh Dược Ilva phát |
| **T6** Giáo Chủ sống ba trăm năm | 7 | 5: Cuộc gặp đầu: ông không già · 6: Thanh Vệ nhắc 'ba thế kỷ phục vụ' |
| **T13** Giáo hội ký hiệp ước phụ với quỷ | 7 | 2: Ký hiệu quỷ cuối trang xưởng đầm · 6: Ký hiệu quỷ trong sổ Kael · 6: Quỷ nhỏ trong đội Thanh Vệ ở thung lũng |
| **T7** Điều Khoản Thứ Mười Ba | 7 | 3: Skadira: bản khế ước thiếu một trang · 5: Thư viện Thánh Thành thiếu một cuốn |
| **T8** Vua là quỷ giả dạng | 8 | 4: Chiếu chỉ ác độc vào đêm không trăng · 6: Sứ giả triều đình không có bóng · 7: Một đại thần nói vua 'đổi tính đột ngột' |
| **T12a** Bạn làm lễ cho Lira | 8 | 3: Ảo ảnh Skadira: bé gái, dao · 4: Giấc mơ bàn đá, bạn cầm dao · 4: Lira nói: Em nhớ cái bàn |
| **Zeph** Zeph là Lục Sự đầu tiên mở cổng | 11 | 0: Hạt biết nói quá hiểu hệ thống · 2: Nó biết công thức giả kim cấm · 9: Nó sợ khi bạn nghe Terrahn |
| **T9** Seramis hưởng lợi | 10 | 0: Ký hiệu trên đèn là chữ ký Seramis · 5: Sahrem: Ngươi hỏi cùng một câu · 8: Vorth: thần không hỏi giá vì không phải trả |
| **T10** Khế ước là cái lồng | 11 | 2: Naiya: Ta bị giam từ lâu hơn khế ước · 7: Mairo: dòng thêm vào khế ước · 9: Terrahn: giữ ngươi sống bằng cái chết người khác |
| **T11** Bạn viết lời tiên tri; vòng lặp | 12 | 3: Mực thư khô trước khi Lira chết · 5: Dấu tay bạn trong đền cát cũ trăm năm · 8: Giấy thư từ Vườn quả · 9: Valdor: Lại là con · 11: Hàng chục lá thư nhiều vòng |

## 7. Đồng hồ của Lira

| Mùa | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| % mờ nếu không nuôi | 0 | 0 | 0 | 10 | 25 | 25 | 35 | 45 | 50 | 55 | 70 | 80 | 100 |

Bắt đầu mờ ở mùa 3; mỗi mùa người chơi có thể nuôi Lira (Mạch ngọn đèn, Hạt Lửa Rồng, chia Mạch của chính bạn, ...) để hoãn; không nuôi thì mờ hết ở cuối mùa 12.

## 8. Game còn phải xây gì (theo mùa cần)

| Hệ thống | Cần từ mùa | Trạng thái |
|---|---|---|
| `investigation-book` | 0 | chưa có |
| `interact-objects` | 0 | chưa có |
| `seal-glove` | 0 | chưa có |
| `reputation` | 0 | có một phần |
| `teach-lira` | 0 | chưa có |
| `side-stories` | 0 | có một phần |
| `cipher-notebook` | 0 | chưa có |
| `dialogue` | 0 | đã có |
| `quests` | 0 | đã có |
| `recap` | 0 | chưa có |
| `choice-warning` | 0 | có một phần |
| `contracts` | 1 | chưa có |
| `quiet-days` | 1 | có một phần |
| `alchemy-forbidden` | 2 | chưa có |
| `underground-works-counter` | 2 | chưa có |
| `balance-scale` | 3 | chưa có |
| `world-rules` | 3 | chưa có |
| `memory-puzzle` | 4 | chưa có |
| `lira-fade-clock` | 4 | chưa có |
| `gate13-signs` | 4 | chưa có |
| `time-puzzle` | 5 | có một phần |
| `perspective-chapters` | 5 | chưa có |
| `sound-puzzle` | 10 | chưa có |
| `vuc-hu` | 12 | chưa có |

Nối câu đố với hệ thống:

| Câu đố | Cần hệ thống |
|---|---|
| environment | `interact-objects`, `seal-glove` |
| dialogue | `dialogue` |
| investigation | `investigation-book` |
| alchemy | `alchemy-forbidden` |
| balance | `balance-scale` |
| rule | `world-rules` |
| memory | `memory-puzzle` |
| time | `time-puzzle` |
| cipher | `cipher-notebook` |
| sound | `sound-puzzle` |
