const express = require('express');
const http = require('http');
const https = require('https');
const { Server } = require('socket.io');
const { Pool } = require('pg');
const cors = require('cors');
require('dotenv').config();
const cron = require('node-cron'); // Inyectado para los respaldos por tiempo

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());

const dbUrl = (process.env.DATABASE_URL || "").trim();
const isInternal = dbUrl.includes("dpg-") && !dbUrl.includes(".render.com");

const pool = new Pool({
    connectionString: dbUrl,
    ssl: isInternal ? false : { rejectUnauthorized: false }
});

// Inicialización automática de tablas en la nueva base de datos PostgreSQL
async function initDatabase() {
    try {
        console.log("🔍 DATABASE_URL detectada:", process.env.DATABASE_URL ? "SÍ (Configurada)" : "NO (Vacía)");
        await pool.query(`
            CREATE TABLE IF NOT EXISTS commanders (
                id VARCHAR(100),
                name VARCHAR(150),
                event_date VARCHAR(50) DEFAULT '2026-11-06',
                status VARCHAR(50) DEFAULT 'Pending',
                chat VARCHAR(50) DEFAULT 'Out',
                day1 INTEGER DEFAULT 0,
                day2 INTEGER DEFAULT 0,
                day3 INTEGER DEFAULT 0,
                PRIMARY KEY (id, event_date)
            );
            CREATE TABLE IF NOT EXISTS blacklist (
                id VARCHAR(100) PRIMARY KEY,
                name VARCHAR(150)
            );
            CREATE TABLE IF NOT EXISTS events (
                event_date VARCHAR(50) PRIMARY KEY
            );
            INSERT INTO events (event_date) VALUES ('2026-11-06') ON CONFLICT DO NOTHING;
        `);
        console.log("✅ Base de datos y tablas inicializadas correctamente.");
    } catch (err) {
        console.error("❌ Error inicializando tablas:", err.message || err);
    }
}
initDatabase();

// ==========================================
// 🛡️ RUTA HEALTH CHECK INDISPENSABLE PARA RENDER
// ==========================================
app.get('/', (req, res) => {
    res.status(200).send("OK");
});

// URL de la antena del Webhook de Discord de tu alianza
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;


// Función maestra indestructible con el módulo nativo HTTPS. Pasa el Health Check y compila al 100%
async function enviarRespaldoADiscord(motivo = "Automático") {
    return new Promise((resolve) => {
        try {
            const queryText = "SELECT id, name, status, chat, day1, day2, day3 FROM commanders ORDER BY id ASC";
            pool.query(queryText, (err, result) => {
                if (err) {
                    console.error("❌ Error consultando base de datos:", err.message);
                    return resolve({ success: false, error: err.message });
                }

                const fechaHoy = new Date().toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
                
                // Formateamos las filas de forma ultra compacta para maximizar el rendimiento
                let listaComandantes = result.rows.map(m => 
                    `[ID: ${m.id}] ${m.name} | Est: ${m.status} | Chat: ${m.chat} | Dados: [${m.day1}, ${m.day2}, ${m.day3}]`
                ).join('\n');

                if (result.rows.length === 0) listaComandantes = "No hay comandantes registrados actualmente.";

                // Aseguramos que el bloque no supere los 1500 caracteres para evitar restricciones de Discord
                if (listaComandantes.length > 1500) {
                    listaComandantes = listaComandantes.substring(0, 1500) + "\n... (Lista truncada por espacio)";
                }

                // Construimos el contenedor oficial JSON de Discord
                const payloadObj = {
                    content: `🚨 **Respaldo Doomsday de la Alianza** 🚨\n📌 **Tipo:** \`${motivo}\`\n📅 **Fecha/Hora:** \`${fechaHoy}\`\n👥 **Miembros Registrados:** \`${result.rows.length}\`\n\n\`\`\`text\n💥 DOOMSDAY LOGISTICS - REGISTRO DE MIEMBROS\n========================================\n${listaComandantes}\n\`\`\``
                };

                const payload = JSON.stringify(payloadObj);

                // Configuración explícita del túnel seguro HTTPS con User-Agent de identificación obligatorio
                const options = {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Content-Length': Buffer.byteLength(payload, 'utf-8'),
                        'User-Agent': 'NodeJS-HTTPS-Client'
                    }
                };

                // Despachamos la solicitud pasando la URL directa completa sin desgloses intermedios
                const req = https.request(DISCORD_WEBHOOK_URL, options, (res) => {
                    let responseData = '';
                    res.on('data', (chunk) => { responseData += chunk; });
                    res.on('end', () => {
                        console.log(`✅ Antena Discord respondió. Código HTTP: ${res.statusCode}. Motivo: ${motivo}`);
                        resolve({ success: res.statusCode >= 200 && res.statusCode < 300 });
                    });
                });

                req.on('error', (e) => {
                    console.error("❌ Error en la petición HTTPS a Discord:", e.message);
                    resolve({ success: false, error: e.message });
                });

                req.write(payload);
                req.end();
            });
        } catch (globalErr) {
            console.error("❌ Fallo crítico en enviarRespaldoADiscord:", globalErr.message);
            resolve({ success: false, error: globalErr.message });
        }
    });
}


