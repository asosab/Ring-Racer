// Install as nodeLab/routes/ring-racer.js. The game lives beside nodeLab.
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const {spawn} = require('child_process');

const router = express.Router();
const root = path.resolve(__dirname, '../../ring-racer');
const python = path.resolve(__dirname, '../../ring-racer-venv/bin/python');
const port = 18767;
const mongoUri = process.env.CONTABO_URI || process.env.MONGO_URI;
let child;
let stopping = false;

function startGame() {
  if (stopping || !fs.existsSync(python) || !fs.existsSync(path.join(root, 'server.py')) || !mongoUri) return;
  child = spawn(python, ['server.py'], {cwd:root, stdio:'ignore', env:{
    PATH:process.env.PATH, PORT:String(port), RING_RACER_HOST:'127.0.0.1',
    RING_RACER_MONGO_URI:mongoUri, RING_RACER_QUIET:'1'
  }});
  child.on('error', () => console.log('[RingRacer] No se pudo iniciar el juego'));
  child.on('exit', () => {if (!stopping) setTimeout(startGame, 5000).unref();});
}
startGame();
process.on('exit', () => {stopping = true; if (child) child.kill();});

router.use((req, res) => {
  if (!req.originalUrl.split('?')[0].endsWith('/') && req.url === '/') {
    return res.redirect(req.baseUrl + '/');
  }
  const body = req.method === 'POST' ? Buffer.from(JSON.stringify(req.body || {})) : null;
  const headers = body ? {'content-type':'application/json', 'content-length':body.length} : {};
  const upstream = http.request({hostname:'127.0.0.1', port, path:req.url, method:req.method, headers}, response => {
    res.status(response.statusCode);
    for (const name of ['content-type','content-length','cache-control','location']) {
      if (response.headers[name]) res.setHeader(name, response.headers[name]);
    }
    response.pipe(res);
  });
  upstream.on('error', () => {if (!res.headersSent) res.status(503).send('Ring Racer está iniciando.'); else res.end();});
  if (body) upstream.write(body);
  upstream.end();
});

module.exports = router;
