/** A contact read from the device (phones) or entered by hand (web). */
export interface DeviceContact {
  name: string;
  /** E.164 */
  phone: string;
}

export type ContactsPermission = 'granted' | 'limited' | 'denied' | 'undetermined';
