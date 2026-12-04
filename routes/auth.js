const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { publicUser, isAdmin } = require('../middleware/auth');

const router = express.Router();
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = req.body.password;
    if (!email || typeof password !== 'string') return res.status(400).json({ error: 'Email and password are required.' });
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: 'Invalid credentials.' });

    // The configured admin must already have a database account. Its password is owned by the server environment.
    let valid = isAdmin(user)
      ? password === process.env.ADMIN_PASSWORD
      : await bcrypt.compare(password, user.password);
    if (!isAdmin(user) && !valid && user.password === password) {
      user.password = await bcrypt.hash(password, 12);
      user.role = 'member';
      await user.save();
      valid = true;
    }
    if (!valid) return res.status(401).json({ error: 'Invalid credentials.' });

    const token = jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: '1d' });
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('token', token, { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax', maxAge: 86400000 });
    res.json({ user: publicUser(user) });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

router.get('/me', async (req, res) => {
  const token = req.cookies.token;
  if (!token) return res.json({ user: null });

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    const isProd = process.env.NODE_ENV === 'production';
    res.clearCookie('token', { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax' });
    return res.json({ user: null });
  }

  try {
    const user = await User.findById(decoded.id);
    if (!user) {
      const isProd = process.env.NODE_ENV === 'production';
      res.clearCookie('token', { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax' });
    }
    res.json({ user: user ? publicUser(user) : null });
  } catch (error) {
    console.error('Session lookup error:', error);
    res.status(500).json({ error: 'Could not check session.' });
  }
});

router.post('/logout', (req, res) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie('token', { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax' });
  res.json({ message: 'Logged out successfully' });
});

module.exports = router;
