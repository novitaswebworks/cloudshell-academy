// Shared checks for sign-up and sign-in input (trust boundary: everything here comes from the browser)

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : null;
}

// bcrypt reads only the first 72 bytes, so longer passwords are refused rather than silently cut
export function passwordProblem(pw: unknown): string | null {
  if (typeof pw !== 'string') return 'Please enter a password.';
  if (pw.length < 8) return 'Use at least 8 characters for your password.';
  if (Buffer.byteLength(pw) > 72) return 'Use at most 72 characters for your password.';
  if (!/[a-zA-Z]/.test(pw) || !/[0-9\W_]/.test(pw)) return 'Mix letters with at least one number or symbol.';
  return null;
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // drop control characters; names are shown to other students on the leaderboard
  const name = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
  return name.length >= 1 ? name : null;
}
