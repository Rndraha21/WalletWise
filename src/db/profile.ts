import { getDb, runTx, type SqlResultSet } from "./core";

export interface UserProfile {
  name: string;
  avatar: string | null;
}

const PROFILE_FALLBACK_KEY = "walletwise_profile_dev";

export async function initProfileTable(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await runTx(db, (tx) => {
    tx.executeSql(
      `CREATE TABLE IF NOT EXISTS user_profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        name TEXT NOT NULL,
        avatar TEXT
      )`,
    );
  });
}

let profileTableReady = false;

async function ensureProfileTable(): Promise<void> {
  if (profileTableReady) return;

  await initProfileTable();
  profileTableReady = true;
}

export async function getUserProfile(): Promise<UserProfile | null> {
  const db = await getDb();
  if (!db) {
    await ensureProfileTable();
    const raw = localStorage.getItem(PROFILE_FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  }

  let result: UserProfile | null = null;
  await runTx(db, (tx) => {
    tx.executeSql<UserProfile>(
      "SELECT name, avatar FROM user_profile WHERE id = 1 LIMIT 1",
      [],
      (_, res: SqlResultSet<UserProfile>) => {
        if (res.rows.length > 0) {
          result = res.rows.item(0);
        }
      },
    );
  });

  return result;
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const clean: UserProfile = {
    name: profile.name.trim(),
    avatar: profile.avatar ?? null,
  };

  const db = await getDb();
  if (!db) {
    await ensureProfileTable();
    localStorage.setItem(PROFILE_FALLBACK_KEY, JSON.stringify(clean));
    return;
  }

  await runTx(db, (tx) => {
    tx.executeSql(
      `INSERT INTO user_profile (id, name, avatar)
       VALUES (1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         avatar = excluded.avatar`,
      [clean.name, clean.avatar],
    );
  });
}
