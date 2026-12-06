CREATE TABLE IF NOT EXISTS estado (
  viaje   TEXT PRIMARY KEY,          -- hash SHA-256 del código del viaje
  json    TEXT NOT NULL,             -- estado: checks, pendientes, tips y reservas cifradas
  version INTEGER NOT NULL DEFAULT 0,
  cambiado TEXT DEFAULT CURRENT_TIMESTAMP
);
