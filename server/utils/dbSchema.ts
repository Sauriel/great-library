// Schema definitions per dialect. Kept in one place so both backends stay
// structurally identical.

export const SQLITE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS books (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    media_type     TEXT NOT NULL DEFAULT 'book',
    title          TEXT NOT NULL,
    subtitle       TEXT,
    authors        TEXT,
    isbn           TEXT,
    publisher      TEXT,
    published_date TEXT,
    description    TEXT,
    page_count     INTEGER,
    categories     TEXT,
    language       TEXT,
    cover_path     TEXT,
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS shelves (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    type       TEXT NOT NULL DEFAULT 'manual',
    match_mode TEXT NOT NULL DEFAULT 'all',
    criteria   TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS shelf_books (
    shelf_id INTEGER NOT NULL,
    book_id  INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (shelf_id, book_id),
    FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE CASCADE,
    FOREIGN KEY (book_id)  REFERENCES books(id)   ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS scan_jobs (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    code       TEXT NOT NULL UNIQUE,
    content    TEXT NOT NULL,
    type       TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'pending',
    message    TEXT,
    attempts   INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`

// MariaDB requires statements to be executed individually (no PRAGMA, typed
// columns, AUTO_INCREMENT). A plain UNIQUE key on isbn still permits multiple
// NULLs in MySQL/MariaDB, matching the "NULL ISBNs are exempt" rule.
export const MARIADB_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS books (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    media_type     VARCHAR(20)  NOT NULL DEFAULT 'book',
    title          VARCHAR(512) NOT NULL,
    subtitle       VARCHAR(512),
    authors        VARCHAR(512),
    isbn           VARCHAR(32),
    publisher      VARCHAR(255),
    published_date VARCHAR(64),
    description    TEXT,
    page_count     INT,
    categories     TEXT,
    language       VARCHAR(16),
    cover_path     VARCHAR(255),
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY idx_books_isbn (isbn)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS shelves (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(255) NOT NULL,
    type       VARCHAR(20)  NOT NULL DEFAULT 'manual',
    match_mode VARCHAR(10)  NOT NULL DEFAULT 'all',
    criteria   TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS shelf_books (
    shelf_id INT NOT NULL,
    book_id  INT NOT NULL,
    position INT NOT NULL DEFAULT 0,
    PRIMARY KEY (shelf_id, book_id),
    FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE CASCADE,
    FOREIGN KEY (book_id)  REFERENCES books(id)   ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

  `CREATE TABLE IF NOT EXISTS scan_jobs (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    code       VARCHAR(255) NOT NULL,
    content    VARCHAR(512) NOT NULL,
    type       VARCHAR(40)  NOT NULL,
    status     VARCHAR(20)  NOT NULL DEFAULT 'pending',
    message    TEXT,
    attempts   INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY idx_scan_jobs_code (code)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
]
