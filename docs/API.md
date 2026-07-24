# AnonConnect API & Socket.IO Reference

Base URL: `https://api.yourdomain.com` (or `http://localhost:3005`)

## REST

### `GET /api/health`
Health check.

### `GET /api/interests`
```json
{ "interests": ["movies", "gaming", "coding", "music", "sports"] }
```

### `POST /api/session`
Body: `{ "sessionId"?: string, "language"?: string, "country"?: string }`  
Returns: `{ sessionId, userId, country }`

### `GET /api/stats/public`
`{ totalUsers, totalChats, activeChats }`

### `GET /api/chat/:chatId/transcript?sessionId=`
Returns messages for a chat the session participated in.

### Admin (header `x-admin-secret`)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/admin/dashboard` | Counters |
| GET | `/api/admin/reports` | Reports list |
| PATCH | `/api/admin/reports/:id` | Update status |
| GET | `/api/admin/users` | Recent users |
| GET | `/api/admin/chats` | Active chats |
| GET | `/api/admin/banned` | Banned IPs/users |
| POST | `/api/admin/ban` | Ban user `{ userId, reason }` |
| POST | `/api/admin/unban` | Unban `{ userId?, ipHash? }` |
| GET | `/api/admin/analytics` | Daily / country / peak hours |

## Socket.IO events

### Client → Server

| Event | Payload |
|-------|---------|
| `user_joined` | `{ sessionId, language?, country? }` |
| `join_queue` | `{ interests?: string[], language? }` |
| `send_message` | `{ chatId, message }` |
| `typing` | `{ chatId, isTyping }` |
| `message_read` | `{ chatId, messageId }` |
| `disconnect_chat` | — |
| `next_user` | `{ interests?, language? }` |
| `report_user` | `{ reason, details? }` |
| `block_user` | — |

### Server → Client

| Event | Payload |
|-------|---------|
| `user_joined` | `{ userId, sessionId, country }` |
| `searching` | `{ usersOnline, avgWaitSeconds }` |
| `stats` | `{ usersOnline, avgWaitSeconds }` |
| `stranger_connected` / `match_found` | `{ chatId, stranger, sharedInterests }` |
| `message_received` | `{ id, chatId, senderId, message, createdAt, self }` |
| `stranger_typing` | `{ isTyping }` |
| `message_read` | `{ messageId }` |
| `chat_ended` | `{ reason }` |
| `error_message` | `{ message, code? }` |
| `report_submitted` | `{ ok: true }` |

## Matchmaking (no Redis)

In-memory queues on a **single** API process:

1. Same interest + language  
2. Same interest, any language  
3. After 10s → anyone  

Suitable for shared hosting. Scale-out later by adding Redis.
