import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Line, RadialGradient, Stop } from 'react-native-svg';
import { SportType } from '@/models';

interface IconProps {
  size?: number;
}

const BALL = {
  basketball: { light: '#ffab5c', base: '#f07a1e', dark: '#c2530c', seam: '#3b1a07', seamWidth: 1.25, tilt: -24 },
  tennis: { light: '#f1ff7a', base: '#cfe83a', dark: '#93b51a', seam: '#ffffff', seamWidth: 1.7, tilt: -38 },
} as const;

/**
 * A shaded ball in its real-life colours. The side seams are arcs of circles
 * centred outside the ball and clipped to it, which is how they look on a real
 * one; a basketball adds the straight cross.
 */
export function SportIcon({ sport, size = 24 }: IconProps & { sport: SportType }) {
  // Web shares one id namespace across every SVG on the page.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ball = BALL[sport];
  const seam = { stroke: ball.seam, strokeWidth: ball.seamWidth, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <RadialGradient id={`g${id}`} cx="8" cy="7" r="17" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={ball.light} />
          <Stop offset="0.5" stopColor={ball.base} />
          <Stop offset="1" stopColor={ball.dark} />
        </RadialGradient>
        <ClipPath id={`c${id}`}>
          <Circle cx={12} cy={12} r={11} />
        </ClipPath>
      </Defs>
      <Circle cx={12} cy={12} r={11} fill={`url(#g${id})`} />
      <G clipPath={`url(#c${id})`}>
        <G transform={`rotate(${ball.tilt} 12 12)`}>
          {sport === 'basketball' ? (
            <>
              <Line x1={12} y1={0} x2={12} y2={24} {...seam} />
              <Line x1={0} y1={12} x2={24} y2={12} {...seam} />
              <Circle cx={-1.5} cy={12} r={9} {...seam} />
              <Circle cx={25.5} cy={12} r={9} {...seam} />
            </>
          ) : (
            <>
              <Circle cx={-1} cy={12} r={8.6} {...seam} />
              <Circle cx={25} cy={12} r={8.6} {...seam} />
            </>
          )}
        </G>
      </G>
    </Svg>
  );
}
