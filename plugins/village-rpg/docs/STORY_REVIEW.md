# Review tính nhất quán cốt truyện (2026-12-03)

Đối chiếu bốn nguồn: `STORY_BIBLE.md`, `STORY_SEASONS.md`, dữ liệu game Mùa 0–4 (`ui/content/*.json`) và bộ model chibi đã dựng (`fantasy-character-pipeline/assets/output-game`, builder trong `blender/build_bosses.py`). Phần viết tiếp Mùa 5–12 nằm ở `STORY_S5_S12.md` và đã theo các cách sửa dưới đây.

Mức: **Lớn** là lỗ hổng làm hỏng một cơ chế hoặc một twist. **Vừa** là hai chỗ nói khác nhau. **Nhỏ** là tên gọi, chữ.

## 1. Lỗ hổng trong mạch truyện

| # | Mức | Vấn đề | Cách sửa (đã áp dụng trong bản viết tiếp) |
|---|---|---|---|
| R1 | Lớn | Sổ công trình ngầm đếm n/6, và số đã phá trước Đêm Không Bình Minh quyết định tận thế nặng hay nhẹ. Dữ liệu game đã có 3/6 (xưởng đầm, cỗ máy dưới núi, chuỗi ấn của Kalrath). Dàn ý Mùa 5 và 6 không đặt ba công trình còn lại ở đâu, nên người chơi không thể đạt mức "nhẹ". | Công trình 4 dưới đền cát thứ ba (Mùa 5.1, cái Giếng Giờ). Công trình 5 dưới Thư viện Lọc Hỏa (chương Isolde 5.4, Isolde chọn báo hay giấu). Công trình 6 dưới vườn Lilune (Mùa 6.2). Công trình 5 và 6 là hai công trình "phải đánh đổi để phá" mà dàn ý đã hứa. |
| R2 | Lớn | Dàn ý nói sáu công trình là của Ngón Tay Thứ Mười Ba, nhưng manh mối `lab_ash` trong game gọi chuỗi ấn của Giáo hội là "công trình thứ ba". | Thống nhất: sáu công trình là sáu ống hút Mạch của Giáo hội. Ngón Tay Thứ Mười Ba khắc dấu bàn tay mười ba ngón lên chính các ống đó để đảo chiều chúng trong một đêm. Hai phe dùng chung một hệ thống, nên cả hai đều đúng khi đổ lỗi cho nhau ở Mùa 6. |
| R3 | Lớn | Bible hứa sáu đồng hành Origin. Dàn ý 5–12 không đặt "thần nhỏ bị xóa" và "quỷ nhỏ trốn khỏi Cõi Hư" ở đâu. | Bạn đã chốt (2026-12-03): thêm cả hai. Quỷ nhỏ **Brin** trốn khỏi khế ước của Vorth ở Mùa 8; thần bị xóa **Ovan** là con bù nhìn không tên (gài ở Mùa 6, biết nói ở Mùa 9), cánh diều Mùa 11 đọc ra tên thật, nối sang Cổng thứ Mười Ba. |
| R4 | Vừa | Kết giao với Kalrath trong dàn ý "dẫn bạn tới một thị trấn bỏ hoang ở rìa tro". Game chưa có, STORY_STATUS ghi là còn thiếu. | Chuyển thị trấn sang đầu Mùa 5: **Thị trấn Đồng Hồ Dừng** ở rìa tro, nơi mọi đồng hồ dừng cùng một giờ vì cả thị trấn bị đưa đi làm cống phẩm trong một đêm. Kết giao Kalrath thì cô đưa bạn tới; nếu không, Zahir dẫn đường. Gài trước người rỗng (Mùa 7) và danh sách cống phẩm của Giáo Chủ (T6). |
| R5 | Vừa | Trang 3 nhật ký người lạ: "Cô bé cứ hỏi tôi tại sao". Chưa có lời giải cô bé là ai. | Cô bé là Lira. Kael từng là một trong bốn Thanh Vệ áp giải Lira tới Vườn quả đêm làm lễ. Lira hỏi Kael "tại sao". Kael mất ngủ từ đó, và Giáo hội chọn chính anh làm "kẻ lấy lửa" vì anh đã từng nhìn mà không dừng. Hé lộ ở Mùa 6.4, nối với cảnh nhớ lại ở Mùa 8.2 (Thanh Vệ đứng quanh bàn đá, một người quay mặt đi). |
| R6 | Vừa | Dàn ý 6.2 còn để ngỏ ghi chú "(Lira theo bạn tới? Lira ở làng...)". | Lira ở làng. Isolde tới thung lũng để giữ chân bạn. Cùng lúc Ngón Tay Thứ Mười Ba, do Rook dẫn đường, kéo về làng tìm Lira. Hai tuyến tạo ra cuộc chạy về làng ở 6.3. |
| R7 | Vừa | Kết giao với Sahrem cho "một lần quay lại một quyết định". Cơ chế này đụng luật vòng lặp (Seramis giữ Đồng Hồ của khế ước). | Giới hạn: chỉ quay lại một lựa chọn Thủ Hộ từ Mùa 5 trở đi, dùng một lần. Khi dùng, Seramis nhận ra ở Mùa 12: "Ngươi đã mượn đồng hồ của người khác. Ta thấy dấu ngón tay." Nó thành một manh mối nữa cho T12. |
| R8 | Vừa | Mordhain được tính là "Thủ Hộ" của Mùa 12, nhưng bible B2 nói Đầm lầy Sâu không phải một cổng; mười hai cổng là mười một vùng cộng Cổng Gốc (Thủ Hộ là Seramis). | Giữ nguyên luật: mười hai Thủ Hộ giữ cổng là Veyra tới Aelith cộng Seramis. Mordhain là "kẻ bị giữ", không phải Thủ Hộ, nhưng vẫn gặp bằng ba lựa chọn G/T/K. Tài liệu từ nay gọi là "mười hai cuộc gặp lớn". |
| R9 | Nhỏ | Rook có "em/chị" là người rỗng, chưa chốt. | Chốt là em gái, tên **Ayla**, mười lăm tuổi khi bị rút Mạch. Đổi được nếu bạn muốn. |

