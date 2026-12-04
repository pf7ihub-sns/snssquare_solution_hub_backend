const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { authenticateUser, requireAdmin, publicUser } = require('../middleware/auth');

const router = express.Router();
router.use(authenticateUser, requireAdmin);

const cleanPermissions = (input) => {
  if (!Array.isArray(input) || input.length > 100) return null;
  const seen = new Set();
  const flags = ['visible', 'workflow', 'website', 'demo', 'deck', 'resources'];
  const result = [];
  for (const entry of input) {
    if (!entry || typeof entry.productId !== 'string' || !/^[a-z0-9-]{1,60}$/.test(entry.productId) || seen.has(entry.productId)) return null;
    if (flags.some(flag => typeof entry[flag] !== 'boolean')) return null;
    seen.add(entry.productId);
    result.push({ productId: entry.productId, ...Object.fromEntries(flags.map(flag => [flag, entry[flag]])) });
  }
  return result;
};

router.get('/', async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json({ users: users.map(publicUser) });
});

router.post('/', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = req.body.password;
    if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Enter a name, valid email and password of at least 8 characters.' });
    }
    if (await User.exists({ email })) return res.status(409).json({ error: 'User already exists.' });
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 12), role: 'member' });
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'User already exists.' });
    console.error('Create user error:', error);
    res.status(500).json({ error: 'Could not create user.' });
  }
});

router.put('/:id/permissions', async (req, res) => {
  const permissions = cleanPermissions(req.body.permissions);
  if (!permissions) return res.status(400).json({ error: 'Invalid permissions.' });
  const user = await User.findById(req.params.id).catch(() => null);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  if (user.role === 'admin') return res.status(403).json({ error: 'Admin permissions cannot be changed.' });
  user.permissions = permissions;
  await user.save();
  res.json({ user: publicUser(user) });
});

router.put('/:id/password', async (req, res) => {
  const password = req.body.password;
  if (typeof password !== 'string' || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const user = await User.findById(req.params.id).catch(() => null);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  if (user.role === 'admin') return res.status(403).json({ error: 'Change the admin password with the admin seed command.' });
  user.password = await bcrypt.hash(password, 12);
  await user.save();
  res.json({ user: publicUser(user) });
});

module.exports = router;
