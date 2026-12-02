# Cửa sổ tương tác với NPC: khuôn mẫu chuẩn

Mọi cư dân dùng chung một cửa sổ với cùng một bộ tab. Ai nói gì, ai giao việc gì đều nằm trong dữ liệu, code không biết cư dân nào cụ thể, nên thêm một cư dân hay một nhiệm vụ mới không cần sửa giao diện.

## Các tab

| Tab | Việc | Nguồn dữ liệu | Hiện khi |
|---|---|---|---|
| 💬 Trò chuyện | Đọc, trả lời, chọn; hỏi các chủ đề | `dialogues.json`, `npcs.json` → `topics`, `lines` | luôn (mở sẵn khi có chuyện cốt truyện: dấu ❗) |
| 📋 Nhiệm vụ | Danh sách nhiệm vụ của người này, nộp vật phẩm/vàng, việc nhờ hôm nay | `quests.json` (bước có `giver` hoặc `give`/`to`), `npcs.json` → `requests` | luôn (dấu ❗ khi có nhiệm vụ đang chờ) |
| 🛒 Mua bán, 🔁 Đổi đồ, ⚔️ Dạy kỹ năng, ⚒ Nâng cấp | Dịch vụ riêng | `shops.json`, `combat.json`, … | khi cư dân có dịch vụ đó |
| 🎁 Tặng quà | Tăng thân thiết | `npcs.json` → `loves`/`likes` | luôn |

Đầu cửa sổ: chân dung (đổi nét mặt theo lời đang nói), tên, nghề, số tim, và hai dòng trạng thái (đã tặng quà chưa, còn việc nhờ không).

## Một nhiệm vụ trông thế nào (mọi nhiệm vụ như nhau)

Mỗi bước trong `quests.json` thuộc đúng một loại, suy ra từ `check`. Loại quyết định biểu tượng và cách người chơi hoàn thành:

| Loại | `check` | Người chơi làm gì | Trong tab Nhiệm vụ |
|---|---|---|---|
| 💬 Trò chuyện | `flag` (hoặc `talk`) | Trả lời trong hội thoại; câu trả lời đặt cờ | Nhãn "❗ có chuyện cần nói", chuyển sang tab Trò chuyện |
| 📦 Nộp | `give` + `to` + `n` | Đưa vật phẩm hoặc `"gold"` cho người đó | Nút Nộp n … (tắt cho tới khi đủ) |
| ⚔️ Chiến đấu | `defeat` + `n` | Hạ quái hoặc boss ngoài thế giới | Tên vùng, tiến độ n/N; đánh dấu trên bản đồ nhỏ |
| 📍 Đến nơi | `visit` | Đi tới địa điểm | Tên nơi; đánh dấu trên bản đồ nhỏ |
| 🎒 Thu thập | `have` + `n` | Có đủ vật phẩm | Tiến độ n/N |
| 🔥 Lớp ấn | `beacon` | Bước chờ câu chuyện mở tới một lớp ấn | Không còn góp đồ: lớp ấn mở khi chương xong (`opens`) |
| 🛡 Trang bị | `equip` | Mặc đồ | |

Mỗi bước có thể có `giver` (người giao: nó nằm trong tab của người đó), `reward` (vàng, vật phẩm, trang nhật ký, hiện ngay trong danh sách). Bước `give` luôn nằm trong tab của người nhận (`to`).

Trạng thái: đang làm (nổi bật), sắp tới (mờ, các bước sau của cùng chương thuộc người đó), xong. Nhiệm vụ của chương cũ chỉ đếm ("Đã hoàn thành n nhiệm vụ").

## Hội thoại: các thành phần

- Node: lời cư dân (`text`), nét mặt (`mood`: `normal|smile|angry|sad`), `variants` (đổi lời theo cờ), các câu trả lời.
- Câu trả lời (`choices`): `next` (sang node khác), `end` (xong hẳn), `leave` (đóng, mở lại được), `set` (đặt cờ), `requires` (điều kiện hiện được), `cost` (trả vàng/vật phẩm: hiện ngay trên nút, tắt nếu thiếu), `reward`, `points`.
- Nộp trong hội thoại: một câu trả lời có `cost` chính là hành động nộp (ví dụ trả vàng để mua tin). Nộp như một nhiệm vụ thì dùng bước `give`.
- Chiến đấu: là một bước `defeat`, diễn ra ngoài thế giới. Hội thoại giao việc (`at` đúng bước đó) và kể bối cảnh; tab Nhiệm vụ chỉ đường.
- Chủ đề (`topics`): câu hỏi tự do, mở dần theo số tim.

## Hoạt ảnh trò chuyện

| Hiệu ứng | Chi tiết |
|---|---|
| Chữ hiện dần | Lời cư dân gõ từng chữ (`TYPE_SPEED` chữ/giây); bấm vào lời để hiện hết ngay |
| Chờ trả lời | Các câu trả lời chỉ hiện khi lời đã hiện hết |
| Bong bóng hiện | Mỗi tin nhắn trượt nhẹ vào |
| Câu trả lời lần lượt | Từng nút hiện cách nhau 70 ms |
| Chân dung | Nhún nhẹ khi đang nói; đổi nét mặt theo `mood` của node |
| Giảm chuyển động | Tắt hết khi hệ thống đặt "reduce motion" (và trong test) |

Mã nguồn: `farm/talkAnim.tsx` (hiệu ứng), `farm/Conversation.tsx` (tab Trò chuyện), `farm/QuestPane.tsx` (tab Nhiệm vụ), `sim/quests.ts` (danh sách nhiệm vụ), `sim/dialogue.ts` (hội thoại).

## Thêm một thứ mới

| Muốn | Làm |
|---|---|
| Cư dân giao nhiệm vụ đánh quái | Thêm bước `defeat` có `giver: "@npc.x"` trong chương |
| Cư dân nhận vật phẩm/vàng | Thêm bước `give` (`to`) |
| Cư dân kể chuyện, cho chọn | Thêm hội thoại có `at` đúng bước, bước dùng `check: { flag }` |
| Kết quả của lựa chọn lần sau | Hội thoại khác có `when: { flag, is }`, hoặc `variants` |
| Loại nhiệm vụ mới | Thêm vào `kindOf` (`sim/quests.ts`), một biểu tượng và nhãn |

`npm run story-map` sinh `docs/STORY_MAP.md`: toàn bộ chương, bước, hội thoại, nhánh, cờ để review.
