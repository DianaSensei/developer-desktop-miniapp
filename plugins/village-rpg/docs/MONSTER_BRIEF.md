# Danh sách quái và boss: việc giao cho agent làm mô hình

Sinh từ `ui/content/combat.json` và `docs/STORY_SEASONS.md`. Mục đích: một agent khác làm mô hình 3D cho toàn bộ quái, boss và Thủ Hộ.

## 1. Quái và boss đã có trong game (24 loại)

Cột "Mô hình" cho biết game đang vẽ gì. "THIẾU" là chưa có hình riêng. "mượn" là đang dùng hình của quái khác. Chỉ số: máu/công/thủ.

| id | Tên | Boss | HP/ATK/DEF | sprite | Mô hình | Kiểu đòn | Vai trò trong truyện | Vùng xuất hiện | Rơi |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `slime` | Chất nhờn bóng |  | 14/5/0 | `slime` | có (dựng bằng code) | pounce, swing |  | `meadow-slimes` x29-38 y1-24 tối đa 6; `wilds-south-slimes` x29-38 y26-39 tối đa 5; `valley-slimes` x48-69 y173-213 tối đa 5 | res:slime_gel, res:herb, gear:wood_sword |
| `wolf` | Sói bóng |  | 30/9/1 | `wolf` | có (dựng bằng code) | pounce, swing |  | `south-wolves` x32-38 y14-24 tối đa 2; `deep-wolves` x40-46 y1-24 tối đa 3; `wilds-south-wolves` x29-38 y26-39 tối đa 2; `deep-far-wolves` x48-60 y1-39 tối đa 4; `valley-wolves` x48-69 y173-213 tối đa 3 | res:wolf_pelt, res:wolf_fang, food:heal_potion, gear:bone_dagger |
| `wraith` | Bóng ma đèn tắt |  | 40/11/2 | `wraith` | có (KayKit) | bolt, swing, volley | Mùa 0: bóng tối đêm đầu; bóng ma đầm | `night-wraiths` x29-46 y1-24 tối đa 4; `deep-night-wraiths` x47-60 y1-39 tối đa 3; `swamp-wraiths` x29-69 y41-70 tối đa 4; `marsh-wraiths` x73-94 y173-213 tối đa 4 | res:shadow_essence, res:slime_gel, gear:shadow_cloak |
| `ember_eater` | Kẻ Nuốt Lửa | **boss** | 320/15/3 | `ember_eater` | có (dựng bằng code) | charge, slam, swing, volley |  | `ember-lair` x43-44 y11-13 tối đa 1 | res:ember_core, res:shadow_essence, gear:moon_blade, gear:ember_charm |
| `bog_slime` | Chất nhờn đầm |  | 22/8/0 | `slime` | có (dựng bằng code) | bolt, swing |  | `swamp-slimes` x29-69 y41-70 tối đa 8; `marsh-slimes` x73-94 y173-213 tối đa 8 | res:slime_gel, res:herb, food:herb_tea |
| `rock_slime` | Chất nhờn đá |  | 38/10/4 | `slime` | có (dựng bằng code) | slam, swing |  | `crag-slimes` x62-94 y1-38 tối đa 6 | res:stone, res:iron_ore, res:slime_gel |
| `frost_wolf` | Sói tuyết |  | 52/13/2 | `wolf` | có (dựng bằng code) | charge, pounce, swing | Mùa 4: tràn Đồng Tro nếu giết Kalrath | `crag-wolves` x62-94 y1-38 tối đa 5; `ash-frost` x72-94 y41-70 tối đa 4 khi `{"flag": "kalrath_end", "is": "kill"}` | res:wolf_pelt, res:wolf_fang, mat:iron_bar, gear:bone_dagger |
| `ember_wolf` | Sói than hồng |  | 70/17/4 | `wolf` | có (dựng bằng code) | charge, pounce, swing | Mùa 4: tràn Đồng Tro nếu tha Kalrath | `ash-wolves` x72-94 y41-70 tối đa 5; `desert-wolves` x48-93 y148-168 tối đa 5; `ash-burn` x72-94 y41-70 tối đa 3 khi `{"flag": "kalrath_end", "is": "spare"}` | res:wolf_pelt, res:wolf_fang, res:ember_core, mat:iron_bar |
| `bog_matron` | Mẹ Đầm | **boss** | 520/16/3 | `ember_eater` | có (dựng bằng code) — mượn `ember_eater` | slam, summon, swing, volley |  | `swamp-matron` x60-64 y64-67 tối đa 1 | res:shadow_essence, food:heal_potion, gear:herb_amulet, gear:shadow_cloak |
| `bat` | Dơi đêm |  | 14/6/0 | `bat` | có (dựng bằng code) | charge, swing |  | `swamp-bats` x29-69 y41-70 tối đa 5; `deep-bats` x48-60 y1-39 tối đa 3 | res:slime_gel, res:shadow_essence, res:herb |
| `bone_archer` | Xương cung thủ |  | 34/10/1 | `skeleton` | có (KayKit) | bolt, swing, volley |  | `crag-archers` x62-94 y1-38 tối đa 3; `ash-archers` x72-94 y41-70 tối đa 4; `desert-bones` x48-93 y148-168 tối đa 4 | res:bone, res:iron_ore, mat:plank |
| `bone_knight` | Hiệp sĩ xương |  | 80/13/6 | `knight` | có (KayKit) | charge, slam, swing |  | `ash-knights` x72-94 y41-70 tối đa 2 | res:bone, mat:iron_bar, gear:iron_sword, gear:iron_armor |
| `golem` | Tượng đá |  | 140/16/8 | `golem` | có (dựng bằng code) | bolt, slam, swing | Mùa 3: đổ xuống sườn núi nếu giết Ordun | `crag-golems` x62-94 y1-38 tối đa 2; `desert-golems` x50-92 y150-168 tối đa 3; `crag-quake` x62-94 y2-38 tối đa 3 khi `{"flag": "ordun_end", "is": "kill"}` | res:stone, res:iron_ore, res:ember_core, gear:thorn_mail |
| `alpha_wolf` | Sói đầu đàn | **boss** | 420/17/4 | `alpha_wolf` | có (dựng bằng code) | charge, pounce, summon, swing |  | `boss-alpha` x50-56 y20-26 tối đa 1 | res:wolf_pelt, res:wolf_fang, gear:bone_dagger, gear:wolf_coat |
| `crag_titan` | Cự thạch | **boss** | 700/20/7 | `titan` | có (dựng bằng code) | charge, slam, summon, swing, volley |  | `boss-titan` x84-90 y6-12 tối đa 1 | res:iron_ore, mat:iron_bar, res:ember_core, gear:war_hammer |
| `cinder_lord` | Chúa Tàn Tro | **boss** | 780/22/6 | `cinder_lord` | có (dựng bằng code) | slam, summon, swing, volley |  | `boss-cinder` x86-90 y60-64 tối đa 1 | res:ember_core, res:shadow_essence, gear:moon_blade, gear:ember_charm |
| `bone_king` | Vua Xương | **boss** | 1100/26/9 | `knight` | có (KayKit) — mượn `knight` | charge, slam, summon, swing |  | `boss-bone-king` x48-52 y194-198 tối đa 1 | res:bone_crest, res:bone, mat:iron_bar, gear:iron_armor |
| `frost_queen` | Nữ Hoàng Băng | **boss** | 950/24/6 | `wraith` | có (KayKit) — mượn `wraith` | bolt, slam, summon, swing, volley |  | `boss-frost-queen` x88-92 y28-32 tối đa 1 | res:frost_shard, res:shadow_essence, res:wolf_pelt, gear:wolf_coat |
| `slime_king` | Vua Nhầy | **boss** | 1500/22/4 | `slime` | có (dựng bằng code) — mượn `slime` | slam, summon, swing, volley |  | `boss-slime-king` x62-66 y44-48 tối đa 1 | res:slime_core, res:slime_gel, res:herb, gear:herb_amulet |
| `ember_drake` | Rồng Tro | **boss** | 1700/30/8 | `ember_eater` | có (dựng bằng code) — mượn `ember_eater` | charge, slam, summon, swing, volley |  | `boss-drake` x90-94 y44-48 tối đa 1 | res:drake_scale, res:ember_core, res:shadow_essence, gear:moon_blade |
| `enforcer` | Thanh Vệ |  | 90/14/7 | `knight` | có (KayKit) — mượn khung xương `knight`, cần lính giáp người | charge, slam, swing | Mùa 1 (chase Rook, tuần tra, bảo vệ Veyra); tuần tra rừng sâu | `deep-patrol` x48-60 y20-36 tối đa 3 khi `{"notFaction": "gh"}`; `chase-patrol` x43-52 y14-30 tối đa 3 khi `{"flag": "chase_active", "is": "yes"}` | mat:iron_bar, gear:iron_sword |
| `hybrid` | Người lai mất kiểm soát |  | 55/11/1 | `hybrid` | THIẾU: đang rơi về slime | pounce, swing | Mùa 2: bầy lai tấn công làng ban đêm | `hybrid-raid` x29-38 y2-24 tối đa 4 | res:wolf_pelt, res:wolf_fang, food:heal_potion, gear:bone_dagger |
| `void_shade` | Bóng Hư |  | 40/11/2 | `void_shade` | THIẾU: đang rơi về slime | bolt, swing, volley | Mùa 1 & 2: hậu quả khi giết Veyra / Naiya (Vùng Hư) | `void-forest` x41-59 y1-38 tối đa 4 khi `{"flag": "veyra_end", "is": "kill"}`; `void-swamp` x29-69 y41-70 tối đa 4 khi `{"flag": "naiya_end", "is": "kill"}` | res:shadow_essence, res:slime_gel, gear:shadow_cloak |
| `grey_guard` | Lính áo xám |  | 85/14/7 | `knight` | có (KayKit) — mượn khung xương `knight`, cần người áo xám | charge, slam, swing | Mùa 3: canh núi nếu để cỗ máy chạy | `crag-grey` x62-80 y10-30 tối đa 3 khi `{"flag": "machine_choice", "is": "on"}` | mat:iron_bar, res:bone |

