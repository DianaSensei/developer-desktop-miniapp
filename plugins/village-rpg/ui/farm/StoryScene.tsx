/**
 * A story scene: the whole screen goes to a conversation (arrival, a quiet night, a confession).
 * The backdrop and speaker come from dialogues.json; the answers are the same ones the resident's window shows,
 * and they change the story the same way. Keys 1–9 answer, Space or Enter finishes the typing.
 */
import { useEffect, useRef, useState } from 'react';
import type { Mood } from '../game/portrait';
import { Portrait } from './Portrait';
import { TalkStyles, Typed, animationsOn, fadeIn, talking } from './talkAnim';
import { CONTENT as C } from '../sim/content';
import { choiceBlock, nodeText, speakerOf, visibleChoices } from '../sim/dialogue';
import { itemName, type VillageState } from '../sim/village';

const BACKDROPS: Record<string, string> = {
  day: 'linear-gradient(#7fb4d8, #cfe0b0 62%, #6a8a4a)',
  night: 'linear-gradient(#0b1030, #1c2450 60%, #10160f)',
  road: 'linear-gradient(#a08868, #6a5a40 55%, #2a2418)',
  lamp: 'radial-gradient(circle at 50% 42%, #7a5a1c, #1a1408 70%)',
  cellar: 'linear-gradient(#2a2622, #0c0a08)',
  forest: 'linear-gradient(#2c3e2a, #12200f 70%, #0a120a)',
  dream: 'linear-gradient(#3a2a5a, #0e0a1c 70%)',
};

const sheet = { background: 'rgba(16,12,6,.82)', borderRadius: 14, padding: '14px 18px' };

export function StoryScene({ v, dialogue, onChoose, onClose }: { v: VillageState; dialogue: string; onChoose(dialogue: string, node: string, choice: number): boolean; onClose(): void }) {
  const d = C.dialogueById.get(dialogue)!;
  const [node, setNode] = useState(d.start);
  const [done, setDone] = useState(false); // all the words are on screen
  const anim = useRef(animationsOn()).current;
  const n = d.nodes[node];
  const who = speakerOf(d, node);
  const resident = C.residentById.get(who);
  const mood: Mood = n.mood ?? 'normal';
  const text = nodeText(v, d, node, C);
  const shown = !anim || done;
  const backdrop = BACKDROPS[n.backdrop ?? 'day'] ?? BACKDROPS.day;

  const choose = (i: number) => {
    const c = n.choices[i];
    if (!c || choiceBlock(v, d, c, C) || !onChoose(d.id, node, i)) return;
    if (c.next) {
      setNode(c.next);
      setDone(false);
    } else onClose();
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!shown) setDone(true);
        else if (visibleChoices(v, d, node, C).length === 1) choose(visibleChoices(v, d, node, C)[0].i);
      } else if (shown && /^[1-9]$/.test(e.key)) choose(visibleChoices(v, d, node, C)[Number(e.key) - 1]?.i ?? -1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  return (
    <div role="dialog" aria-label="Cảnh truyện" onClick={() => !shown && setDone(true)} style={{ position: 'fixed', inset: 0, zIndex: 60, background: backdrop, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: 12, padding: 24, transition: 'background .6s' }}>
      <TalkStyles />
      {resident && <div style={{ position: 'absolute', left: '50%', top: '14%', transform: 'translateX(-50%)', ...(anim && !shown ? talking : null) }}><Portrait id={who} mood={mood} scale={4} /></div>}
      <div style={{ ...sheet, width: 'min(760px, 100%)', color: '#f1e6c8' }}>
        {who !== 'narrator' && (
          <div style={{ fontSize: 12, color: '#ffd166', marginBottom: 4 }}>{who === 'you' ? 'Bạn' : (resident?.name ?? who)}</div>
        )}
        <div style={{ fontSize: 16, lineHeight: 1.6, fontStyle: who === 'narrator' ? 'italic' : 'normal', minHeight: 52 }}>
          {shown ? text : <Typed key={node} text={text} animate onDone={() => setDone(true)} />}
        </div>
      </div>
      {shown && (
        <div style={{ width: 'min(760px, 100%)', display: 'grid', gap: 6 }}>
          {visibleChoices(v, d, node, C).map(({ c, i }, pos) => {
            const block = choiceBlock(v, d, c, C);
            return (
              <button key={`${node}:${i}`} type="button" className="vrpg-anim" disabled={!!block} title={block ?? undefined} onClick={() => choose(i)} style={{ ...(anim ? fadeIn(i) : null), background: 'rgba(42,36,24,.92)', color: block ? '#7a7264' : c.end ? '#ffd166' : '#e8e2d4', border: 'none', borderRadius: 10, padding: '10px 14px', fontFamily: 'inherit', fontSize: 14, textAlign: 'left', cursor: block ? 'default' : 'pointer' }}>
                {c.end ? '▸ ' : `${pos + 1}. `}
                {c.text}
                {c.cost ? <span style={{ marginLeft: 8, fontSize: 12 }}>({[c.cost.gold ? `${c.cost.gold} ●` : '', ...Object.entries(c.cost.items ?? {}).map(([k, q]) => `${q} ${itemName(k, C)}`)].filter(Boolean).join(', ')})</span> : null}
                {block ? <span style={{ marginLeft: 8, fontSize: 12 }}>({block})</span> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
