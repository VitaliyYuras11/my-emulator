import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const tunnelHosts = ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app', '.ngrok.io', '.loca.lt', '.pinggy-free.link', '.pinggy.net'];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'LOCAL_');
  const localDomain = (env.LOCAL_DOMAIN || 'ads-manager.localhost').trim().toLowerCase();
  const port = Number(env.LOCAL_PORT || 5173);
  const httpsEnabled = env.LOCAL_HTTPS === 'true';

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`LOCAL_PORT must be a valid port number; received "${env.LOCAL_PORT}".`);
  }

  const https = httpsEnabled
    ? {
        cert: readFileSync(resolve(process.cwd(), env.LOCAL_HTTPS_CERT || 'certs/localhost.pem')),
        key: readFileSync(resolve(process.cwd(), env.LOCAL_HTTPS_KEY || 'certs/localhost-key.pem')),
      }
    : undefined;
  const protocol = httpsEnabled ? 'https' : 'http';

  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      https,
      open: `${protocol}://${localDomain}${(httpsEnabled ? port === 443 : port === 80) ? '' : `:${port}`}/`,
      allowedHosts: [...tunnelHosts, localDomain],
      proxy: { '/api': 'http://localhost:4000', '/uploads': 'http://localhost:4000' },
    },
  };
});
