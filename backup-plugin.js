import fs from 'node:fs';
import path from 'node:path';

const BACKUP_DIR = 'D:/Backups/ThaiPlace';
const MAX_BODY_BYTES = 10 * 1024 * 1024;

function atomicWrite(file, body) {
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;

  try {
    fs.writeFileSync(temp, body, {
      encoding: 'utf8',
      flag: 'wx',
    });

    // Verify the temporary backup contains valid JSON.
    JSON.parse(fs.readFileSync(temp, 'utf8'));

    // Replace the destination only after verification.
    fs.renameSync(temp, file);
  } finally {
    try {
      if (fs.existsSync(temp)) {
        fs.unlinkSync(temp);
      }
    } catch (_) {}
  }
}

export default function backupPlugin() {
  return {
    name: 'local-backup',

    configureServer(server) {
      server.middlewares.use('/__backup', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end('Method not allowed');
        }

        let body = '';
        let bytes = 0;
        let tooLarge = false;

        req.on('data', (chunk) => {
          bytes += chunk.length;

          if (bytes > MAX_BODY_BYTES) {
            tooLarge = true;

            if (!res.headersSent) {
              res.statusCode = 413;
              res.end('Backup payload too large');
            }

            req.destroy();
            return;
          }

          body += chunk.toString('utf8');
        });

        req.on('end', () => {
          if (tooLarge) return;

          try {
            const data = JSON.parse(body);

            if (
              !data ||
              typeof data !== 'object' ||
              Array.isArray(data)
            ) {
              throw new Error(
                'Backup must be a JSON object'
              );
            }

            if (Object.keys(data).length === 0) {
              res.statusCode = 400;
              return res.end(
                'Refusing to overwrite backups with empty data'
              );
            }

            fs.mkdirSync(BACKUP_DIR, {
              recursive: true,
            });

            const day = new Date()
              .toISOString()
              .slice(0, 10);

            atomicWrite(
              path.join(BACKUP_DIR, 'latest.json'),
              body
            );

            atomicWrite(
              path.join(
                BACKUP_DIR,
                `backup-${day}.json`
              ),
              body
            );

            res.setHeader('Cache-Control', 'no-store');
            res.end('ok');
          } catch (e) {
            res.statusCode = 500;
            res.end(
              String(e && e.message ? e.message : e)
            );
          }
        });
      });
    },
  };
}