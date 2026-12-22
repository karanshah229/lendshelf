/// <reference types="vite/client" />

declare const __APP_ENV__: {
  appEnv: string;
  firebaseWeb: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    appId: string;
  } | null;
};
