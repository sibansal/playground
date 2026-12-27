/* Infrastructure labs: Dockerfile and AWS access. Sizes and times are illustrative. */
(function (global) {
  'use strict';
  const lab = (l) => global.Sprint.lab(l);
  const line = (text, cls) => ({ text, cls });
  const ok = (t) => line(t, 'ok');
  const bad = (t) => line(t, 'no');
  const check = (rows) => ({ ok: rows.every((x) => x[0]), log: rows.map((x) => (x[0] ? ok(x[1]) : bad(x[2]))) });

  lab({ id: 'layer-cake', icon: '🐳', name: 'Layer Cake', topic: 'Multi-stage Docker builds',
    goal: 'A one-line code change must rebuild fast, ship a small image and leak no secret.',
    controls: [
      { key: 'copy', label: 'Dockerfile order', options: ['COPY . then npm ci', 'COPY package files, npm ci, then COPY .'] },
      { key: 'stages', label: 'Final image', options: ['the build image itself', 'a slim runtime stage'] },
      { key: 'secret', label: 'Database password', options: ['ENV in the Dockerfile', 'given when the container runs'] },
    ],
    answer: { copy: 'COPY package files, npm ci, then COPY .', stages: 'a slim runtime stage', secret: 'given when the container runs' },
    lesson: 'Order layers from rarely changed to often changed, copy only build output into the last stage, and keep secrets out of images.',
    run(p) {
      return check([[p.copy !== 'COPY . then npm ci', 'npm ci layer is cached: rebuild in seconds', 'Every code change reinstalls all packages'],
        [p.stages === 'a slim runtime stage', 'Image holds only what runs', 'Compilers and dev packages ship to production'],
        [p.secret !== 'ENV in the Dockerfile', 'No password in the image', 'Anyone with the image can read the password']]);
    } });

  lab({ id: 'port-patrol', icon: '☁️', name: 'Port Patrol', topic: 'Security groups, IAM and S3',
    goal: 'Customers can use the API, and nothing else is open to the world.',
    controls: [
      { key: 'web', label: 'API port 443 accepts', options: ['anyone', 'your IP only'] },
      { key: 'db', label: 'RDS port 5432 accepts', options: ['anyone', 'the app’s security group'] },
      { key: 'ssh', label: 'SSH port 22 accepts', options: ['anyone', 'your IP only'] },
      { key: 's3', label: 'Uploaded files', options: ['public bucket', 'private bucket with presigned URLs'] },
      { key: 'creds', label: 'The app reaches AWS with', options: ['access keys in .env', 'an IAM role'] },
    ],
    answer: { web: 'anyone', db: 'the app’s security group', ssh: 'your IP only', s3: 'private bucket with presigned URLs', creds: 'an IAM role' },
    lesson: 'Open only the public door. Refer to security groups instead of addresses, and use roles so there are no long-lived keys.',
    run(p) {
      return check([[p.web === 'anyone', 'Customers reach the API', 'Customers cannot connect'],
        [p.db !== 'anyone', 'Database reachable only from the app', 'The internet can try passwords on your database'],
        [p.ssh !== 'anyone', 'SSH limited to you', 'Bots hammer port 22'],
        [p.s3 !== 'public bucket', 'Each download link expires', 'Anyone who finds the URL reads the file'],
        [p.creds === 'an IAM role', 'Short-lived credentials, rotated for you', 'A leaked .env gives lasting access']]);
    } });
})(typeof window !== 'undefined' ? window : globalThis);
