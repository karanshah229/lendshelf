/**
 * The terms of use every user accepts before using LendShelf (after the SMS code, before the
 * name step). Shown in full on both apps and kept as plain data so each app renders it with its
 * own components.
 *
 * Changing the text: bump TERMS_VERSION and TERMS_UPDATED. Everyone whose accepted version is
 * lower is asked to accept again on their next launch.
 */

/** The version a user must have accepted. Bump it whenever the text changes in substance. */
export const TERMS_VERSION = 1;

/** Shown under the title. */
export const TERMS_UPDATED = '24 December 2026';

/** Shown just above "I agree": the button is also how the user confirms their age. */
export const TERMS_CONFIRM_LINE =
  'By tapping “I agree”, you confirm you’re 18 or older and accept these terms.';

export const TERMS_CONTACT_EMAIL = 'karanshah229+lendshelf@gmail.com';

export interface TermsSection {
  heading: string;
  /** Each entry is one paragraph. */
  paragraphs: string[];
}

/** A short summary shown above the full text. It does not replace the terms. */
export const TERMS_SUMMARY: string[] = [
  'LendShelf only helps you keep track of books you lend to and borrow from people you know.',
  'Every loan is between you and the other person. We are not part of it and are not responsible for books that are lost, damaged or not returned.',
  'If you meet someone to hand over a book, you do so at your own risk. We do not check who people are and are not responsible for what anyone does.',
];

