require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

async function main() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!process.env.MONGODB_URI || !email || !process.env.ADMIN_PASSWORD) throw new Error('Set MONGODB_URI, ADMIN_EMAIL and ADMIN_PASSWORD first.');
  await mongoose.connect(process.env.MONGODB_URI);
  if (await User.exists({ email })) {
    console.log('Configured admin email is already registered.');
  } else {
    await User.create({ name: 'Administrator', email, password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12), role: 'admin' });
    console.log('Configured admin account registered.');
  }
  await mongoose.disconnect();
}

main().catch(error => { console.error(error.message); process.exitCode = 1; mongoose.disconnect().catch(() => {}); });
