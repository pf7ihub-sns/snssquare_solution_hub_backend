const jwt = require('jsonwebtoken');
const User = require('../models/User');

const adminEmail = () => (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const isAdmin = (user) => Boolean(adminEmail() && process.env.ADMIN_PASSWORD && user.email === adminEmail());
const publicUser = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: isAdmin(user) ? 'admin' : 'member',
  permissions: isAdmin(user) ? [] : user.permissions || []
});

const authenticateUser = async (req, res, next) => {
  try {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: 'Authentication required.' });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ error: 'Account no longer exists.' });
    req.account = user;
    req.user = publicUser(user);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session.' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin access required.' });
  next();
};

module.exports = { authenticateUser, requireAdmin, publicUser, isAdmin };
