import {
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../../config/firebase';
import { AuthRepository, Unsubscribe } from '../../domain/repositories';
import { sanitizeHttpsUrl } from '../../domain/validation';
import { AuthUser } from '../../types/finance';

function mapFirebaseUser(user: User | null): AuthUser | null {
  if (!user || !user.email) return null;
  const fallbackName = user.email.split('@')[0] || 'Clearflow User';
  return {
    uid: user.uid,
    email: user.email,
    displayName: (user.displayName && user.displayName.trim()) || fallbackName,
    photoURL: sanitizeHttpsUrl(user.photoURL || undefined),
    emailVerified: user.emailVerified,
  };
}

export class FirebaseAuthAdapter implements AuthRepository {
  subscribe(listener: (user: AuthUser | null) => void): Unsubscribe {
    return onAuthStateChanged(auth, (firebaseUser) => {
      listener(mapFirebaseUser(firebaseUser));
    });
  }

  async signInWithGoogle(): Promise<AuthUser> {
    const credential = await signInWithPopup(auth, googleProvider);
    const mapped = mapFirebaseUser(credential.user);
    if (!mapped) {
      throw new Error('Google Sign-In did not return an email address.');
    }
    return mapped;
  }

  async reauthenticateWithGoogle(): Promise<void> {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('Please sign in again to continue.');
    }
    await reauthenticateWithPopup(current, googleProvider);
  }

  async deleteCurrentUser(): Promise<void> {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('No active session found.');
    }
    await deleteUser(current);
  }

  async signOut(): Promise<void> {
    await firebaseSignOut(auth);
  }

  getCurrentUser(): AuthUser | null {
    return mapFirebaseUser(auth.currentUser);
  }
}
