const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { Server } = require('socket.io');
const { registerHandlers } = require('./socket/handlers');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

registerHandlers(io);

app.get('/health', (req, res) => res.json({ ok: true }));

// `public/` holds the built client (see server/package.json "build" script). It is bundled
// alongside this server so the whole app deploys as a single self-contained unit (e.g. to a
// single Zoho Catalyst AppSail service).
const clientDist = path.join(__dirname, '..', 'public');
const hasClientBuild = fs.existsSync(path.join(clientDist, 'index.html'));
if (hasClientBuild) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/socket.io') || req.path === '/health') return next();
    res.sendFile(path.join(clientDist, 'index.html'), (err) => {
      if (err) next(err);
    });
  });
} else {
  console.warn('No client build found in server/public - run `npm run build` first for a full deploy.');
}

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Rummy server listening on port ${PORT}`);
});
