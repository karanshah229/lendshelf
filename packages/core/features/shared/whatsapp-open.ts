import { waLink } from '../../lib/whatsapp';
import { platform } from '../../platform';

/** Opens a WhatsApp chat with a prefilled message. Shows a toast if WhatsApp can't be opened. */
export async function openWhatsApp(phoneE164: string, text?: string): Promise<boolean> {
  try {
    await platform().openUrl(waLink(phoneE164, text));
    return true;
  } catch {
    platform().toast.error('Couldn’t open WhatsApp.');
    return false;
  }
}
