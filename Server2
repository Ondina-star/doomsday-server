function toggleStatus(idKey) {
            if (isViewerMode) return;
            let list = eventsData[currentEvent] || [];
            let realMember = list.find(m => String(m.id || m.identity_no) === String(idKey));
            if (!realMember) return;
            
            let nextStatus = "Pending";
            if (realMember.status === "Pending") nextStatus = "Confirmed";
            else if (realMember.status === "Confirmed") nextStatus = "Waitlist";
            else nextStatus = "Pending";
            
            realMember.status = nextStatus;
            if (socket && socket.connected) {
                socket.emit("update_commander_data", { commander_id: idKey, field: "status", value: nextStatus, event_date: currentEvent });
            }
            renderApp();
        }

        function toggleChat(idKey) {
            if (isViewerMode) return;
            let list = eventsData[currentEvent] || [];
            let realMember = list.find(m => String(m.id || m.identity_no) === String(idKey));
            if (!realMember) return;
            
            realMember.chat = realMember.chat === "In Chat" ? "Out" : "In Chat";
            if (socket && socket.connected) {
                socket.emit('update_commander_data', { commander_id: idKey, field: 'chat', value: realMember.chat, event_date: currentEvent });
            }
            renderApp();
        }

        function updateDice(idKey, day, change) {
            if (isViewerMode) return;
            let list = eventsData[currentEvent] || [];
            let realMember = list.find(m => String(m.id || m.identity_no) === String(idKey));
            if (!realMember) return;
            
            let fieldName = day === 1 ? "day1" : (day === 2 ? "day2" : "day3");
            if (day === 1) realMember.day1 = Math.max(0, (realMember.day1 || 0) + change);
            if (day === 2) realMember.day2 = Math.max(0, (realMember.day2 || 0) + change);
            if (day === 3) realMember.day3 = Math.max(0, (realMember.day3 || 0) + change);
            
            let targetValue = day === 1 ? realMember.day1 : (day === 2 ? realMember.day2 : realMember.day3);
            if (socket && socket.connected) {
                socket.emit('update_commander_data', { commander_id: idKey, field: fieldName, value: targetValue, event_date: currentEvent });
            }
            renderApp();
        }

        function deleteMember(idKey, memberName) {
            if (isViewerMode) return;
            if (!confirm(`⚠️ ¿Seguro que quieres eliminar a "${memberName}" (ID: ${idKey}) de la lista?`)) return;

            if (eventsData[currentEvent]) {
                eventsData[currentEvent] = eventsData[currentEvent].filter(m => String(m.id || m.identity_no).trim() !== String(idKey).trim());
            }

            if (socket && socket.connected) {
                socket.emit('delete_commander_cloud', { id: idKey, event_date: currentEvent });
            }

            renderApp();
        }


        function switchEvent() { currentEvent = document.getElementById("event-selector").value; renderApp(); }
        function setFilter(type) { activeFilter = type; renderApp(); }

        function escapeHTML(str) {
            if (!str) return "";
            return str.replace(/&/g, "&amp;")
                      .replace(/</g, "&lt;")
                      .replace(/>/g, "&gt;")
                      .replace(/"/g, "&quot;")
                      .replace(/'/g, "'");
        }
        function renderApp() {
            const body = document.getElementById("member-table-body");
            if(!body) return;
            body.innerHTML = "";
            let list = eventsData[currentEvent] || [];
            let searchEl = document.getElementById("search-input");
            let searchQuery = searchEl ? searchEl.value.toLowerCase().trim() : "";
            
            let cutoffEl = document.getElementById("pack-cutoff-input");
            let cutoffVal = cutoffEl ? cutoffEl.value : "";
            let checkCutoff = cutoffVal !== "";
            let maxCutoff = parseInt(cutoffVal) || 0;
            
            const chatCountEl = document.getElementById("global-chat-count");
            if(chatCountEl) {
                chatCountEl.innerText = list.filter(m => (m.status || "").toLowerCase().trim() === "confirmed").length;
            }
            
            const listUI = document.getElementById("blacklist-ui-list");
            if(listUI) {
                listUI.innerHTML = "";
                blacklist.forEach(b => { 
                    listUI.innerHTML += `<li>☠️ <strong>${escapeHTML(b.id || b.identity_no)}</strong> - Blacklisted</li>`; 
                });
            }
            
            list.forEach((m) => {
                let d1 = parseInt(m.day1 !== undefined ? m.day1 : m.day1_packs) || 0;
                let d2 = parseInt(m.day2 !== undefined ? m.day2 : m.day2_packs) || 0;
                let d3 = parseInt(m.day3 !== undefined ? m.day3 : m.day3_packs) || 0;
                let totalPacks = d1 + d2 + d3;
                
                let rawId = m.id || m.identity_no || "";
                let rawName = m.name || m.commander_name || "";
                
                let safeId = escapeHTML(rawId);
                let safeName = escapeHTML(rawName);
                
                if (searchQuery && !safeId.toLowerCase().includes(searchQuery) && !safeName.toLowerCase().includes(searchQuery)) return;
                if (checkCutoff && totalPacks >= maxCutoff) return;
                
                let filterType = activeFilter.toLowerCase().trim();
                let currentStatus = (m.status || "Pending").toLowerCase().trim();
                let currentChat = (m.chat || "Out").toLowerCase().trim();
                
                if (filterType === "pending" && currentStatus !== "pending") return;
                if (filterType === "confirmed" && currentStatus !== "confirmed") return;
                if (filterType === "canceled" && currentStatus !== "canceled") return;
                if (filterType === "waitlist" && currentStatus !== "waitlist") return;
                if (filterType === "in-chat" && currentChat !== "in chat") return;
                
                let statusBtn, chatBtn, dice1Html, dice2Html, dice3Html, deleteBtnHtml;

                if (isViewerMode) {
                    statusBtn = `<span class="inline-block px-3 py-1 rounded text-xs w-28 uppercase font-mono font-bold ${currentStatus === 'confirmed' ? 'text-emerald-400 bg-emerald-950/40' : currentStatus === 'canceled' ? 'text-slate-400 bg-slate-800/60' : currentStatus === 'waitlist' ? 'text-cyan-400 bg-cyan-950/40' : 'text-rose-400 bg-rose-950/40'}">${currentStatus}</span>`;
                    chatBtn = `<span class="inline-block px-3 py-1 rounded text-xs w-24 uppercase font-mono font-bold ${currentChat === 'in chat' ? 'text-blue-400 bg-blue-950/40' : 'text-slate-400 bg-slate-800/60'}">${currentChat}</span>`;
                    dice1Html = `<span class="font-mono font-bold">${d1}</span>`;
                    dice2Html = `<span class="font-mono font-bold">${d2}</span>`;
                    dice3Html = `<span class="font-mono font-bold">${d3}</span>`;
                    deleteBtnHtml = `<span class="text-gray-600 text-xs">-</span>`;
                } else {
                    statusBtn = (currentStatus === "confirmed") ? `<button onclick="toggleStatus('${safeId}')" class="bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 font-bold px-3 py-1.5 rounded text-xs w-28 uppercase font-mono transition hover:bg-emerald-900/60 shadow">Confirmed</button>` : ((currentStatus === "canceled") ? `<button onclick="toggleStatus('${safeId}')" class="bg-slate-800/80 border border-slate-700/50 text-slate-400 font-bold px-3 py-1.5 rounded text-xs w-28 uppercase font-mono transition hover:bg-slate-700/60 shadow">Canceled</button>` : ((currentStatus === "waitlist") ? `<button onclick="toggleStatus('${safeId}')" class="bg-cyan-950/60 border border-cyan-500/40 text-cyan-400 font-bold px-3 py-1.5 rounded text-xs w-28 uppercase font-mono transition hover:bg-cyan-900/60 shadow">Waitlist</button>` : `<button onclick="toggleStatus('${safeId}')" class="bg-rose-950/60 border border-rose-800/40 text-rose-400 font-bold px-3 py-1.5 rounded text-xs w-28 uppercase font-mono transition hover:bg-rose-900/60 shadow">Pending</button>`));
                    chatBtn = (currentChat === "in chat") ? `<button onclick="toggleChat('${safeId}')" class="bg-blue-950/60 border border-blue-500/40 text-blue-400 font-bold px-3 py-1.5 rounded text-xs w-24 uppercase font-mono transition hover:bg-blue-900/60 shadow">In Chat</button>` : `<button onclick="toggleChat('${safeId}')" class="bg-slate-800/80 border border-slate-700/50 text-slate-400 font-bold px-3 py-1.5 rounded text-xs w-24 uppercase font-mono transition hover:bg-slate-700/60 shadow">Out</button>`;
                    dice1Html = `<button onclick="updateDice('${safeId}',1,-1)" class="bg-gray-800 px-2 text-red-400 font-mono font-bold">-</button> <span class="mx-1 font-mono">${d1}</span> <button onclick="updateDice('${safeId}',1,1)" class="bg-gray-800 px-2 text-green-400 font-mono font-bold">+</button>`;
                    dice2Html = `<button onclick="updateDice('${safeId}',2,-1)" class="bg-gray-800 px-2 text-red-400 font-mono font-bold">-</button> <span class="mx-1 font-mono">${d2}</span> <button onclick="updateDice('${safeId}',2,1)" class="bg-gray-800 px-2 text-green-400 font-mono font-bold">+</button>`;
                    dice3Html = `<button onclick="updateDice('${safeId}',3,-1)" class="bg-gray-800 px-2 text-red-400 font-mono font-bold">-</button> <span class="mx-1 font-mono">${d3}</span> <button onclick="updateDice('${safeId}',3,1)" class="bg-gray-800 px-2 text-green-400 font-mono font-bold">+</button>`;
                    deleteBtnHtml = `<button onclick="deleteMember('${safeId}', '${safeName}')" title="Eliminar miembro" class="bg-red-950/50 hover:bg-red-800/70 border border-red-700/40 text-red-400 px-2.5 py-1 rounded text-xs transition">🗑️</button>`;
                }
                
                body.innerHTML += `<tr>
                    <td class="p-3 font-mono text-yellow-500 font-bold">${safeId}</td>
                    <td class="p-3 font-bold text-gray-100">${safeName}</td>
                    <td class="p-3 text-center">${dice1Html}</td>
                    <td class="p-3 text-center">${dice2Html}</td>
                    <td class="p-3 text-center">${dice3Html}</td>
                    <td class="p-3 text-center">${chatBtn}</td>
                    <td class="p-3 text-center">${statusBtn}</td>
                    <td class="p-3 text-center">${deleteBtnHtml}</td>
                </tr>`;
            });
        }

        function applyFilters() { renderApp(); }

        function ejecutarAltaMiembro() {
            if (isViewerMode) return;
            const id = document.getElementById("new-member-id").value.trim();
            const name = document.getElementById("new-member-name").value.trim();
            const err = document.getElementById("add-member-error");
            if (err) err.classList.add("hidden");

            if (!id || !name) {
                if (err) {
                    err.innerText = "⚠️ Escribe el ID y el Nombre del comandante.";
                    err.classList.remove("hidden");
                }
                return;
            }

            if (blacklist.some(b => String(b.id).trim() === id)) {
                if (err) {
                    err.innerText = "💀 ACCESS DENIED: Blacklisted.";
                    err.classList.remove("hidden");
                }
                return;
            }

            if (!eventsData[currentEvent]) {
                eventsData[currentEvent] = [];
            }

            const rep = eventsData[currentEvent].find(m => String(m.id).trim() === id);
            if (rep) {
                if (err) {
                    err.innerText = "⚠️ AVISO: El ID " + id + " (" + rep.name + ") ya está en la lista del evento.";
                    err.classList.remove("hidden");
                }
                return;
            }

            eventsData[currentEvent].push({
                id: id,
                name: name,
                identity_no: id,
                commander_name: name,
                day1: 0,
                day2: 0,
                day3: 0,
                status: "Pending",
                chat: "Out"
            });
            
            if (socket && socket.connected) {
                socket.emit('add_new_commander_cloud', { id: id, name: name, event_date: currentEvent });
            }


            document.getElementById("new-member-id").value = "";
            document.getElementById("new-member-name").value = "";
            closeModal("add-member-modal");
            renderApp();
        }
    </script>
</body>
</html>
// ==========================================
// ⚡ CONEXIONES EN TIEMPO REAL (SOCKET.IO)
// ==========================================
io.on('connection', (socket) => {
    console.log('🔗 Conectado:', socket.id);

    socket.on('forzar_respaldo_manual', async (data, callback) => {
        const resultado = await enviarRespaldoADiscord(`Manual - Operador: ${data?.user || 'Héctor'}`);
        if (typeof callback === 'function') callback(resultado);
    });

    socket.on('add_new_commander_cloud', async (data) => {
        try {
            const id = String(data.id || data.commander_id || data.identity_no || "").trim();
            const name = String(data.name || data.commander_name || "").trim();
            const event_date = String(data.event_date || '2026-11-06').trim();
            
            if (!id || !name) return;

            await pool.query("INSERT INTO events (event_date) VALUES ($1) ON CONFLICT DO NOTHING", [event_date]);

            const existe = await pool.query(
                "SELECT name FROM commanders WHERE TRIM(id) = $1 AND TRIM(event_date) = $2", 
                [id, event_date]
            );
            
            if (existe.rows.length > 0) {
                socket.emit('commander_id_duplicate', { id, existingName: existe.rows[0].name });
                return;
            }

            await pool.query(
                `INSERT INTO commanders (id, name, event_date, status, chat, day1, day2, day3) 
                 VALUES ($1, $2, $3, 'Pending', 'Out', 0, 0, 0)`,
                [id, name, event_date]
            );
            
            console.log(`✅ Guardado en nube (${event_date}): [${id}] ${name}`);
            io.emit('commander_synchronized');
        } catch (e) { 
            console.error("❌ Error guardando comandante:", e.message); 
        }
    });

    socket.on('update_commander_data', async (data) => {
        try {
            const commander_id = String(data.commander_id || data.id || data.identity_no || "").trim();
            const event_date = String(data.event_date || '2026-11-06').trim();
            const { field, value } = data;
            
            if (!commander_id || !field) return;

            let databaseField = field;
            if (field === 'day1_packs') databaseField = 'day1';
            if (field === 'day2_packs') databaseField = 'day2';
            if (field === 'day3_packs') databaseField = 'day3';

            if (databaseField === 'status' && String(value).toLowerCase() === 'confirmed') {
                const countRes = await pool.query(
                    "SELECT COUNT(*) FROM commanders WHERE TRIM(event_date) = $1 AND LOWER(status) = 'confirmed'",
                    [event_date]
                );
                if (parseInt(countRes.rows[0].count) >= 180) {
                    socket.emit('error_notification', { message: '⚠️ CAPACIDAD MÁXIMA: Ya hay 180 comandantes confirmados.' });
                    return;
                }
            }

            await pool.query(
                `UPDATE commanders SET ${databaseField} = $1 WHERE TRIM(id) = $2 AND TRIM(event_date) = $3`, 
                [value, commander_id, event_date]
            );
            
            io.emit('commander_synchronized');
        } catch (e) {
            console.error("❌ Error actualizando comandante:", e.message);
        }
    });

    socket.on('delete_commander_cloud', async (data) => {
        try {
            const id = String(data.id || data.commander_id || "").trim();
            const event_date = String(data.event_date || '2026-11-06').trim();
            if (!id) return;

            await pool.query("DELETE FROM commanders WHERE TRIM(id) = $1 AND TRIM(event_date) = $2", [id, event_date]);
            io.emit('commander_synchronized');
        } catch (e) {
            console.error("❌ Error eliminando comandante:", e.message);
        }
    });

    socket.on('add_new_event_cloud', async (data) => {
        try {
            const eventDate = String(data.date || data.event_date || "").trim();
            if (!eventDate) return;
            await pool.query("INSERT INTO events (event_date) VALUES ($1) ON CONFLICT DO NOTHING", [eventDate]);
            io.emit('commander_synchronized');
        } catch (e) {
            console.error("❌ Error guardando evento:", e.message);
        }
    });

    socket.on('delete_event_cloud', async (data) => {
        try {
            const eventDate = String(data.date || data.event_date || "").trim();
            if (!eventDate) return;
            await pool.query("DELETE FROM commanders WHERE TRIM(event_date) = $1", [eventDate]);
            await pool.query("DELETE FROM events WHERE TRIM(event_date) = $1", [eventDate]);
            io.emit('commander_synchronized');
        } catch (e) {
            console.error("❌ Error eliminando evento:", e.message);
        }
    });

    socket.on('blacklist_enforcement_cloud', async (data) => {
        try {
            const id = String(data.id || "").trim();
            const name = String(data.name || "").trim();
            const reason = String(data.reason || "Violation of supply purchases").trim();
            if (!id) return;

            await pool.query("INSERT INTO blacklist (id, name, reason) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET name = $2, reason = $3", [id, name, reason]);
            await pool.query("DELETE FROM commanders WHERE TRIM(id) = $1", [id]);
            io.emit('commander_synchronized');
        } catch (e) {
            console.error("❌ Error en blacklist:", e.message);
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`☢️ Antenas encendidas. Doomsday Servidor escuchando en puerto: ${PORT}`);
    initDatabase();
});




                
