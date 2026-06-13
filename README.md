# Große Bibliothek

Katalog für Bücher, Comics, DVDs und Blu-rays (Nuxt 4). Scanne einen Barcode
oder gib eine EAN/ISBN/UPC ein – Metadaten und Cover werden automatisch online
gefunden. Einträge lassen sich in manuelle und „smarte" Regale einsortieren.

## Lokale Entwicklung

```bash
npm install
npm run dev          # http://localhost:3000  (im LAN: npm run dev -- --host)
```

Ohne Konfiguration läuft die App mit **SQLite** (Datei unter `./data`). Für eigene
Einstellungen `.env.example` nach `.env` kopieren.

## Konfiguration (`.env`)

| Variable | Bedeutung | Standard |
|---|---|---|
| `DB_DRIVER` | `sqlite` oder `mariadb` | `sqlite` |
| `DATA_DIR` | Verzeichnis für SQLite-Datei **und Cover-Bilder** | `./data` |
| `DB_SQLITE_PATH` | optionaler expliziter Pfad zur SQLite-Datei | `<DATA_DIR>/library.db` |
| `DB_HOST` `DB_PORT` `DB_USER` `DB_PASSWORD` `DB_NAME` | MariaDB-Verbindung (nur bei `DB_DRIVER=mariadb`) | – |
| `PORT` | Server-Port | `3000` |

Das Datenbankschema wird beim Start automatisch angelegt/migriert – egal welcher
Treiber. **Cover liegen immer im Dateisystem** (`DATA_DIR/covers`), auch bei
MariaDB – dieses Verzeichnis muss also persistent sein.

### Auf MariaDB umstellen

```env
DB_DRIVER=mariadb
DB_HOST=db.example.intern
DB_PORT=3306
DB_USER=library
DB_PASSWORD=…
DB_NAME=library
```

Die Datenbank (`DB_NAME`) muss existieren; Tabellen erstellt die App selbst.

## Deployment mit Dokploy / Docker

Der mitgelieferte `Dockerfile` baut einen schlanken Node-Server (Nitro
`node-server`, keine nativen Module). Eine Datenbank wird **nicht** mitgeliefert –
trage deine bestehende MariaDB in den Umgebungsvariablen ein.

1. **Application** (Dockerfile) in Dokploy anlegen, dieses Repo als Quelle.
2. **Environment** setzen, z. B.:
   ```env
   DB_DRIVER=mariadb
   DB_HOST=…
   DB_PORT=3306
   DB_USER=library
   DB_PASSWORD=…
   DB_NAME=library
   DATA_DIR=/app/data
   ```
3. **Volume / Mount** auf `/app/data` legen (persistente Cover-Bilder; bei
   `DB_DRIVER=sqlite` liegt dort auch die Datenbankdatei).
4. **Port** 3000 freigeben/proxen.

Lokal testen:

```bash
docker build -t grosse-bibliothek .
docker run -p 3000:3000 -v $PWD/data:/app/data \
  -e DB_DRIVER=mariadb -e DB_HOST=… -e DB_USER=… -e DB_PASSWORD=… -e DB_NAME=library \
  grosse-bibliothek
```

## API

`POST /api/add` — Body `{ "content": "<barcode>", "type": "EAN_13" }`.
Bei Produkt-Barcodes (`EAN_13`, `EAN_8`, `UPC_A`, `UPC_E`, `ISBN`) werden
Medienart, Metadaten und Cover automatisch ermittelt; doppelte Codes werden nicht
erneut angelegt. CORS ist offen, sodass die Barcode-Scanner-App direkt senden kann.
