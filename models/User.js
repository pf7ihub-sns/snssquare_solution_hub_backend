const mongoose = require('mongoose');

const permissionSchema = new mongoose.Schema({
  productId: { type: String, required: true },
  visible: { type: Boolean, default: true },
  workflow: { type: Boolean, default: false },
  website: { type: Boolean, default: false },
  demo: { type: Boolean, default: false },
  deck: { type: Boolean, default: false },
  resources: { type: Boolean, default: false }
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['admin', 'member'], default: 'member' },
  permissions: { type: [permissionSchema], default: [] },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', userSchema);
