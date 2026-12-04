require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const readline = require('node:readline');
const { createInterface } = require('node:readline/promises');
const User = require('../models/User');

async function promptForCredentials() {
  if (!process.stdin.isTTY) return { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };

  const interface = createInterface({ input: process.stdin, output: process.stdout });
  const email = await interface.question('Admin email: ');
  interface.close();

  process.stdout.write('Admin password: ');
  readline.emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  const password = await new Promise((resolve, reject) => {
    let value = '';
    const cleanup = () => {
      process.stdin.removeListener('keypress', onKey);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
    };
    const onKey = (character, key) => {
      if (key?.ctrl && key.name === 'c') {
        cleanup();
        reject(new Error('Admin seed canceled.'));
      } else if (key?.name === 'return' || key?.name === 'enter') {
        cleanup();
        resolve(value);
      } else if (key?.name === 'backspace') {
        value = value.slice(0, -1);
      } else if (character && !key?.ctrl && !key?.meta) {
        value += character;
      }
    };
    process.stdin.on('keypress', onKey);
  });
  return { email, password };
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI before seeding the admin.');
  const credentials = await promptForCredentials();
  const email = (credentials.email || '').trim().toLowerCase();
  const password = credentials.password;
  if (!email || !password) throw new Error('Admin email and password are required for the one-time seed command.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) throw new Error('Use a valid admin email and a password of at least 8 characters.');
  await mongoose.connect(process.env.MONGODB_URI);
  const otherAdmin = await User.exists({ role: 'admin', email: { $ne: email } });
  if (otherAdmin) throw new Error('A different admin account already exists. Resolve it before seeding another admin.');

  const hash = await bcrypt.hash(password, 12);
  const user = await User.findOne({ email });
  if (user) {
    user.password = hash;
    user.role = 'admin';
    user.permissions = [];
    await user.save();
    console.log('Admin account updated in MongoDB.');
  } else {
    await User.create({ name: 'Administrator', email, password: hash, role: 'admin' });
    console.log('Admin account created in MongoDB.');
  }
  await mongoose.disconnect();
}

main().catch(error => { console.error(error.message); process.exitCode = 1; mongoose.disconnect().catch(() => {}); });