## 2. Hai nguồn nói khác nhau

| # | Mức | Chỗ lệch | Sửa |
|---|---|---|---|
| R10 | Vừa | `STORY_STATUS.md` mục "Còn thiếu" ghi "Mùa 3 trở đi chưa viết" và "Sổ công trình ngầm mới 1/6", trong khi bảng phía trên ghi Mùa 3, 4 đã xong và game đã có 3/6. | Đã sửa STORY_STATUS. |
| R11 | Vừa | `story-plan.json` mục `systems` còn ghi `missing` cho những hệ đã có trong game: Sổ điều tra, Găng Ấn, dạy Lira, đồng hồ Mạch của Lira, câu đố ký ức, đếm công trình ngầm, ký hiệu Cổng Mười Ba, cân ba đĩa. | Đã cập nhật trạng thái. |
| R12 | Nhỏ | Dàn ý 6.4 gọi Ilva là "cô", mọi chỗ khác gọi là "bà". | Sửa thành "bà". |
| R13 | Nhỏ | Dàn ý 10.4 còn tên cũ "thầy Mộc". | Sửa thành Elric. |
| R14 | Nhỏ | Bible và dàn ý gọi Seramis là "ông", model là một hình người có cánh, không rõ nam nữ. | Seramis không có giới. Người làng gọi là "ngài"; Giáo hội gọi là "Đức Trọng Tài". Mỗi người nhìn thấy một gương mặt giống người mình tin nhất. |
| R15 | Nhỏ | Artifact "Cốt truyện Làng Ngọn Đèn" còn là bản cũ (Han, Sơ Ilva, Ông Sa, 10 chương thắp lửa), không còn khớp game. | Đã thay bằng bản mới theo "Khế ước mười hai cổng". |

## 3. Đối chiếu Thủ Hộ với model chibi

Mỗi dòng: điều truyện cần, điều model đang có, và cách khớp. Phần lớn chỉ cần viết lại mô tả cho đúng hình; bốn chỗ cần sửa nhỏ trong builder.

