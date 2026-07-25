#!/usr/bin/env node
/**
 * Generate a MusicKit developer token (JWT) for the WEB deployment.
 *
 * The Electron app signs this token on the fly in the main process; a static
 * website can't hold your .p8 private key, so instead you pre-sign a token
 * locally and set it as VITE_APPLE_DEVELOPER_TOKEN in Vercel/Netlify.
 *
 * Usage:
 *   1. Put your AuthKey_XXXXXXXX.p8 file in the project root
 *   2. Set APPLE_TEAM_ID and APPLE_KEY_ID in .env
 *   3. Run: npm run apple-token
 *   4. Copy the printed token into your host's env vars
 *
 * Tokens are valid for 180 days (Apple's maximum) — regenerate before expiry.
 */

const fs = require('node:fs');
const path = require('node:path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const jwt = require('jsonwebtoken');

const teamId = process.env.APPLE_TEAM_ID;
const keyId = process.env.APPLE_KEY_ID;

if (!teamId || !keyId) {
  console.error('Missing APPLE_TEAM_ID / APPLE_KEY_ID in .env — see APPLE_MUSIC_SETUP.md');
  process.exit(1);
}

const projectRoot = path.join(__dirname, '..');
const keyFiles = fs.readdirSync(projectRoot).filter((f) => f.endsWith('.p8'));
if (keyFiles.length === 0) {
  console.error('No .p8 key file found in the project root — download it from your Apple Developer account.');
  process.exit(1);
}

const privateKey = fs.readFileSync(path.join(projectRoot, keyFiles[0]), 'utf8');

const token = jwt.sign({}, privateKey, {
  algorithm: 'ES256',
  expiresIn: '180d',
  issuer: teamId,
  header: { alg: 'ES256', kid: keyId },
});

console.log('\nYour MusicKit developer token (valid 180 days):\n');
console.log(token);
console.log('\nSet this as VITE_APPLE_DEVELOPER_TOKEN in Vercel/Netlify (and .env for local web preview).\n');
