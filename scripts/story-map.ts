/**
 * Writes plugins/village-rpg/docs/STORY_MAP.md from the game's content: every chapter and step, every conversation with
 * its branches, the flags that link them, the endings, the journal pages. Run: npm run story-map
 * (The file is generated: edit the content in plugins/village-rpg/ui/content, then run this again.)
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONTENT as C } from '../plugins/village-rpg/ui/sim/content';
import { KIND_ICON, KIND_LABEL, kindOf } from '../plugins/village-rpg/ui/sim/quests';

const npc = (id: string) => C.residentById.get(id)?.name ?? id;
const mon = (id: string) => C.combat.monsters[id]?.name ?? id;
const place = (id: string) => (id === 'camp' ? 'Trại cũ' : (C.world.landmarks.find((l) => l.id === id)?.name ?? id));
const item = (k: string) => (k === 'gold' ? 'vàng' : (C.goods.get(k)?.name ?? k));
const reward = (r?: { gold?: number; items?: Record<string, number>; page?: string }) =>
  r ? [r.gold ? `${r.gold} vàng` : '', ...Object.entries(r.items ?? {}).map(([k, n]) => `${n} ${item(k)}`), r.page ? `📜 ${C.pages.get(r.page)?.title ?? r.page}` : ''].filter(Boolean).join(', ') : '';
const checkText = (s: (typeof C.chapters)[number]['steps'][number]) => {
  const c = s.check;
  if (c.give) return `nộp ${c.n ?? 1} ${item(c.give)} cho ${npc(c.to!)}`;
  if (c.defeat) return `hạ ${mon(c.defeat)}${(c.n ?? 1) > 1 ? ` ×${c.n}` : ''}`;
  if (c.visit) return `đến ${place(c.visit)}`;
  if (c.talk) return `nói chuyện với ${npc(c.talk)}`;
  if (c.flag) return `chờ lựa chọn "${c.flag}" trong hội thoại`;
  if (c.beacon !== undefined) return `thắp ngọn đèn giai đoạn ${c.beacon}: ${C.beacon.stages[c.beacon - 1]?.name}`;
  if (c.have) return `có ${c.n ?? 1} ${item(c.have)}`;
  if (c.equip) return `mặc trang bị (${c.equip})`;
  return 'hoàn thành ngày đầu tiên';
};
const one = (s: string) => s.replace(/\s+/g, ' ').trim();
const out: string[] = [];
const w = (s = '') => out.push(s);

w('# Bản đồ cốt truyện');
w();
w('> File này được sinh tự động từ nội dung game (`npm run story-map`). Muốn đổi, sửa nội dung trong `plugins/village-rpg/ui/content` rồi chạy lại.');
w();
w('## 1. Tổng quan');
w();
w(`- ${C.chapters.length} chương, ${C.chapters.reduce((a, c) => a + c.steps.length, 0)} bước, ${C.pages.size} trang nhật ký, ${C.dialogues.length} cuộc hội thoại.`);
w('- Thứ tự chương (mũi tên = phải xong trước): ' + C.chapters.map((c) => (c.requires?.length ? `${c.requires.join(' + ')} → **${c.id}**` : `**${c.id}**`)).join('; ') + '.');
w();
w('## 2. Các chương và bước');
C.chapters.forEach((ch, i) => {
  w();
  w(`### Chương ${i + 1} · ${ch.title}  \`${ch.id}\``);
  if (ch.requires?.length) w(`Cần xong trước: ${ch.requires.map((r) => `\`${r}\``).join(', ')}`);
  w();
  w(`> **Mở đầu:** ${one(ch.intro)}`);
  w();
  w('| # | Loại | Bước | Người giao | Điều kiện hoàn thành | Thưởng |');
  w('|---|---|---|---|---|---|');
  ch.steps.forEach((s, j) => w(`| ${j + 1} | ${KIND_ICON[kindOf(s)]} ${KIND_LABEL[kindOf(s)]} | ${one(s.text)} | ${s.giver ? npc(s.giver) : '·'} | ${checkText(s)} | ${reward(s.reward) || '·'} |`));
  w();
  w(`**Kết chương:** ${one(ch.outro)}`);
  w();
  w(`**Thưởng chương:** ${reward(ch.reward) || '·'}`);
});

w();
w('## 3. Hội thoại và rẽ nhánh');
const setters = new Map<string, string[]>();
for (const d of C.dialogues) for (const n of Object.values(d.nodes)) for (const c of n.choices) for (const [k, v] of Object.entries(c.set ?? {})) { const tag = `${d.id}=${v}`; if (!(setters.get(k) ?? []).includes(tag)) setters.set(k, [...(setters.get(k) ?? []), tag]); }
for (const d of C.dialogues) {
  w();
  w(`### \`${d.id}\` · ${npc(d.npc)}`);
  w(d.at ? `Mở khi truyện ở bước \`${d.at}\`.` : `Mở khi: ${JSON.stringify(d.when)} (không gắn với bước nào).`);
  w();
  for (const [nid, n] of Object.entries(d.nodes)) {
    w(`**[${nid}]${nid === d.start ? ' (bắt đầu)' : ''}**${n.mood ? ` _(${n.mood})_` : ''} ${npc(d.npc)}: “${one(n.text)}”`);
    for (const v of n.variants ?? []) w(`  - nếu \`${JSON.stringify(v.if)}\`: “${one(v.text)}”`);
    n.choices.forEach((c, i) => {
      const eff = [
        c.set ? `đặt ${Object.entries(c.set).map(([k, v]) => `\`${k}=${v}\``).join(', ')}` : '',
        c.points ? `+${c.points} thân thiết` : '',
        c.cost ? `trả ${reward(c.cost)}` : '',
        c.reward ? `thưởng ${reward(c.reward)}` : '',
        c.requires ? `cần ${JSON.stringify(c.requires)}` : '',
      ].filter(Boolean).join('; ');
      const go = c.end ? '⏹ kết thúc' : c.leave ? '↩ đóng, mở lại được' : `→ [${c.next}]`;
      w(`  ${i + 1}. “${one(c.text)}” ${go}${eff ? ` _(${eff})_` : ''}`);
    });
    w();
  }
}

w('## 4. Các cờ (lựa chọn) và nơi chúng được dùng');
w();
w('| Cờ | Được đặt bởi (hội thoại=giá trị) | Dùng ở |');
w('|---|---|---|');
const uses = (flag: string) => {
  const u: string[] = [];
  for (const ch of C.chapters) for (const s of ch.steps) if (s.check.flag === flag) u.push(`bước ${ch.id}/${s.id}`);
  for (const d of C.dialogues) {
    if (d.when?.flag === flag || d.when?.notFlag === flag) u.push(`mở hội thoại ${d.id}`);
    for (const [nid, n] of Object.entries(d.nodes)) {
      for (const v of n.variants ?? []) if (v.if.flag === flag) u.push(`lời thoại ${d.id}[${nid}]`);
      n.choices.forEach((c) => (c.requires?.flag === flag ? u.push(`câu trả lời trong ${d.id}[${nid}]`) : null));
    }
  }
  return u;
};
for (const [flag, by] of setters) w(`| \`${flag}\` | ${by.join(', ')} | ${uses(flag).join('; ') || '**chưa dùng ở đâu** (chỉ để ghi nhận)'} |`);

w();
w('## 5. Hệ quả của các lựa chọn');
w();
const unused = [...setters.keys()].filter((f) => !uses(f).length && !C.chapters.some((c) => c.steps.some((s) => s.check.flag === f)));
w(unused.length ? `Cờ đặt ra nhưng chưa có hệ quả nào trong truyện: ${unused.map((f) => `\`${f}\``).join(', ')}. Đây là chỗ có thể mở rộng thêm nhánh.` : 'Mọi cờ đều có hệ quả.');

w();
w('## 6. Trang nhật ký');
w();
const pageSource = new Map<string, string>([[C.tutorialReward.page, 'phần thưởng ngày đầu tiên']]);
C.beacon.stages.forEach((b, i) => b.unlocks.pages.forEach((p) => pageSource.set(p, `ngọn đèn giai đoạn ${i + 1}`)));
for (const ch of C.chapters) for (const s of ch.steps) if (s.reward?.page) pageSource.set(s.reward.page, `${ch.id}/${s.id}`);
for (const d of C.dialogues) for (const n of Object.values(d.nodes)) for (const c of n.choices) if (c.reward?.page) pageSource.set(c.reward.page, `hội thoại ${d.id}`);
for (const [id, p] of C.pages) {
  w(`- **${p.title}** (\`${id}\`, nhận ở: ${pageSource.get(id) ?? '?'}): ${one(p.text)}`);
}

w();
w('## 7. Lời thoại thay đổi theo chương');
w();
for (const r of C.residents) {
  const ks = Object.keys(r.lines).filter((k) => k.startsWith('from:'));
  if (!ks.length) continue;
  w(`**${r.name}**`);
  for (const k of ks) w(`- từ chương \`${k.slice(5)}\`: ${r.lines[k].map((l) => `“${one(l)}”`).join(' / ')}`);
  w();
}

writeFileSync(join(process.cwd(), 'plugins/village-rpg/docs/STORY_MAP.md'), out.join('\n') + '\n');
console.log('wrote STORY_MAP.md', out.length, 'lines');

// The same data for the review page (set STORY_JSON to a path to write it).
if (process.env.STORY_JSON) {
  const data = {
    chapters: C.chapters.map((ch, i) => ({
      n: i + 1, id: ch.id, title: ch.title, requires: ch.requires ?? [], intro: ch.intro, outro: ch.outro, reward: reward(ch.reward),
      steps: ch.steps.map((s) => ({ id: s.id, text: s.text, kind: kindOf(s), icon: KIND_ICON[kindOf(s)], label: KIND_LABEL[kindOf(s)], giver: s.giver ? npc(s.giver) : '', check: checkText(s), reward: reward(s.reward) })),
    })),
    dialogues: C.dialogues.map((d) => ({
      id: d.id, npc: npc(d.npc), at: d.at ?? '', when: d.when ? JSON.stringify(d.when) : '', start: d.start,
      nodes: Object.entries(d.nodes).map(([id, n]) => ({
        id, text: n.text, mood: n.mood ?? '', variants: (n.variants ?? []).map((v) => ({ cond: JSON.stringify(v.if), text: v.text })),
        choices: n.choices.map((c) => ({
          text: c.text, next: c.next ?? '', end: !!c.end, leave: !!c.leave,
          set: Object.entries(c.set ?? {}).map(([k, v]) => `${k}=${v}`), points: c.points ?? 0, cost: reward(c.cost), reward: reward(c.reward), requires: c.requires ? JSON.stringify(c.requires) : '',
        })),
      })),
    })),
    flags: [...setters].map(([flag, by]) => ({ flag, by, uses: uses(flag) })),
    pages: [...C.pages].map(([id, p]) => ({ id, title: p.title, text: p.text, from: pageSource.get(id) ?? '' })),
    lines: C.residents.filter((r) => Object.keys(r.lines).some((k) => k.startsWith('from:'))).map((r) => ({ npc: r.name, lines: Object.keys(r.lines).filter((k) => k.startsWith('from:')).map((k) => ({ from: k.slice(5), text: r.lines[k] })) })),
  };
  writeFileSync(process.env.STORY_JSON, JSON.stringify(data));
}
