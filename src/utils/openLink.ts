import { Linking } from 'react-native';

/** Open a web page or dialer. A device without one must not crash the app. */
export function openLink(url: string): void {
  Linking.openURL(url).catch(() => undefined);
}

export const callNumber = (phone: string): void => openLink(`tel:${phone.replace(/[^\d+]/g, '')}`);
