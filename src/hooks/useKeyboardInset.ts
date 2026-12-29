import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** Height of the open Android keyboard. Edge-to-edge windows don't shrink for it,
 *  so add this to a form's bottom padding or its last fields stay covered. */
export function useKeyboardInset(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const shown = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}
