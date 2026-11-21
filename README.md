# RoomVerse — Full-Stack Video Conferencing Application (MERN + WebRTC + Socket.IO)

RoomVerse is a modern, high-performance, real-time video conferencing application built with the MERN stack (MongoDB, Express, React, Node.js), WebRTC peer-to-peer audio/video streaming, and Socket.IO for signaling and live collaboration.

---

## Architecture & Tech Stack

```
┌────────────────────────────────────────────────────────┐
│                   Frontend (React + Vite)              │
│  - React 19 + React Router v7                         │
│  - WebRTC (RTCPeerConnection + MediaStream API)        │
│  - Socket.IO Client                                    │
│  - HTML5 Canvas Collaborative Whiteboard               │
│  - Material UI (@mui/icons-material)                   │
│  - MediaRecorder In-Browser Recording API             │
└───────────────▲────────────────────────▲───────────────┘
                │ WebRTC P2P Mesh        │ Socket.IO Events & REST API
                │ (Audio / Video / Screen)│ (Signaling, Chat, Auth, Polls)
┌───────────────▼────────────────────────▼───────────────┐
│              Backend (Node.js + Express + Socket.IO)   │
│  - Express 5 REST API                                  │
│  - JWT (JSON Web Tokens) Authentication                │
│  - Bcrypt Password Hashing                             │
│  - Socket.IO Real-time Signaling Engine                │
│  - Multer File Upload for Avatars                      │
│  - Nodemailer for Password Reset Token Delivery        │
│  - Mongoose + MongoDB Atlas Database                   │
└────────────────────────────────────────────────────────┘
```

---

## Key Features

### 1. Authentication & Profile Management
- Secure JWT-based authentication with `Bearer` tokens.
- Encrypted password hashing with `bcrypt`.
- Email password reset with time-limited cryptographic tokens (Nodemailer + console logging).
- User profile management with image upload via Multer.
- Protected routes using both HOC (`withAuth`) and `<ProtectedRoute>`.
- Light & Dark theme toggle with persistence in `localStorage`.

### 2. Meeting Management
- Instant unique meeting ID generation in standard `abc-defg-hij` format.
- One-click "Copy Link" and native Web Share integration.
- Host and participant role enforcement with server-side validation.
- Live meeting duration counter and participant count badge.
- Meeting history with timestamps and instant rejoin.

### 3. Real-Time Audio, Video & Screen Sharing (WebRTC)
- Low-latency peer-to-peer audio and video streaming.
- Smooth mute/unmute toggling using track enabling (`track.enabled = false/true`) without stream renegotiation stalls.
- Dynamic responsive video grid (1, 2, 3–4, 5–6, 7+ participants).
- Pinned Speaker Layout: Click any participant tile to pin them to the center stage.
- Mobile front/rear camera switching (`facingMode`).
- Audio input (mic), video input (camera), and audio output (`setSinkId`) device selection.
- Screen sharing with `RTCRtpSender.replaceTrack` for seamless transitions between screen and camera.
- In-call visual banners and presentation indicators.

