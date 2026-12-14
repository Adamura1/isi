/** Mesaje in romana pentru erorile Firebase Authentication (T19). */

const MESAJE: Record<string, string> = {
  'auth/invalid-credential': 'Email sau parolă incorecte.',
  'auth/invalid-login-credentials': 'Email sau parolă incorecte.',
  'auth/wrong-password': 'Email sau parolă incorecte.',
  'auth/user-not-found': 'Email sau parolă incorecte.',
  'auth/invalid-email': 'Adresa de email nu este validă.',
  'auth/email-already-in-use': 'Există deja un cont cu acest email.',
  'auth/weak-password': 'Parola trebuie să aibă cel puțin 6 caractere.',
  'auth/missing-password': 'Introdu parola.',
  'auth/too-many-requests': 'Prea multe încercări. Încearcă din nou peste câteva minute.',
  'auth/network-request-failed': 'Nu există conexiune la internet.',
  'auth/user-disabled': 'Contul este dezactivat.',
};

export function mesajEroareAuth(e: unknown): string {
  const cod =
    typeof e === 'object' && e !== null && 'code' in e
      ? String((e as { code: unknown }).code)
      : '';
  return MESAJE[cod] ?? 'Autentificarea a eșuat. Încearcă din nou.';
}