Nơi nối mô hình: `ui/game/monsters3d.ts` (`PLANS`, dựng bằng code), `ui/game/kayChars.ts` (`SKELETONS`, KayKit), `ui/game/renderer.ts` (đổi tên sprite thành mô hình). Quái trỏ tới mô hình bằng trường `sprite` trong `combat.json`; không có `sprite` thì dùng chính `id`.

Clip hoạt ảnh code gọi: `idle`, `walk`/`chase`, đòn theo `type` (`swing`, `slam`, `bolt`, `volley`, `summon`, `charge`, `pounce`), `stagger`, `dead`. Quái có cờ `night` chỉ xuất hiện ban đêm.

## 2. Thủ Hộ (guardian): gặp bằng hội thoại ba lựa chọn Giết / Tha / Kết giao

Hiện cả bốn Thủ Hộ chỉ nói chuyện (chưa đánh được). Nhân vật dùng tạm thân người, cần mô hình riêng. Ghi chú: các boss `bog_matron`, `crag_titan`, `ember_drake` trong bảng trên là quái thật để đánh tùy chọn, không phải Thủ Hộ.

| Mùa | Thủ Hộ (id) | Trạng thái | Mô tả cần vẽ | Cỡ | Vật phẩm rơi nếu giết |
| --- | --- | --- | --- | --- | --- |
| 1 | Veyra (`veyra`) | Đã viết | Xà thần: con rắn khổng lồ quấn quanh cả khu rừng, thân là các cột đá cổ, vảy là rễ cây; đầu đặt xuống đất; mắt vàng | rất lớn | Nanh Veyra |
| 2 | Naiya (`naiya`) | Đã viết | Mẫu Thủy: người đàn bà khổng lồ nằm nửa chìm trong vũng nước, da xanh xám, tóc là rong rêu; mắt đục | rất lớn | Áo Nước Mẹ |
| 3 | Ordun (`ordun`) | Đã viết | Cự thạch: tảng đá cao bằng nhà, khắc hình người ngồi, bị xích đá nối xuống cỗ máy; mắt vàng | rất lớn | Búa Ordun |
| 4 | Kalrath (`kalrath`) | Đã viết | Rồng-người đỏ than, nằm quanh ngọn lửa đầu tiên, chuỗi ấn của Giáo hội quanh cổ | rất lớn | Vảy Kalrath |
| 5 | Sahrem | Có kịch bản (`STORY_S5_S12.md`) | Thần Cát (thời gian): sa mạc cát đỏ, đồng hồ cát vỡ | lớn | Đồng Hồ Cát Vỡ |
| 6 | Lilune | Có kịch bản (`STORY_S5_S12.md`) | Hoa thần (sinh sôi): hoa là đời người; thung lũng xanh | lớn | Vòng Lilune |
| 7 | Mairo | Có kịch bản (`STORY_S5_S12.md`) | Hải long (gương): hồ phản chiếu | rất lớn | Ngọc Mairo |
| 8 | Vorth | Có kịch bản (`STORY_S5_S12.md`) | Quỷ Tham (cái giá): vườn quả cấm | lớn | Giáp Tham |
| 9 | Terrahn | Có kịch bản (`STORY_S5_S12.md`) | Thần Mùa: cánh đồng xa, cối đá | lớn | Liềm Terrahn |
| 10 | Ossuar | Có kịch bản (`STORY_S5_S12.md`) | Vua Xương ngồi trên ngai, nói chậm; rừng sồi | lớn | Mão Xương |
| 11 | Aelith | Có kịch bản (`STORY_S5_S12.md`) | Sứ giả gió, ẻo lả, nói như đọc thơ; giữ bản gốc lời tiên tri | trung | Sáo Aelith |
| 12 | Mordhain | Có kịch bản (`STORY_S5_S12.md`) | Quỷ Vương: vua xưa mặc áo tối, giọng nhẹ; thân thật bị phong dưới Cổng Gốc | lớn | Vương miện tro |