### 4. Interactive Collaboration & Controls
- Real-time in-call chat with sender tags, timestamps, auto-scroll, quick emoji row, and message deletion.
- Host meeting controls: Host Mute All, Mute Individual, Stop Camera, Kick User, and "End Meeting for All".
- Hand raising with animated badges.
- Live floating emoji reactions (👍, ❤️, 👏, 🎉, 😂).
- Synchronized HTML5 Canvas Whiteboard (Pen, Eraser, Colors, Stroke widths, Clear).
- Interactive Polls & Voting with live percentage visualization.
- In-browser meeting recording (`MediaRecorder` API) with instant WebM video download.

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18.0.0 or higher)
- [npm](https://www.npmjs.com/) (v9.0.0 or higher)
- A running MongoDB instance (or free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster)

---

### Step 1: Environment Configuration

Copy `.env.example` in the project root to `Backend/.env`:

```bash
cp .env.example Backend/.env
```

Review and update the variables in `Backend/.env`:

```env
# Server Configuration
PORT=8000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Database (Replace with your MongoDB connection string)
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/roomverse?retryWrites=true&w=majority

# JWT Authentication
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d

# SMTP Email Configuration (for password reset emails)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
EMAIL_FROM="RoomVerse" <no-reply@roomverse.com>

# WebRTC STUN / TURN Server Configuration
STUN_URL=stun:stun.l.google.com:19302
TURN_URL=
TURN_USERNAME=
TURN_CREDENTIAL=
```

---

### Step 2: Install Dependencies

1. **Backend Dependencies:**
   ```bash
   cd Backend
   npm install
   ```

2. **Frontend Dependencies:**
   ```bash
   cd ../Frontend
   npm install
   ```

---

### Step 3: Run the Application

Open two terminal windows:

**Terminal 1 (Backend Server):**
```bash
cd Backend
npm run dev
# Server runs on http://localhost:8000
```

**Terminal 2 (Frontend Client):**
```bash
cd Frontend
npm run dev
# App runs on http://localhost:5173
```

Navigate to `http://localhost:5173` in your browser.

---

## STUN & TURN Server Setup

WebRTC connects browsers directly using peer-to-peer (P2P). In ~15–20% of networks (e.g. restrictive corporate firewalls, symmetric NATs, cellular data), P2P connections cannot connect directly without a **TURN** (Traversal Using Relays around NAT) relay server.

### Free / Managed Cloud TURN Options
1. **Metered.ca (Recommended for quick testing):**
   - Free 50GB/month TURN relay.
   - Add the credentials to `.env`:
     ```env
     TURN_URL=turn:standard.relay.metered.ca:80
     TURN_USERNAME=your_metered_username
     TURN_CREDENTIAL=your_metered_credential
     ```
2. **Xirsys / Twilio Network Traversal Service:**
   - Provides global TURN edge servers.

### Self-Hosted Coturn Setup (Ubuntu / Debian)
To run your own TURN server:
```bash
sudo apt update && sudo apt install coturn -y

# Configure /etc/turnserver.conf:
listening-port=3478
tls-listening-port=5349
realm=yourdomain.com
fingerprint
lt-cred-mech
user=username:password
```

---

## Production Deployment & HTTPS / WSS Notes

WebRTC APIs (`getUserMedia`, `getDisplayMedia`) and modern browser security **strictly require HTTPS** (or `localhost`).

### Nginx Reverse Proxy with SSL (Let's Encrypt)

```nginx
# /etc/nginx/sites-available/roomverse
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # Frontend Static SPA
    root /var/www/roomverse/Frontend/dist;
    index index.html;
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # Uploaded Avatars
    location /uploads/ {
        proxy_pass http://127.0.0.1:8000;
    }

    # Socket.IO WebSocket (WSS)
    location /socket.io/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## Known Limitations & Next Steps

| Aspect | Current Mesh Architecture | Production SFU Upgrade (Next Step) |
| :--- | :--- | :--- |
| **Network Topology** | **Full Mesh (P2P):** Each participant sends their stream to every other participant ($N \times (N-1)$ connections). | **Selective Forwarding Unit (SFU):** Each peer sends 1 upstream to media server; server forwards downstream ($N$ connections). |
| **Scalability Limit** | Optimal for **2 to 6 participants**. Beyond 6 users, CPU and upstream network bandwidth become a bottleneck. | Supports **50 to 500+ participants** with simulcast / adaptive bitrate. |
| **Recommended SFU Libraries** | — | [Mediasoup](https://mediasoup.org/) or [LiveKit](https://livekit.io/) (Open source WebRTC SFU). |
| **Virtual Backgrounds** | Browser canvas fallback. | MediaPipe Selfie Segmentation (`@mediapipe/tasks-vision`) client WebGL worker. |

---

## License
ISC © 2026 RoomVerse. All rights reserved.

