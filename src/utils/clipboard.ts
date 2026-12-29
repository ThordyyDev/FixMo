import * as Clipboard from 'expo-clipboard';
import { hapticSelection } from './haptics';

/**
 * Copies text to the system clipboard with subtle haptic feedback.
 * Returns true if the copy succeeded, false otherwise.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    await Clipboard.setStringAsync(text);
    hapticSelection();
    return true;
  } catch {
    return false;
  }
}