export const TERMS_SECTIONS: TermsSection[] = [
  {
    heading: '1. About these terms',
    paragraphs: [
      'These terms are an agreement between you and the developer of LendShelf ("we", "us"). They apply to the LendShelf Android app, the web app and any other version of LendShelf.',
      'By tapping "I agree" you confirm that you have read these terms and the privacy policy and accept them. If you do not agree, do not use LendShelf.',
      'LendShelf is only for people aged 18 or over. By accepting these terms you confirm that you are 18 or older. If we learn that an account belongs to someone under 18, we will delete it.',
    ],
  },
  {
    heading: '2. What LendShelf is',
    paragraphs: [
      'LendShelf is a free tool for keeping a list of your books and recording loans between people who already know each other. It is not a marketplace, a library service, a courier, a lender or an insurer.',
      'We never own, hold, inspect, value, store, insure, deliver or collect any book. We do not take part in any loan, and we do not take any fee or commission.',
    ],
  },
  {
    heading: '3. Loans are between users',
    paragraphs: [
      'You alone decide whom you lend to or borrow from, which books, for how long and on what terms. Any arrangement about a loan is made only between the people involved.',
      'We do not guarantee that anyone will lend you a book, return a book, return it on time or return it in the same condition.',
      'Due dates, reminders and loan records in the app are a convenience. They may be wrong, late or missing, and they are not proof of ownership or of any agreement.',
    ],
  },
  {
    heading: '4. Books and their condition',
    paragraphs: [
      'We are not responsible for any loss, theft, damage, wear, destruction or non-return of a book, or for any cost of repairing or replacing one, whoever is at fault.',
      'Any disagreement about a book, its condition, its value or its return must be settled directly between the people involved. We do not step in, decide disputes or pay compensation.',
      'Book titles, authors, covers and descriptions come from third parties or from users and may be inaccurate or incomplete.',
    ],
  },
  {
    heading: '5. Meeting people and your safety',
    paragraphs: [
      'LendShelf may help you contact people, for example through WhatsApp, and you may choose to meet them to hand over a book. Whether, where and when you meet is entirely your choice and at your own risk.',
      'We check only that a phone number can receive an SMS code. We do not check anyone’s identity, age, background, character or intentions, and a name shown in the app may not be a person’s real name.',
      'We are not responsible for the behaviour of any user, online or in person, or for anything that happens before, during or after a meeting. This includes injury, illness, harassment, threats, theft, fraud, loss of or damage to property, or any other harm or crime.',
      'Take sensible care: meet in a busy public place, tell someone you trust where you are going, and leave if you feel unsafe. If you are in danger, call the police on 112 (in India) or your local emergency number. Report any crime to the police; we are not an emergency or law-enforcement service.',
    ],
  },
  {
    heading: '6. Your account',
    paragraphs: [
      'You sign in with your own phone number. Keep your phone and SMS codes to yourself; you are responsible for what happens on your account.',
      'You can delete your account at any time from Me → Delete account. What is deleted and what is kept is described in the privacy policy.',
    ],
  },
  {
    heading: '7. What you put in LendShelf',
    paragraphs: [
      'You keep ownership of what you add, such as books, photos, notes and reviews. You allow us to store it and show it to the people the app shows it to, only to run LendShelf.',
      'You are responsible for what you add and send. It must be lawful and accurate, and you must have the right to share it.',
    ],
  },
  {
    heading: '8. Acceptable use',
    paragraphs: [
      'Do not use LendShelf to harass, threaten, deceive or harm anyone; to break any law; to sell, rent or trade books for money; to collect other people’s data; to send spam; or to upload anything offensive, obscene, defamatory or that infringes someone else’s rights.',
      'Do not try to break, overload, reverse-engineer or get around the security of LendShelf, or to use it in a way it is not designed for.',
      'We may remove content, or suspend or close an account, if we reasonably believe these terms have been broken or someone is at risk.',
    ],
  },
  {
    heading: '9. Other services',
    paragraphs: [
      'LendShelf relies on services run by others, including Google Firebase, Open Library, Google Books, WhatsApp and Expo. Their own terms apply when you use them, and we are not responsible for them, for their content or for their availability.',
    ],
  },
  {
    heading: '10. No warranty',
    paragraphs: [
      'LendShelf is provided free of charge, "as is" and "as available". We do not promise that it will be error-free, secure, always available, or that your data will never be lost. Keep your own copy of anything important; you can export your data from the Me tab.',
      'We may change, pause or stop LendShelf, or any part of it, at any time, with or without notice.',
    ],
  },
  {
    heading: '11. Limits on our liability',
    paragraphs: [
      'To the fullest extent the law allows, we are not liable for any loss or harm arising from your use of LendShelf, from loans, books or meetings, or from the acts or omissions of any user or third party. This includes direct, indirect, incidental, special or consequential loss, loss of property, data, money or opportunity, and personal injury.',
      'If we are found liable despite this, our total liability to you for all claims is limited to ₹1,000.',
      'Nothing in these terms limits any liability that cannot be limited under the law that applies, such as liability for fraud.',
    ],
  },
  {
    heading: '12. Your responsibility to us',
    paragraphs: [
      'You agree to cover any claims, losses, damages and reasonable costs, including legal fees, that we face because of your use of LendShelf, your loans or meetings, what you add or send, or your breach of these terms or of the law.',
    ],
  },
  {
    heading: '13. Changes to these terms',
    paragraphs: [
      'We may update these terms. When we do, the app asks you to accept the new version before you carry on. If you do not accept it, stop using LendShelf and, if you want, delete your account.',
    ],
  },
  {
    heading: '14. Law and disputes',
    paragraphs: [
      'These terms are governed by the laws of India. If you have a complaint, please write to us first so we can try to sort it out. Any dispute that cannot be settled that way is for the courts in Mumbai, India.',
      'If any part of these terms cannot be enforced, the rest still applies. If we do not enforce a term straight away, we can still enforce it later.',
    ],
  },
  {
    heading: '15. Contact',
    paragraphs: [`Questions about these terms: write to ${TERMS_CONTACT_EMAIL}.`],
  },
];

/** Whether a stored accepted version still counts. */
export function hasAcceptedTerms(acceptedVersion: number | null | undefined): boolean {
  return typeof acceptedVersion === 'number' && acceptedVersion >= TERMS_VERSION;
}
