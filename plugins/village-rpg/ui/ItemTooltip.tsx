import type { CSSProperties } from 'react';
import { GAME_MONO } from './fonts';
import type { Item } from './data/model';
import { dps, RARITY_COLOR, RARITY_LABEL } from './game/items';

/**
 * The frame every panel shares: flat, rounded, no outline and no shadow. Surfaces are told apart by
 * fill alone (panel = darkest, chip = a step lighter), and "on" is a lighter fill, not a border.
 */
export const panel: CSSProperties = {
  background: '#1b1713',
  border: 'none',
  borderRadius: 10,
  boxShadow: 'none',
  color: '#e8e2d4',
  fontFamily: GAME_MONO,
};

/** Small HUD pieces (clock, toolbar, goal line): the same flat look one fill lighter, smaller radius. */
export const chip: CSSProperties = {
  ...panel,
  background: '#2a241c',
  borderRadius: 8,
};

/** Fill for a toggled-on button. */
export const ON_FILL = '#5a4a28';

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
