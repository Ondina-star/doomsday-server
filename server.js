const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { Pool } = require('pg');
const cors = require('cors');
require('dotenv').config();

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

// Inicialización automática y única de tablas en PostgreSQL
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
        await pool.query(`
            ALTER TABLE commanders DROP CONSTRAINT IF EXISTS commanders_pkey;
            ALTER TABLE commanders ADD PRIMARY KEY (id, event_date);
        `).catch(() => {});
        console.log("✅ Base de datos y tablas inicializadas correctamente.");
    } catch (err) {
        console.error("❌ Error inicializando tablas:", err.message || err);
    }
}
initDatabase();

// Ruta Health Check indispensable para Render
app.get('/', (req, res) => {
    res.status(200).send("OK");
});

app.get('/api/commanders', async (req, res) => {
    try {
        await pool.query(`
            DELETE FROM commanders a USING commanders b
            WHERE a.ctid < b.ctid 
              AND TRIM(a.id) = TRIM(b.id) 
              AND TRIM(COALESCE(a.event_date, '2026-11-06')) = TRIM(COALESCE(b.event_date, '2026-11-06'));
        `).catch(() => {});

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
        const result = await pool.query("SELECT event_date FROM events ORDER BY event_date ASC");
        res.json(result.rows.map(r => r.event_date));
    } catch (e) {
        res.json(['2026-11-06']);
    }
});
io.on('connection', (socket) => {
    console.log('🔗 Conectado:', socket.id);

    socket.on('add_new_commander_cloud', async (data) => {
        try {
            const id = String(data.id || data.commander_id || data.identity_no).trim();
            const { name } = data;
            const event_date = String(data.event_date || '2026-11-06').trim();
            
            if (!id || !name) return;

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

    socket.on('add_new_event_cloud', async (data) => {
        try {
            const eventDate = String(data.date || data.event_date).trim();
            if (!eventDate) return;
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
            
            if (!commander_id || !field) return;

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

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`☢️ Antenas encendidas. Doomsday Servidor escuchando en puerto: ${PORT}`);
});
