#!/usr/bin/env node
/**
 * Development server startup script with proper process management
 * Handles port conflicts gracefully and ensures single instance
 */

const { spawn, exec } = require('child_process');
const net = require('net');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const PORT = Number(process.env.PORT) || 5000;
const SERVER_SCRIPT = path.join(__dirname, '..', 'src', 'app.js');

let childProcess = null;

function checkPort(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close(() => resolve(true));
    });
    server.listen(port);
  });
}

function killProcessOnPort(port) {
  return new Promise((resolve) => {
    exec(`netstat -ano | findstr :${port}`, (err, stdout) => {
      if (err || !stdout.trim()) {
        resolve();
        return;
      }

      const lines = stdout.trim().split(/\r?\n/);
      const pids = new Set();
      const portRegex = new RegExp(`:${port}\\s`);

      for (const line of lines) {
        if (!portRegex.test(line) || !/LISTENING/i.test(line)) continue;
        const parts = line.trim().split(/\s+/);
        const pid = parts[parts.length - 1];
        if (pid && pid !== '0' && pid !== String(process.pid) && !isNaN(pid)) {
          pids.add(pid);
        }
      }

      if (pids.size === 0) {
        resolve();
        return;
      }

      let remaining = pids.size;
      for (const pid of pids) {
        exec(`taskkill /F /PID ${pid} 2>nul`, () => {
          remaining -= 1;
          if (remaining === 0) {
            setTimeout(resolve, 500);
          }
        });
      }
    });
  });
}

async function main() {
  console.log(`[start-server] Checking port ${PORT}...`);

  const portFree = await checkPort(PORT);

  if (!portFree) {
    console.log(`[start-server] Port ${PORT} in use, attempting to free...`);
    await killProcessOnPort(PORT);
    await new Promise(r => setTimeout(r, 1000));

    const stillBusy = !(await checkPort(PORT));
    if (stillBusy) {
      console.error(`[start-server] Failed to free port ${PORT}`);
      process.exit(1);
    }
  }

  console.log(`[start-server] Starting server on port ${PORT}...`);

  childProcess = spawn('node', [SERVER_SCRIPT], {
    stdio: 'inherit',
    env: { ...process.env, PORT: String(PORT) },
    cwd: path.join(__dirname, '..')
  });

  childProcess.on('error', (err) => {
    console.error('[start-server] Failed to start:', err.message);
    process.exit(1);
  });

  childProcess.on('exit', (code) => {
    console.log(`[start-server] Server exited with code ${code}`);
    process.exit(code || 0);
  });
}

function shutdown(signal) {
  console.log('[start-server] Shutting down...');
  if (childProcess && !childProcess.killed) {
    childProcess.kill(signal);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

main().catch((err) => {
  console.error('[start-server] Startup error:', err.message);
  process.exit(1);
});