Nhân vật phản diện và thử thách cuối (cần mô hình, đánh theo ba mặt ở mùa 12): **Seramis** (Thần Trọng Tài, cao, đẹp, giọng như một người vừa phải), **Giáo Chủ Haldren** (boss ngắn tùy chọn ở mùa 11, hiền từ), **Yrenne** (quỷ Đói, nhắc tới ở mùa 7/8), **Kael** (Kẻ Đồ Tể ở mùa 6: tình huống cứu hoặc giết, cầm dao, run).

## 3. Quái và nhóm địch có tên trong kế hoạch nhưng chưa có trong game

| Mùa | Địch | Ghi chú |
| --- | --- | --- |
| 0 | Bóng tối ngoài rìa làng (đêm đầu) | đang dùng `wraith` |
| 5 | Quái sa mạc; bão cát (hộ tống) | cần quái sa mạc: bọ cát, rắn cát, thây ướp, bóng cát |
| 6 | Đêm Không Bình Minh (trận lớn), Hội kín tấn công làng | nhiều đợt, cần quái Vùng Hư và người |
| 7 | Vùng Hư phản chiếu dấu vết G/T/K; Thanh Vệ nhà an dưỡng | bóng của Thủ Hộ đã giết/tha/kết giao |
| 8 | Không bắt buộc đánh: dụ dỗ và bẫy | Vorth, quả cấm, dân vườn bị ràng khế ước |
| 9 | Nhiều đợt Vùng Hư (đêm lớn nhất) | |
| 10 | Vùng Hư nặng nhất (luật không ánh sáng), sứ xương | sứ xương đưa thư của Ossuar |
| 11 | Thanh Vệ truy đuổi | |
| 12 | Trận cuối theo ba mặt; Mordhain thân thật; tàn ảnh | |
| mọi mùa | "Bóng Thủ Hộ giả": bóng của một Thủ Hộ đã tha/giết/kết giao | phản ứng theo cách bạn đã đối xử |

Hội Gãy Xích (Ngón Tay Thứ Mười Ba): người áo xám, vạch dấu bàn tay mười ba ngón; hiện có dưới tên `grey_guard`.

## 4. Quy cách cho mô hình mới

- Định dạng GLB, khối thấp poly cho khớp KayKit (`ui/game/kay/*.glb`).
- Quái người: dùng chung bộ xương và clip của KayKit (`anim.glb`) để tái dùng hoạt ảnh; có chỗ cầm đồ hai tay.
- Thú, rắn, rồng, khổng lồ: bộ clip riêng (đứng, đi, nói/gầm, từng kiểu đòn trong mục 1, đau, chết).
- Kích thước: người cao khoảng 2,3 đơn vị trong file, game thu 0,7. Thủ Hộ 1,5 đến 3 lần người.
- Mỗi quái nên có bản "flash" đổi màu (code đổi vật liệu sang trắng/đỏ khi trúng đòn hoặc báo đòn), nên giữ vật liệu tách theo bộ phận.
