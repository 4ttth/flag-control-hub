// Writes a consistent SQLite snapshot to $DATA_DIR/hub-snapshot.db (run by backup.ps1 inside the container).
import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve(process.env.DATA_DIR || 'data')
const out = path.join(dir, 'hub-snapshot.db')
fs.rmSync(out, { force: true })
const db = new DatabaseSync(path.join(dir, 'hub.db'))
db.exec('PRAGMA busy_timeout = 5000')
db.exec(`VACUUM INTO '${out.replace(/'/g, "''")}'`)
db.close()
console.log(`Snapshot written to ${out}`)
