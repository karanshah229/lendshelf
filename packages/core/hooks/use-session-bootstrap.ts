import { useEffect } from 'react';

import { collection, db, doc, onAuthStateChanged, onSnapshot, query, where } from '../firebase';
import { useContactsStore } from '../stores/contacts';
import { useProfilesStore } from '../stores/profiles';
import { useSessionStore } from '../stores/session';
import {
  COLLECTIONS,
  fromQuerySnap,
  fromSnap,
  type Link,
  type Profile,
  type UserDoc,
} from '../types/model';

import { registerCircleNames } from './use-links';

// Short names are kept unique across my circle (QA Android #4).
registerCircleNames();

/**
 * Keeps the session store in sync with Firebase: auth state, my profile, the terms version I
 * accepted (`users/{uid}`), my links. Each app
 * calls it once at its root.
 */
export function useSessionBootstrap(): void {
  useEffect(
    () =>
      onAuthStateChanged((user) => {
        const previous = useSessionStore.getState().user;
        if (previous?.uid === user?.uid && !useSessionStore.getState().authLoading) return;
        useSessionStore.getState().setUser(user);
        if (!user || (previous && previous.uid !== user.uid)) {
          useContactsStore.getState().reset();
          useProfilesStore.getState().clear();
        }
        useContactsStore.getState().setCurrentUid(user?.uid ?? null);
      }),
    []
  );

  const uid = useSessionStore((s) => s.user?.uid);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, COLLECTIONS.profiles, uid),
      (snap) => useSessionStore.getState().setProfile(fromSnap<Profile>(snap)),
      () => useSessionStore.getState().setProfile(null)
    );
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, COLLECTIONS.users, uid),
      (snap) => useSessionStore.getState().setUserDoc(fromSnap<UserDoc>(snap)),
      () => useSessionStore.getState().setUserDoc(null)
    );
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collection(db, COLLECTIONS.links), where('viewerId', '==', uid)),
      (snap) => useSessionStore.getState().setLinks(fromQuerySnap<Link>(snap)),
      (error) => useSessionStore.getState().setLinks([], error)
    );
  }, [uid]);
}
