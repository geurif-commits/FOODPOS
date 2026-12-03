const { query, transaction } = require('./query');
const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, '../../migrations');

/**
 * Asegura que exista la tabla de registro de migraciones.
 */
async function ensureMigrationsTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS app_migrations (
      id VARCHAR(100) PRIMARY KEY,
      ejecutada_en TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

/**
 * Obtiene los IDs de migraciones ya ejecutadas.
 */
async function getExecutedMigrations() {
  const res = await query("SELECT id FROM app_migrations ORDER BY id");
  return new Set(res.rows.map((r) => r.id));
}

/**
 * Lista los archivos de migración disponibles ordenados por nombre.
 */
function listMigrationFiles() {
  if (!fs.existsSync(MIGRATIONS_DIR)) return [];
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
}

/**
 * Divide un script SQL en sentencias individuales.
 * Maneja comentarios de línea (--), comillas simples y dobles,
 * y punto y coma dentro de strings.
 */
function dividirSentencias(sql) {
  const sentencias = [];
  let actual = '';
  let enComillaSimple = false;
  let enComillaDoble = false;
  let enComentarioLinea = false;
  let delimitadorDolar = null;

  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    const siguiente = sql[i + 1];

    if (delimitadorDolar) {
      if (sql.startsWith(delimitadorDolar, i)) {
        actual += delimitadorDolar;
        i += delimitadorDolar.length - 1;
        delimitadorDolar = null;
      } else {
        actual += c;
      }
      continue;
    }

    if (enComentarioLinea) {
      if (c === '\n' || c === '\r') {
        enComentarioLinea = false;
        actual += c;
      }
      continue;
    }

    if (enComillaSimple) {
      actual += c;
      if (c === "'" && siguiente !== "'") {
        enComillaSimple = false;
      } else if (c === "'" && siguiente === "'") {
        actual += siguiente;
        i++; // saltar el siguiente comilla (escape)
      }
      continue;
    }

    if (enComillaDoble) {
      actual += c;
      if (c === '"' && siguiente !== '"') {
        enComillaDoble = false;
      } else if (c === '"' && siguiente === '"') {
        actual += siguiente;
        i++;
      }
      continue;
    }

    if (c === '$') {
      const coincidencia = sql.slice(i).match(/^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/);
      if (coincidencia) {
        delimitadorDolar = coincidencia[0];
        actual += delimitadorDolar;
        i += delimitadorDolar.length - 1;
        continue;
      }
    }

    if (c === '-' && siguiente === '-') {
      enComentarioLinea = true;
      actual += c + siguiente;
      i++;
      continue;
    }

    if (c === "'") {
      enComillaSimple = true;
      actual += c;
      continue;
    }

    if (c === '"') {
      enComillaDoble = true;
      actual += c;
      continue;
    }

    if (c === ';') {
      const trimmed = actual.trim();
      if (trimmed.length > 0) {
        sentencias.push(trimmed);
      }
      actual = '';
      continue;
    }

    actual += c;
  }

  const trimmed = actual.trim();
  if (trimmed.length > 0) {
    sentencias.push(trimmed);
  }

  return sentencias;
}

/**
 * Ejecuta una migración individual dentro de una transacción y la registra.
 * pg con client.query solo ejecuta la primera sentencia de un string,
 * por lo que dividimos el SQL y ejecutamos cada sentencia por separado.
 */
async function runMigration(fileId, sql) {
  await transaction(async (client) => {
    const sentencias = dividirSentencias(sql);
    for (const sentencia of sentencias) {
      await client.query(sentencia);
    }

    await client.query(
      "INSERT INTO app_migrations (id, ejecutada_en) VALUES ($1, CURRENT_TIMESTAMP)",
      [fileId]
    );
  });
}

/**
 * Ejecuta todas las migraciones pendientes en orden.
 * @returns {Array<string>} IDs de migraciones ejecutadas en esta corrida.
 */
async function runPendingMigrations() {
  await ensureMigrationsTable();
  const executed = await getExecutedMigrations();
  const files = listMigrationFiles();
  const applied = [];

  for (const file of files) {
    const fileId = file.replace(/\.sql$/, '');
    if (executed.has(fileId)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await runMigration(fileId, sql);
    applied.push(fileId);
  }

  return applied;
}

module.exports = {
  ensureMigrationsTable,
  getExecutedMigrations,
  listMigrationFiles,
  dividirSentencias,
  runMigration,
  runPendingMigrations,
};
