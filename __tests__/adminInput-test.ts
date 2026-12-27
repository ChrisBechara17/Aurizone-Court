import { isPhoneNumber, parsePoints, parsePrice } from '@/utils/adminInput';
import { APP_GRADIENT, applyThemePalette, PALETTES } from '@/constants/colors';
import * as colors from '@/constants/colors';

describe('parsePrice', () => {
  it.each(['', '   ', 'abc', '-5', '0', '0.00', '12abc', '1e3', '27.555', '.', 'NaN', 'Infinity', '100000'])(
    'rejects %p instead of turning it into a free or odd price',
    (text) => expect(parsePrice(text)).toBeNull(),
  );
  it.each([['30', 30], [' 40 ', 40], ['27.50', 27.5], ['27,5', 27.5], ['0.5', 0.5]])('reads %p as %p', (text, value) =>
    expect(parsePrice(text)).toBe(value),
  );
  it('allows an explicit zero only when asked, and never a blank', () => {
    expect(parsePrice('0', { allowZero: true })).toBe(0);
    expect(parsePrice('', { allowZero: true })).toBeNull();
  });
});

describe('parsePoints', () => {
  it.each(['', 'x', '-1', '1.5'])('rejects %p', (text) => expect(parsePoints(text)).toBeNull());
  it('accepts whole numbers including zero', () => {
    expect(parsePoints('0')).toBe(0);
    expect(parsePoints('10')).toBe(10);
  });
});

describe('isPhoneNumber', () => {
  it.each(['+961 71 735 528', '71735528', '76746358', '(01) 234-567'])('accepts %p', (t) => expect(isPhoneNumber(t)).toBe(true));
  it.each(['', 'abc', '123', '+', '71 73a 552', '1234567890123456', '71+735528'])('rejects %p', (t) => expect(isPhoneNumber(t)).toBe(false));
});

describe('applyThemePalette', () => {
  it('gives the gradient a new reference, so mounted gradients repaint', () => {
    const before = colors.APP_GRADIENT;
    applyThemePalette('light');
    expect(colors.APP_GRADIENT).not.toBe(before);
    expect(APP_GRADIENT).toEqual(PALETTES.light.gradient);
    applyThemePalette('dark');
    expect(APP_GRADIENT).toEqual(PALETTES.dark.gradient);
  });
});
