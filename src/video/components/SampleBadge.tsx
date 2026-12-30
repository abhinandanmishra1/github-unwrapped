import type { Layout } from '../layout';
import { ink } from '../shinobi/theme';

/** Shown whenever the video uses made-up sample stats instead of a real user's. */
export function SampleBadge({ layout }: { layout: Layout }) {
  const size = 26 * layout.scale;
  return (
    <div
      style={{
        position: 'absolute',
        top: layout.safe.top,
        left: layout.safe.left,
        display: 'flex',
        alignItems: 'center',
        gap: size * 0.45,
        padding: `${size * 0.35}px ${size * 0.7}px`,
        borderRadius: size,
        border: `1.5px solid ${ink.colors.lantern}99`,
        backgroundColor: `${ink.colors.sumi}b3`,
        color: ink.colors.lantern,
        fontFamily: ink.fonts.body,
        fontWeight: 700,
        fontSize: size,
        lineHeight: 1,
      }}
    >
      <span
        style={{ width: size * 0.36, height: size * 0.36, borderRadius: '50%', backgroundColor: ink.colors.lantern }}
      />
      Sample data
    </div>
  );
}