| Cuộc gặp | Model hiện có (cao) | Lệch với dàn ý | Cách khớp | Sửa model? |
|---|---|---|---|---|
| Sahrem | Tượng sa thạch 3,2 m, khăn trùm xanh, đai vàng, mắt và ngực có ký tự xanh phát sáng, mười viên đá cát bay quanh eo | Dàn ý tả "một cái đồng hồ cát khổng lồ nối với người" | Mười viên đá là mười giờ còn lại của sa mạc; vòng có chỗ cho mười hai viên, hai giờ đã mất. Ký tự trên ngực là mặt đồng hồ. | Nhỏ: đổi vòng đá thành 12 vị trí, bỏ trống 2 (`range(12)` bỏ hai chỉ số) |
| Lilune | Mộc tinh 2,3 m, da vỏ cây, vương miện cánh hoa hồng, váy lá, tay quấn dây leo, gậy nở hoa | Khớp | Đóa hoa trên đỉnh đầu là bông lớn nhất, nơi cô nở ra. Phấn vàng là những đời người đang ngủ. | Không |
| Mairo | Hải long 2,9 m nhô khỏi mặt nước, vảy xanh ngọc, bụng nhạt, vây phát sáng, sừng ngà, đuôi nằm trên mặt nước | Khớp | Vây phát sáng là thứ tạo gợn sóng khi cô "nói". | Không |
| Vorth | Quỷ béo da tím 2,6 m, sừng xoắn, miệng cười vàng, xích tiền, huy chương, bao tải | Dàn ý tả "người đàn ông lịch thiệp" | Hai dạng: ở vườn là **Ông Chủ Vườn** (thân người lịch thiệp, dùng thân Merchant, đeo huy chương vàng). Khi trả giá xong mới hiện dạng thật. Bao tải chứa giấy khế ước, không chứa vàng; mỗi đồng xu trên xích là một khế ước nhỏ. | Cần thêm: một thân người cho dạng giả |
| Terrahn | Thần mùa 2,7 m có gạc, mặt nạ trắng, áo bốn màu bốn mùa, bốn quả cầu mùa, gậy vòng | Dàn ý tả "hiền, mệt, như nông dân già" | Mặt nạ là mặt nạ Lễ Mùa Giáo hội đeo cho ông. Sau mặt nạ là giọng một ông già. Kết giao thì ông tháo mặt nạ. Quả cầu mùa đông sáng nhất vì thế giới đang tàn. | Nhỏ: một biến thể không mặt nạ cho cảnh kết giao |
| Ossuar | Vua xương 2,65 m, gạc cành sồi có lá, áo choàng xanh rêu, vương miện vàng, mắt lửa xanh, đại kiếm | Dàn ý "ngồi trên ngai" | Ngai bằng rễ sồi. Đại kiếm cắm xuống đất trước ngai, là ranh giới sống chết, ông không rút. | Cần thêm: đạo cụ ngai, clip ngồi |
| Aelith | Sứ giả bay 2,2 m, mặt nạ trắng khe mắt sáng, mũ trùm xanh đậm, hào quang vàng, áo nhiều lớp, gậy vàng gắn tù và, cuộn giấy | Vật phẩm tên "Sáo Aelith" nhưng model cầm tù và | Cuộn giấy là bản gốc Thập Nhị Ngôn. Đổi tên vật phẩm thành **Tù Và Aelith** cho khớp. | Không (đổi tên vật phẩm) |
| Mordhain | Quỷ vương da đỏ 3,3 m, giáp gai đen, sừng lớn, áo choàng cháy, đại kiếm lửa | Dàn ý: "vua xưa mặc áo tối, giọng nhẹ" | Hai dạng: ở Đầm Sâu là **tàn ảnh**, cùng model nhưng phủ vật liệu bóng tối, chỉ thấy viền sừng và vương miện, lửa tắt. Ở Cổng Gốc là thân thật, đúng model: "Thứ ngươi thấy là phần đói của ta." | Nhỏ: vật liệu bóng cho tàn ảnh |
| Seramis | Hình người có cánh 2,5 m, tóc vàng, hào quang, áo trắng, giáo ánh sáng, bay | Builder ghi "placeholder"; truyện cần Trọng Tài giữ Đồng Hồ | Thay giáo bằng **cán cân**, đĩa bên trái luôn nặng hơn. Gương mặt trung tính. | Nên sửa: cán cân thay giáo |

Haldren, Yrenne đã có model; truyện viết tiếp dùng đúng như mô tả hiện tại. Naiya chưa có trong bộ `output-game`, chỉ có bản creature trong character-kit.
