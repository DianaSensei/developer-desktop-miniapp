/**
 * The talk tab of a resident's window: a short chat log, what you can answer, and things to ask about.
 * A conversation from dialogues.json (when the story has one for this resident) comes first; its answers
 * can change the story. Without one, you chat about the topics in npcs.json (deeper ones need more hearts).
 * What the resident says is worked out when drawn, so lines that depend on earlier choices stay right.
 */
import { useEffect, useRef, useState } from 'react';
import type { Mood } from '../game/portrait';
import { TalkStyles, Typed, animationsOn, fadeIn, popIn } from './talkAnim';
import { CONTENT as C } from '../sim/content';
import { choiceBlock, dialogueFor, nodeText, visibleChoices } from '../sim/dialogue';
import { hearts } from '../sim/social';
import { itemName, type VillageState } from '../sim/village';

type Msg = { from: 'npc'; text: string } | { from: 'npc'; dialogue: string; node: string } | { from: 'you'; text: string };

const SHOWN = 4; // the log shows the last few messages: no scrolling

const bubble = (mine: boolean) => ({
  alignSelf: mine ? ('flex-end' as const) : ('flex-start' as const),
  maxWidth: '88%',
  background: mine ? '#4a3a1c' : '#2a2418',
  color: mine ? '#fff3c4' : '#f1e6c8',
  borderRadius: 10,
  padding: '6px 10px',
  fontSize: 13,
  lineHeight: 1.5,
  fontStyle: mine ? ('normal' as const) : ('italic' as const),
});

const answer = (disabled: boolean, story: boolean) => ({
  background: '#2a2418',
  color: disabled ? '#7a7264' : story ? '#ffd166' : '#e8e2d4',
  borderRadius: 8,
  padding: '6px 10px',
  fontFamily: 'inherit',
  fontSize: 12.5,
  textAlign: 'left' as const,
  cursor: disabled ? 'default' : 'pointer',
  border: 'none',
});

export function ConversationPane({ v, npc, greeting, onChoose, onFace }: { v: VillageState; npc: string; greeting: string; onChoose(dialogue: string, node: string, choice: number): boolean; /** The resident's face and whether they are speaking, for the portrait. */ onFace?(mood: Mood, speaking: boolean): void }) {
  const r = C.residentById.get(npc);
  // The conversation on offer is fixed when the window opens: answers change flags, which must not pull it away mid-way.
  const [dlgId, setDlgId] = useState<string | null>(() => dialogueFor(v, npc, C)?.id ?? null);
  const [node, setNode] = useState<string | null>(dlgId ? (C.dialogueById.get(dlgId)?.start ?? null) : null);
  const [log, setLog] = useState<Msg[]>(() => [{ from: 'npc', text: greeting }, ...(dlgId ? [{ from: 'npc' as const, dialogue: dlgId, node: C.dialogueById.get(dlgId)!.start }] : [])]);
  const [left, setLeft] = useState(false); // closed a conversation without finishing it
  const [shown, setShown] = useState(0); // how many messages are fully on screen
  const anim = useRef(animationsOn()).current;
  const last = log[log.length - 1];
  const typing = anim && last.from === 'npc' && shown < log.length;
  const lastNode = last.from === 'npc' && 'dialogue' in last ? C.dialogueById.get(last.dialogue)?.nodes[last.node] : undefined;
  const mood: Mood = lastNode?.mood ?? 'normal';
  useEffect(() => onFace?.(mood, typing), [mood, typing]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return null;
  const d = dlgId ? C.dialogueById.get(dlgId) : undefined;
  const h = hearts(v.npcs[npc]?.points ?? 0, C);
  const say = (m: Msg[]) => setLog((l) => [...l, ...m]);

  const choose = (i: number) => {
    if (!d || !node) return;
    const c = d.nodes[node].choices[i];
    if (!onChoose(d.id, node, i)) return;
    const next = c.next ? [{ from: 'npc' as const, dialogue: d.id, node: c.next }] : [];
    say([{ from: 'you', text: c.text }, ...next]);
    if (c.next) setNode(c.next);
    else {
      setNode(null);
      if (c.leave) setLeft(true);
      else setDlgId(null);
    }
  };
  const resume = () => {
    if (!d) return;
    setNode(d.start);
    setLeft(false);
    say([{ from: 'npc', dialogue: d.id, node: d.start }]);
  };
  const ask = (t: { ask: string; say: string }) => say([{ from: 'you', text: t.ask }, { from: 'npc', text: t.say }]);

  const text = (m: Msg): string => ('text' in m ? m.text : nodeText(v, C.dialogueById.get(m.dialogue)!, m.node, C));
  const topics = r.topics ?? [];
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <TalkStyles />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, minHeight: 120, justifyContent: 'flex-end' }}>
        {log.slice(-SHOWN).map((m, i, arr) => {
          const idx = log.length - arr.length + i;
          const live = anim && idx === log.length - 1 && m.from === 'npc';
          return (
            <div key={idx} className="vrpg-anim" style={{ ...bubble(m.from === 'you'), ...(anim ? popIn : null) }}>
              {m.from === 'npc' ? (
                <>
                  “{live ? <Typed text={text(m)} animate onDone={() => setShown(log.length)} /> : text(m)}”
                </>
              ) : (
                text(m)
              )}
            </div>
          );
        })}
      </div>
      {typing ? null : d && node ? (
        <div style={{ display: 'grid', gap: 4 }}>
          {visibleChoices(v, d, node, C).map(({ c, i }, pos) => {
            const block = choiceBlock(v, d, c, C);
            return (
              <button key={`${node}:${i}`} type="button" className="vrpg-anim" disabled={!!block} title={block ?? undefined} onClick={() => choose(i)} style={{ ...answer(!!block, !!c.end), ...(anim ? fadeIn(i) : null) }}>
                {c.end ? '▸ ' : `${pos + 1}. `}
                {c.text}
                {c.cost ? <span style={{ marginLeft: 6, fontSize: 11, color: block ? '#ff8a7a' : '#ffd166' }}>({[c.cost.gold ? `${c.cost.gold} ●` : '', ...Object.entries(c.cost.items ?? {}).map(([k, n]) => `${n} ${itemName(k, C)}`)].filter(Boolean).join(', ')})</span> : null}
                {block ? <span style={{ marginLeft: 6, fontSize: 11 }}>({block})</span> : null}
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 4 }}>
          {left && d && (
            <button type="button" onClick={resume} style={answer(false, true)}>
              ❗ Nói tiếp chuyện lúc nãy
            </button>
          )}
          {topics.map((t, i) =>
            (t.minHearts ?? 0) <= h ? (
              <button key={i} type="button" onClick={() => ask(t)} style={answer(false, false)}>
                💬 {t.ask}
              </button>
            ) : (
              <button key={i} type="button" disabled title={`Cần ${t.minHearts} tim`} style={answer(true, false)}>
                🔒 Thân thiết hơn mới hỏi được ({t.minHearts} tim)
              </button>
            ),
          )}
          {!topics.length && !left && <div style={{ fontSize: 12, color: '#8a8272' }}>Không còn gì để nói lúc này.</div>}
        </div>
      )}
    </div>
  );
}