// ==========================================
// 🚀 ARRANQUE INMEDIATO DE RED (PASO A LIVE)
// ==========================================
const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`☢️ Antenas encendidas. Doomsday Servidor escuchando en puerto: ${PORT}`);
    initDatabase();
});

// ==========================================
// 📦 INICIALIZACIÓN ASÍNCRONA DE LA BASE DE DATOS
// ==========================================
async function initDatabase() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS events (
                id SERIAL PRIMARY KEY,
                event_date VARCHAR(50) NOT NULL UNIQUE
            );
            CREATE TABLE IF NOT EXISTS commanders (
                id VARCHAR(50) PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                event_date VARCHAR(50) NOT NULL,
                status VARCHAR(50) DEFAULT 'Pending',
                chat VARCHAR(50) DEFAULT 'Out',
                day1 INT DEFAULT 0,
                day2 INT DEFAULT 0,
                day3 INT DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS blacklist (
                id VARCHAR(50) PRIMARY KEY,
                name VARCHAR(100),
                reason TEXT
            );
        `);
        console.log("🔥 Base de datos validada y lista en segundo plano.");
    } catch (err) {
        console.error("❌ Error en segundo plano de base de datos:", err.message);
    }
}
app.get('/api/commanders', async (req, res) => {
    try {
        // 1. Limpiamos duplicados exactos de (id, event_date) si quedaron de pruebas anteriores
        await pool.query(`
            DELETE FROM commanders a USING commanders b
            WHERE a.ctid < b.ctid 
              AND TRIM(a.id) = TRIM(b.id) 
              AND TRIM(COALESCE(a.event_date, '2026-11-06')) = TRIM(COALESCE(b.event_date, '2026-11-06'));
        `).catch(() => {});

        // 2. Aseguramos que la clave primaria permita repetir ID en distintas fechas de evento
        await pool.query(`
            ALTER TABLE commanders DROP CONSTRAINT IF EXISTS commanders_pkey;
            ALTER TABLE commanders ADD PRIMARY KEY (id, event_date);
        `).catch(() => {});

        // 3. Devolvemos la fecha real de cada comandante (usando '2026-11-06' solo si estuviera vacía)
        const queryText = `
            SELECT id, name, status, chat, day1, day2, day3, 
                   COALESCE(NULLIF(TRIM(event_date), ''), '2026-11-06') AS event_date 
            FROM commanders 
            ORDER BY id ASC
        `;
        const result = await pool.query(queryText);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});



app.get('/api/blacklist', async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM blacklist ORDER BY id DESC");
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
app.get('/api/events', async (req, res) => {
    try {
        await pool.query("CREATE TABLE IF NOT EXISTS events (event_date VARCHAR(50) PRIMARY KEY)");
        await pool.query("INSERT INTO events (event_date) VALUES ('2026-11-06') ON CONFLICT DO NOTHING");
        const result = await pool.query("SELECT event_date FROM events ORDER BY event_date ASC");
        res.json(result.rows.map(r => r.event_date));
    } catch (e) {
        res.json(['2026-11-06']);
    }
});

// LA RUTA INYECTADA AQUÍ EN MEDIO:
app.post('/api/forzar-respaldo-manual', (req, res) => {
    console.log("⚡ Señal recibida por HTTP. Forzando liberación visual inmediata de la pantalla.");
    
    // Rompemos el atasco visual respondiendo al teléfono en el acto antes de procesar internet
    res.status(200).json({ success: true });
    
    // Despachamos la consulta a la base de datos de forma paralela en segundo plano sin colgar el botón
    setTimeout(() => {
        enviarRespaldoADiscord(`Manual HTTP - Operador: ${req.body.user || 'Héctor'}`);
    }, 10);
});



io.on('connection', (socket) => {
    console.log('🔗 Conectado:', socket.id);
    // ESCUCHADOR MANUAL INYECTADO: Recibe la señal del botón del móvil y ejecuta la exportación inmediata hacia Discord
    socket.on('forzar_respaldo_manual', async (data, callback) => {
        console.log("⚡ Señal de respaldo manual recibida desde el panel de Héctor.");
        const resultado = await enviarRespaldoADiscord(`Manual - Operador: ${data.user || 'Héctor'}`);
        if (typeof callback === 'function') {
            callback(resultado);
        }
    });
            socket.on('add_new_commander_cloud', async (data) => {
        try {
            const id = String(data.id || data.commander_id || data.identity_no).trim();
            const { name } = data;
            const event_date = String(data.event_date || '2026-11-06').trim();
            
            if (!id || !name) return console.warn("⚠️ Campos críticos ausentes en add_new_commander_cloud.");

            // Permitimos que el mismo ID exista en distintas fechas de evento
            await pool.query(`
                ALTER TABLE commanders DROP CONSTRAINT IF EXISTS commanders_pkey;
                ALTER TABLE commanders ADD PRIMARY KEY (id, event_date);
            `).catch(() => {});

            // Comprobamos si el ID ya está registrado EN ESTE EVENTO concreto
            const existe = await pool.query(
                "SELECT name FROM commanders WHERE TRIM(id) = $1 AND TRIM(event_date) = $2", 
                [id, event_date]
            );
            
            if (existe.rows.length > 0) {
                socket.emit('commander_id_duplicate', { 
                    id: id, 
                    existingName: existe.rows[0].name 
                });
                return;
            }

            // Si es nuevo en este evento, lo guardamos con su fecha
            const queryText = `
                INSERT INTO commanders (id, name, event_date, status, chat, day1, day2, day3) 
                VALUES ($1, $2, $3, 'Pending', 'Out', 0, 0, 0)
                ON CONFLICT (id, event_date) DO NOTHING
            `;

            await pool.query(queryText, [id, name, event_date]);
            io.emit('commander_synchronized');
        } catch (e) { 
            console.error("❌ Error crítico en add_new_commander_cloud:", e); 
        }
    });

    
        // ELIMINAR COMANDANTE DE LA LISTA Y BASE DE DATOS
    socket.on('delete_commander_cloud', async (data) => {
        try {
            const id = String(data.id || data.commander_id).trim();
            const event_date = String(data.event_date || '2026-11-06').trim();
            if (!id) return;
            await pool.query("DELETE FROM commanders WHERE TRIM(id) = $1 AND TRIM(event_date) = $2", [id, event_date]);
            console.log(`🗑️ Comandante eliminado (${event_date}): ${id}`);
            io.emit('commander_synchronized');
        } catch (e) {
            console.error("❌ Error eliminando comandante:", e);
        }
    });

        // ELIMINAR UN EVENTO COMPLETO DE LA BASE DE DATOS
    socket.on('delete_event_cloud', async (data) => {
        try {
            const eventDate = String(data.date || data.event_date).trim();
            if (!eventDate) return;
            await pool.query("DELETE FROM commanders WHERE TRIM(event_date) = $1", [eventDate]);
            await pool.query("DELETE FROM events WHERE TRIM(event_date) = $1", [eventDate]).catch(() => {});
            console.log(`🗑️ Evento eliminado de la nube: ${eventDate}`);
            io.emit('commander_synchronized');
        } catch (e) {
            console.error("❌ Error eliminando evento:", e);
        }
    });
    
        // GUARDAR NUEVO EVENTO EN LA NUBE
    socket.on('add_new_event_cloud', async (data) => {
        try {
            const eventDate = String(data.date || data.event_date).trim();
            if (!eventDate) return;
            await pool.query("CREATE TABLE IF NOT EXISTS events (event_date VARCHAR(50) PRIMARY KEY)");
            await pool.query("INSERT INTO events (event_date) VALUES ($1) ON CONFLICT DO NOTHING", [eventDate]);
            console.log(`📅 Evento guardado en la nube: ${eventDate}`);
            io.emit('commander_synchronized');
        } catch (e) {
            console.error("❌ Error guardando evento:", e);
        }
    });
    

        socket.on('update_commander_data', async (data) => {
        try {
            const commander_id = String(data.commander_id || data.id || data.identity_no).trim();
            const event_date = String(data.event_date || '2026-11-06').trim();
            const { field, value } = data;
            
            if (!commander_id || !field) return console.warn("⚠️ Operación abortada: Parámetros insuficientes.");

            let databaseField = field;
            if (field === 'day1_packs') databaseField = 'day1';
            if (field === 'day2_packs') databaseField = 'day2';
            if (field === 'day3_packs') databaseField = 'day3';

            const safeValue = (typeof value === 'string') ? value.toLowerCase().trim() : value;

            await pool.query(
                `UPDATE commanders SET ${databaseField} = $1 WHERE TRIM(id) = $2 AND TRIM(event_date) = $3`, 
                [safeValue, commander_id, event_date]
            );
            
            io.emit('commander_synchronized');
        } catch (e) {
            console.error("❌ Error crítico en update_commander_data:", e);
        }
    });

});



