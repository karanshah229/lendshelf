/** Region of every callable Cloud Function (SPEC §5). */
export const FUNCTIONS_REGION = 'asia-south1';

export type WebFirebaseConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  appId: string;
  /** Needed by web push (FCM). Older config files lack it; `withSenderId` fills it in. */
  messagingSenderId?: string;
};

/**
 * Build settings each app hands to the core before the core loads (`setAppEnv`): the Expo app
 * from app.config.ts `extra`, the web app from Vite env. Native builds don't need `firebaseWeb`:
 * they read google-services.json / GoogleService-Info.plist.
 */
export interface AppEnv {
  /** `dev` (lendshelf-dev) or `prod` (lendshelf-prod). */
  appEnv: string;
  firebaseWeb: WebFirebaseConfig | null;
}

const KEY = Symbol.for('lendshelf.env');
const holder = globalThis as unknown as Record<symbol, AppEnv | undefined>;

export function setAppEnv(env: AppEnv): void {
  holder[KEY] = env;
}

export function appEnv(): AppEnv {
  return holder[KEY] ?? { appEnv: 'dev', firebaseWeb: null };
}

/** The web SDK config, or a clear error when the build has none. */
export function requireWebFirebaseConfig(): WebFirebaseConfig {
  const { appEnv: env, firebaseWeb } = appEnv();
  if (!firebaseWeb) {
    throw new Error(
      `Missing Firebase web config for APP_ENV=${env}. ` +
        'Run `npm run firebase:config` to download firebase-config/<env>/web.json, then restart.'
    );
  }
  return withSenderId(firebaseWeb);
}

/**
 * The config with `messagingSenderId`, which web push needs. A web app id looks like
 * `1:<sender id>:web:<hash>`, so the sender id is its second part when the file lacks it.
 */
export function withSenderId(config: WebFirebaseConfig): WebFirebaseConfig {
  if (config.messagingSenderId) return config;
  const senderId = config.appId.split(':')[1];
  return senderId ? { ...config, messagingSenderId: senderId } : config;
}
