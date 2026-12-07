export interface SqlResultSet<T = unknown> {
  rows: {
    length: number;
    item: (index: number) => T;
  };
}

export interface SqlTransaction {
  executeSql: <T = unknown>(
    sql: string,
    params?: unknown[],
    onSuccess?: (tx: SqlTransaction, res: SqlResultSet<T>) => void,
    onError?: (tx: SqlTransaction, err: unknown) => boolean | void,
  ) => void;
}

export interface SqliteDb {
  transaction: (
    fn: (tx: SqlTransaction) => void,
    onError?: (err: unknown) => void,
    onSuccess?: () => void,
  ) => void;
}

let dbInstance: SqliteDb | null = null;

function waitForDeviceReady(): Promise<void> {
  return new Promise((resolve) => {
    const win = window as Window & { sqlitePlugin?: unknown };
    if (win.sqlitePlugin) {
      resolve();
      return;
    }

    const onReady = () => {
      document.removeEventListener("deviceready", onReady);
      resolve();
    };

    document.addEventListener("deviceready", onReady);
    setTimeout(() => {
      document.removeEventListener("deviceready", onReady);
      resolve();
    }, 500);
  });
}

export async function getDb(): Promise<SqliteDb | null> {
  if (dbInstance) return dbInstance;
  await waitForDeviceReady();

  const win = window as Window & {
    sqlitePlugin?: {
      openDatabase: (opts: { name: string; location: string }) => SqliteDb;
    };
  };

  if (!win.sqlitePlugin) return null;

  dbInstance = win.sqlitePlugin.openDatabase({
    name: "walletwise.db",
    location: "default",
  });

  return dbInstance;
}

export function runTx(
  db: SqliteDb,
  fn: (tx: SqlTransaction) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    db.transaction(
      fn,
      (err) => reject(err),
      () => resolve(),
    );
  });
}
