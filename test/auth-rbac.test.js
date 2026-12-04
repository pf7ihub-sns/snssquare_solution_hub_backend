const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const authRoutes = require('../routes/auth');
const userRoutes = require('../routes/users');

test('admin and member login use database hashes and database roles', async () => {
  const previous = {
    findOne: User.findOne,
    findById: User.findById,
    exists: User.exists,
    jwtSecret: process.env.JWT_SECRET,
    adminEmail: process.env.ADMIN_EMAIL,
    adminPassword: process.env.ADMIN_PASSWORD
  };
  process.env.JWT_SECRET = 'test-only-jwt-secret';
  process.env.ADMIN_EMAIL = 'member@example.com';
  process.env.ADMIN_PASSWORD = 'wrong-environment-password';

  const admin = { _id: 'admin-id', email: 'admin@example.com', name: 'Admin', role: 'admin', password: await bcrypt.hash('admin-db-password', 12), permissions: [] };
  const member = { _id: 'member-id', email: 'member@example.com', name: 'Member', role: 'member', password: await bcrypt.hash('member-db-password', 12), permissions: [] };
  const legacyMember = {
    _id: 'legacy-id', email: 'legacy@example.com', name: 'Legacy', role: 'member', password: 'legacy-password', permissions: [],
    async save() { this.saved = true; }
  };
  const accounts = [admin, member, legacyMember];
  User.findOne = async ({ email }) => accounts.find(account => account.email === email) || null;
  User.findById = async id => accounts.find(account => account._id === id) || null;
  User.exists = async () => false;

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = (email, password) => fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password })
  });

  try {
    const adminLogin = await login(admin.email, 'admin-db-password');
    assert.equal(adminLogin.status, 200);
    assert.equal((await adminLogin.json()).user.role, 'admin');
    const adminCookie = adminLogin.headers.get('set-cookie').split(';')[0];

    const memberLogin = await login(member.email, 'member-db-password');
    assert.equal(memberLogin.status, 200);
    assert.equal((await memberLogin.json()).user.role, 'member');
    const memberCookie = memberLogin.headers.get('set-cookie').split(';')[0];

    assert.equal((await login(admin.email, 'wrong-environment-password')).status, 401);
    assert.equal((await login(member.email, 'admin-db-password')).status, 401);

    const adminMe = await fetch(`${base}/api/auth/me`, { headers: { Cookie: adminCookie } });
    assert.equal((await adminMe.json()).user.role, 'admin');
    const memberMe = await fetch(`${base}/api/auth/me`, { headers: { Cookie: memberCookie } });
    assert.equal((await memberMe.json()).user.role, 'member');

    const memberUsers = await fetch(`${base}/api/users`, { headers: { Cookie: memberCookie } });
    assert.equal(memberUsers.status, 403);

    const changeAdminPermissions = await fetch(`${base}/api/users/${admin._id}/permissions`, {
      method: 'PUT', headers: { Cookie: adminCookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ permissions: [] })
    });
    assert.equal(changeAdminPermissions.status, 403);

    const changeAdminPassword = await fetch(`${base}/api/users/${admin._id}/password`, {
      method: 'PUT', headers: { Cookie: adminCookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'another-password' })
    });
    assert.equal(changeAdminPassword.status, 403);

    const legacyLogin = await login(legacyMember.email, 'legacy-password');
    assert.equal(legacyLogin.status, 200);
    assert.equal((await legacyLogin.json()).user.role, 'member');
    assert.equal(legacyMember.saved, true);
    assert.equal(await bcrypt.compare('legacy-password', legacyMember.password), true);
  } finally {
    await new Promise(resolve => server.close(resolve));
    User.findOne = previous.findOne;
    User.findById = previous.findById;
    User.exists = previous.exists;
    for (const [key, value] of [['JWT_SECRET', previous.jwtSecret], ['ADMIN_EMAIL', previous.adminEmail], ['ADMIN_PASSWORD', previous.adminPassword]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
