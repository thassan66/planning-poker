import fs from "fs";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*"
  }
});

const rooms = new Map();
const clientDir = path.resolve(__dirname, "../dist");
const hasBuiltClient = fs.existsSync(clientDir);
const port = Number(process.env.PORT) || 3001;

function sanitizeRoomId(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 12);
}

function sanitizeName(value, fallback) {
  const cleaned = String(value || "").trim().replace(/\s+/g, " ").slice(0, 24);
  return cleaned || fallback;
}

function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      roomId,
      revealed: false,
      round: 1,
      topic: "What are we estimating?",
      hostId: null,
      createdAt: Date.now(),
      participants: new Map()
    });
  }

  return rooms.get(roomId);
}

function getSerializedRoom(room) {
  const participants = Array.from(room.participants.values())
    .sort((left, right) => left.joinedAt - right.joinedAt)
    .map((participant) => ({
      userId: participant.userId,
      name: participant.name,
      vote: participant.vote,
      joinedAt: participant.joinedAt
    }));

  return {
    roomId: room.roomId,
    revealed: room.revealed,
    round: room.round,
    topic: room.topic,
    hostId: room.hostId,
    participants
  };
}

function broadcastRoom(roomId) {
  const room = rooms.get(roomId);

  if (!room) {
    return;
  }

  io.to(roomId).emit("room:state", getSerializedRoom(room));
}

function removeParticipantIfCurrent(roomId, userId, socketId) {
  const room = rooms.get(roomId);

  if (!room) {
    return;
  }

  const participant = room.participants.get(userId);

  if (!participant || participant.socketId !== socketId) {
    return;
  }

  room.participants.delete(userId);

  if (room.participants.size === 0) {
    rooms.delete(roomId);
    return;
  }

  if (room.hostId === userId) {
    room.hostId = Array.from(room.participants.values())
      .sort((left, right) => left.joinedAt - right.joinedAt)[0]?.userId ?? null;
  }

  broadcastRoom(roomId);
}

function isHost(room, userId) {
  return Boolean(room && userId && room.hostId === userId);
}

