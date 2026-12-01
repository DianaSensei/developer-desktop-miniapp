import type { CSSProperties } from 'react';
import { GAME_MONO } from './fonts';
import type { Item } from './data/model';
import { dps, RARITY_COLOR, RARITY_LABEL } from './game/items';

/** Gold corner brackets (one L at each corner) over a dark gradient: the frame every panel shares. */
const BRACKET = (pos: string, w: string, h: string) => `linear-gradient(#c9a227,#c9a227) ${pos} / ${w} ${h} no-repeat`;
export const panel: CSSProperties = {
  background: [
    BRACKET('0 0', '12px', '3px'),
    BRACKET('0 0', '3px', '12px'),
    BRACKET('100% 0', '12px', '3px'),
    BRACKET('100% 0', '3px', '12px'),
    BRACKET('0 100%', '12px', '3px'),
    BRACKET('0 100%', '3px', '12px'),
    BRACKET('100% 100%', '12px', '3px'),
    BRACKET('100% 100%', '3px', '12px'),
    'linear-gradient(180deg, #211c17 0%, #14110e 100%)',
  ].join(','),
  border: '2px solid #080504',
  boxShadow: 'inset 0 0 0 1px #6b5a36, 0 0 0 1px #000, 0 8px 24px rgba(0,0,0,0.6)',
  color: '#e8e2d4',
  fontFamily: GAME_MONO,
};

/**
 * The small-HUD variant of `panel`: short corner brackets, and no drop shadow, so neighbouring
 * chips (clock, alerts, toolbar) do not blend into one dark band.
 */
export const chip: CSSProperties = {
  ...panel,
  background: [
    BRACKET('0 0', '6px', '2px'),
    BRACKET('0 0', '2px', '6px'),
    BRACKET('100% 0', '6px', '2px'),
    BRACKET('100% 0', '2px', '6px'),
    BRACKET('0 100%', '6px', '2px'),
    BRACKET('0 100%', '2px', '6px'),
    BRACKET('100% 100%', '6px', '2px'),
    BRACKET('100% 100%', '2px', '6px'),
    'linear-gradient(180deg, #2a241d 0%, #1b1713 100%)',
  ].join(','),
  border: '1px solid #080504',
  boxShadow: 'inset 0 0 0 1px #4d4128',
};

const section: CSSProperties = { borderTop: '1px solid #3a342c', padding: '8px 12px' };
const heading: CSSProperties = { fontSize: 12, letterSpacing: 1, color: '#bfb6a3', marginBottom: 4 };

/** Item card in the style of the reference screenshot: name, rarity, DPS, stat groups. */
export function ItemTooltip({ item, style }: { item: Item; style?: CSSProperties }) {
  const color = RARITY_COLOR[item.rarity];
  const d = dps(item);
  return (
    <div style={{ ...panel, width: 280, pointerEvents: 'none', ...style }}>
      <div style={{ textAlign: 'center', padding: '10px 12px 8px' }}>
        <div style={{ color, fontSize: 18, fontWeight: 700, textTransform: 'uppercase' }}>{item.name}</div>
        <div style={{ color, fontSize: 12, opacity: 0.85, textTransform: 'uppercase' }}>{RARITY_LABEL[item.rarity]} {item.slot}</div>
      </div>
      {d !== null && (
        <div style={{ ...section, display: 'flex', gap: 12, alignItems: 'baseline' }}>
          <div>
            <div style={{ fontSize: 11, color: '#9a917f' }}>DPS</div>
            <div style={{ fontSize: 26, fontWeight: 700 }}>{d.toFixed(1)}</div>
          </div>
          <div style={{ fontSize: 12, color: '#bfb6a3' }}>
            {item.damage![0]}–{item.damage![1]} damage
            <br />
            {item.attackSpeed!.toFixed(2)} attack speed
          </div>
        </div>
      )}
      {item.primary.length > 0 && (
        <div style={section}>
          <div style={heading}>PRIMARY</div>
          {item.primary.map((s) => (
            <div key={s.label} style={{ fontSize: 13, color: '#a9a2ff' }}>
              ◆ {s.value} {s.label}
            </div>
          ))}
        </div>
      )}
      {item.bonus.length > 0 && (
        <div style={section}>
          <div style={heading}>BONUS</div>
          {item.bonus.map((s) => (
            <div key={s.label} style={{ fontSize: 13, color: '#9fe39a' }}>
              ◆ {s.value} {s.label}
            </div>
          ))}
        </div>
      )}
      <div style={{ ...section, display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#bfb6a3' }}>
        <span>
          Value: <span style={{ color: '#ffd166' }}>{item.value}</span>
        </span>
        <span>Level {item.level}</span>
      </div>
    </div>
  );
}
