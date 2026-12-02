# Viết và sửa cốt truyện

Cốt truyện là **dữ liệu**, tách khỏi code và khỏi nội dung game. Muốn đổi hướng phát triển, sửa các file dưới đây; test sẽ báo ngay nếu có chỗ gãy.

| File | Việc |
|---|---|
| `ui/content/story.json` | Bảng `refs` (câu chuyện gọi tên gì trong game), bảng `lore` (tên riêng của truyện), các trang nhật ký, ngày đầu tiên |
| `ui/content/quests.json` | Các chương và bước |
| `ui/content/dialogues.json` | Hội thoại với cư dân, có lựa chọn |
| `ui/content/npcs.json` | Lời thoại thường (`lines`), chủ đề trò chuyện (`topics`) |

## 1. Truyện không biết id, chỉ biết tên gọi

Trong `quests.json`, `dialogues.json`, `story.json`, `npcs.json` **không ghi id của quái, cư dân, địa điểm**. Ghi tên gọi:

- Trong `check` và `npc`: `"@boss.forest"`, `"@place.swamp"`, `"@npc.guard"`, `"@stage.dawn"`.
- Trong văn bản: `{boss.forest}`, `{npc.keeper}`, `{place.ash}`, `{region.swamp}`, `{lore.dark}`.

`story.json` → `refs` nói tên gọi đó là cái gì: `"boss.forest": "ember_eater"`. Đổi quái, đổi người, dời địa điểm, đổi giai đoạn ngọn đèn: **sửa một dòng trong `refs`**, mọi chương, trang, lời thoại đi theo (tên hiển thị lấy từ game). `lore` là tên riêng của truyện (`{lore.predecessor}`, `{lore.dark}`): đổi tên hay đổi bối cảnh cũng chỉ một chỗ.

Tiền tố: `npc` (cư dân), `boss`/`mob` (quái), `place` (địa điểm trong `world.json` → `landmarks`, hoặc `camp`), `region` (vùng), `item` (vật phẩm), `stage` (giai đoạn ngọn đèn, số), `lore`.

Tên không có trong `refs`, hoặc trỏ tới thứ không tồn tại: game từ chối nạp và báo đúng chỗ.

## 2. Chương

```json
{ "id": "swamp", "requires": ["bridge"], "title": "...", "intro": "...", "outro": "...",
  "reward": { "gold": 400 }, "steps": [ { "id": "hermit", "text": "...", "check": { "flag": "swamp_hermit" }, "reward": {} } ] }
```

- **`id`** là tên của chương (không dùng số). Số chương hiển thị lấy theo vị trí trong danh sách, nên thêm/chuyển chương tự đánh số lại.
- **`requires`**: các chương phải xong trước. Chương đầu tiên trong danh sách mà đã đủ điều kiện sẽ được chơi tiếp. Nhiều chương có cùng `requires` là các nhánh song song (chơi theo thứ tự danh sách, mỗi lần một chương).
- Save lưu `done` (id chương đã xong) và `cur` (id chương đang chơi): **chèn hoặc đổi chỗ chương không làm mất tiến độ**. Chương mới thêm vào sẽ xuất hiện khi đủ `requires`.
- Chỉ nên đổi `STORY_REV` (`sim/story.ts`) khi viết lại cả truyện và muốn mọi save chơi lại từ đầu.

**Loại kiểm tra (`check`)**: `tutorialDone`, `beacon` (đạt giai đoạn), `talk` (nói chuyện), `equip`, `defeat` (+`n`), `visit` (đến nơi), `have` (+`n`), và **`flag`** (một lựa chọn trong hội thoại đã đặt cờ). Mỗi bước đúng một loại.

## 3. Hội thoại và lựa chọn

Một cuộc hội thoại là đồ thị các node. Mỗi node: lời cư dân (`text`, có thể đổi theo `variants`) và các câu trả lời (`choices`).

```json
{ "id": "keeper_secret", "npc": "@npc.keeper", "at": "union/ilva", "start": "hello",
  "nodes": { "hello": { "text": "...", "choices": [
      { "text": "Tôi nghe.", "next": "confess" },
      { "text": "Chưa phải lúc.", "leave": true } ] },
    "confess": { "text": "...", "choices": [
      { "text": "Cả làng sẽ cùng giữ.", "set": { "ilva_truth": "shared" }, "points": 4, "end": true } ] } } }
```

Câu trả lời có thể: `next` (sang node khác), `end` (kết thúc hẳn, không mời lại), `leave` (đóng lại, mở lại được), `set` (đặt cờ), `requires` (điều kiện), `cost` (trả vàng/vật phẩm), `reward` (vàng, vật phẩm, trang nhật ký), `points` (thân thiết).

- **Gắn vào cốt truyện**: `at: "<chương>/<bước>"`: chỉ mở khi truyện đang ở bước đó. Bước đó dùng `check: { "flag": ... }` và chờ một câu trả lời đặt cờ ấy.
- **Rẽ nhánh**: cùng một cờ có thể có giá trị khác nhau (`"shared"` / `"secret"`). Hội thoại, `variants` của lời thoại, và hội thoại không có `at` nhưng có `when: { "flag": ..., "is": ... }` có thể phản ứng theo cờ (ví dụ `baker_gift`).
- Cờ do hội thoại đặt nằm trong `story.flags`; hội thoại xong lưu `done:<id>`.
- Cư dân có hội thoại cốt truyện thì cửa sổ mở thẳng tab 💬 Trò chuyện, tab có dấu ❗.

## 4. Lời thoại thường và chủ đề

- `npcs.json` → `lines`: khóa là số tim (`"0"`, `"3"`, `"6"`) hoặc `from:<id chương>` (từ khi chương đó bắt đầu, câu của chương mới nhất trong truyện được thêm vào kho câu).
- `topics`: câu hỏi người chơi có thể bấm để trò chuyện (`ask`, `say`, `minHearts`).

## 5. Việc cần làm khi hướng phát triển đổi

| Muốn | Làm |
|---|---|
| Đổi boss / người / nơi của một chương | Sửa `refs` |
| Thêm chương | Thêm vào `quests.json` (id mới, `requires`), thêm trang/hội thoại nếu cần |
| Đổi thứ tự hoặc cho chơi song song | Sửa `requires` và vị trí trong danh sách |
| Thêm lựa chọn | Thêm node/`choices` trong `dialogues.json`, `set` cờ, dùng cờ ở bước hoặc `variants` |
| Thay cả câu chuyện | Thay `quests.json`, `dialogues.json`, `story.json` (pages, `refs`, `lore`), `lines` kiểu `from:`; tăng `STORY_REV` |

Test (`sim/modules.test.ts`) chạy toàn bộ cốt truyện từ chương đầu tới chương cuối bằng cách chơi từng bước và từng cuộc hội thoại, kiểm tra mọi trang nhật ký đều có đường nhận, mọi cờ có câu trả lời đặt, mọi văn bản đã thay hết `{...}`/`@...`, và save cũ tìm đúng chương theo id.