io.on("connection", (socket) => {
  socket.on("room:join", ({ roomId, userId, name }) => {
    const normalizedRoomId = sanitizeRoomId(roomId);
    const normalizedUserId = String(userId || "").trim();

    if (!normalizedRoomId || !normalizedUserId) {
      socket.emit("room:error", "Invalid room or player information.");
      return;
    }

    const room = getOrCreateRoom(normalizedRoomId);
    const existing = room.participants.get(normalizedUserId);
    const fallbackName = `Player ${normalizedUserId.slice(-4)}`;
    const isSameSession =
      socket.data.roomId === normalizedRoomId &&
      socket.data.userId === normalizedUserId;

    if (!isSameSession && socket.data.roomId && socket.data.userId) {
      socket.leave(socket.data.roomId);
      removeParticipantIfCurrent(socket.data.roomId, socket.data.userId, socket.id);
    }

    if (!room.hostId) {
      room.hostId = normalizedUserId;
    }

    room.participants.set(normalizedUserId, {
      userId: normalizedUserId,
      socketId: socket.id,
      name: sanitizeName(name, fallbackName),
      vote: existing?.vote ?? null,
      joinedAt: existing?.joinedAt ?? Date.now()
    });

    socket.data.roomId = normalizedRoomId;
    socket.data.userId = normalizedUserId;
    socket.join(normalizedRoomId);
    broadcastRoom(normalizedRoomId);
  });

  socket.on("room:update-profile", ({ roomId, userId, name }) => {
    const normalizedRoomId = sanitizeRoomId(roomId);
    const normalizedUserId = String(userId || "").trim();
    const room = rooms.get(normalizedRoomId);
    const participant = room?.participants.get(normalizedUserId);

    if (!participant) {
      return;
    }

    participant.name = sanitizeName(name, participant.name);
    broadcastRoom(normalizedRoomId);
  });

  socket.on("room:update-topic", ({ roomId, userId, topic }) => {
    const normalizedRoomId = sanitizeRoomId(roomId);
    const normalizedUserId = String(userId || "").trim();
    const room = rooms.get(normalizedRoomId);

    if (!isHost(room, normalizedUserId)) {
      return;
    }

    room.topic = String(topic || "").trim().slice(0, 120) || "What are we estimating?";
    broadcastRoom(normalizedRoomId);
  });

  socket.on("room:leave", ({ roomId, userId }) => {
    const normalizedRoomId = sanitizeRoomId(roomId);
    const normalizedUserId = String(userId || "").trim();

    socket.leave(normalizedRoomId);
    removeParticipantIfCurrent(normalizedRoomId, normalizedUserId, socket.id);
    socket.data.roomId = undefined;
    socket.data.userId = undefined;
  });

  socket.on("room:vote", ({ roomId, userId, value }) => {
    const normalizedRoomId = sanitizeRoomId(roomId);
    const normalizedUserId = String(userId || "").trim();
    const room = rooms.get(normalizedRoomId);
    const participant = room?.participants.get(normalizedUserId);

    if (!participant || room.revealed) {
      return;
    }

    participant.vote = value ?? null;
    broadcastRoom(normalizedRoomId);
  });

  socket.on("room:reveal", ({ roomId, userId }) => {
    const normalizedRoomId = sanitizeRoomId(roomId);
    const normalizedUserId = String(userId || "").trim();
    const room = rooms.get(normalizedRoomId);

    if (!isHost(room, normalizedUserId)) {
      return;
    }

    room.revealed = true;
    broadcastRoom(normalizedRoomId);
  });

  socket.on("room:reset", ({ roomId, userId }) => {
    console.log(`[DEBUG] -> Reset requested for room: ${roomId} by user: ${userId}`);
    
    try {
      const normalizedRoomId = sanitizeRoomId(roomId);
      const normalizedUserId = String(userId || "").trim();
      const room = rooms.get(normalizedRoomId);

      if (!room) {
        console.log("[DEBUG] -> Error: Room not found.");
        return;
      }

      if (!isHost(room, normalizedUserId)) {
        console.log("[DEBUG] -> Error: User is not the host. Reset rejected.");
        return;
      }

      console.log("[DEBUG] -> Host verified. Processing history...");
      
      // 🔥 FIX: Convert the participants Map to a regular Array first!
      const participantsArray = Array.from(room.participants.values());
      
      // 1. Calculate History DATA BEFORE resetting votes
      if (room.revealed) {
        // Now we can safely use .map() and .filter() on our new array
        const votes = participantsArray.map(p => parseFloat(p.vote)).filter(v => !isNaN(v));
        const avg = votes.length ? (votes.reduce((a, b) => a + b, 0) / votes.length).toFixed(1) : "—";
        
        if (!room.history) room.history = [];
        
        const voteCount = participantsArray.filter(p => p.vote !== null).length; 

        room.history.push({
          topic: room.topic || "Untitled Topic",
          average: avg,
          participantCount: voteCount
        });
        console.log("[DEBUG] -> History successfully saved!");
      }

      // 2. Now it is safe to reset the room state
      room.revealed = false;
      if (typeof room.round === 'number') room.round += 1;
      
      room.participants.forEach((participant) => {
        participant.vote = null;
      });
      
      console.log("[DEBUG] -> Room wiped. Broadcasting to clients...");
      broadcastRoom(normalizedRoomId);

    } catch (error) {
      console.error("🔥 CRASH in room:reset function:", error);
    }
  });

  // Add this listener to serve the history when the frontend asks for it:
 socket.on("room:get-history", ({ roomId }) => {
    console.log(`2. BACKEND: History requested for room: ${roomId}`);
    
    const normalizedRoomId = sanitizeRoomId(roomId); 
    const room = rooms.get(normalizedRoomId); 
    
    if (!room) {
      console.log(`2. BACKEND: Uh oh, room ${normalizedRoomId} not found in memory!`);
    } else {
      console.log(`2. BACKEND: Room found! History contains ${room.history ? room.history.length : 0} items.`);
    }

    socket.emit("room:history-state", room?.history || []);
  });
  
  socket.on("disconnect", () => {
    if (socket.data.roomId && socket.data.userId) {
      removeParticipantIfCurrent(socket.data.roomId, socket.data.userId, socket.id);
    }
  });
});

app.get("/health", (_request, response) => {
  response.json({
    ok: true,
    rooms: rooms.size
  });
});

if (hasBuiltClient) {
  app.use(express.static(clientDir));
  app.get("*", (_request, response) => {
    response.sendFile(path.join(clientDir, "index.html"));
  });
}

server.listen(port, () => {
  console.log(`Planning Poker server listening on http://localhost:${port}`);
});
