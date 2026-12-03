const SAVED_KEY = "evrescue_saved_ads_by_member";

function bucket(): Record<string, string[]> {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const next: Record<string, string[]> = {};
    for (const [email, keys] of Object.entries(raw)) {
      if (!Array.isArray(keys)) continue;
      next[email] = keys.filter((item) => typeof item === "string");
    }
    return next;
  } catch {
    return {};
  }
}

function write(next: Record<string, string[]>) {
  localStorage.setItem(SAVED_KEY, JSON.stringify(next));
}

export function savedKeysFor(email: string) {
  return bucket()[email.trim().toLowerCase()] ?? [];
}

export function isSaved(email: string, key: string) {
  return savedKeysFor(email).includes(key);
}

export function toggleSaved(email: string, key: string) {
  const id = email.trim().toLowerCase();
  const all = bucket();
  const current = all[id] ?? [];
  const next = current.includes(key) ? current.filter((item) => item !== key) : [...current, key];
  all[id] = next;
  write(all);
  return next.includes(key);
}

export function rememberSaved(email: string, key: string) {
  if (!email || !key || isSaved(email, key)) return;
  toggleSaved(email, key);
}
