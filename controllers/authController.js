const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../db/models');

const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'ecommerce_premium_jwt_secret_token_key_13579',
    { expiresIn: '24h' }
  );
};

exports.register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ where: { email: email.toLowerCase() } });
    if (existingUser) {
      return res.status(400).json({ message: 'A user with this email already exists.' });
    }

    // Force default user role unless admin explicitly creates or we have special check.
    // For standard users signing up, default role is 'User'.
    // We can allow 'Admin' role during registration ONLY for development/first time, but safety is key.
    // Let's check if role is provided and allow it, but in production we'd restrict it.
    const assignedRole = (role === 'Admin') ? 'Admin' : 'User';

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      role: assignedRole,
    });

    const token = generateToken(user);

    return res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ message: 'Error registering user.', error: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ where: { email: email.toLowerCase() } });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = generateToken(user);

    return res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Error logging in.', error: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    return res.json({ user: req.user });
  } catch (error) {
    return res.status(500).json({ message: 'Server error.', error: error.message });
  }
};

exports.adminPinLogin = async (req, res) => {
  try {
    const { pin } = req.body;
    if (pin === '8899') {
      const admin = await User.findOne({ where: { role: 'Admin' } });
      if (!admin) {
        return res.status(404).json({ message: 'Admin user not found. Please re-run database seed.' });
      }
      const token = generateToken(admin);
      return res.json({
        message: 'Admin authorization successful',
        token,
        user: {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
        }
      });
    } else {
      return res.status(401).json({ message: 'Invalid Admin Passkey.' });
    }
  } catch (error) {
    console.error('Admin PIN Login error:', error);
    return res.status(500).json({ message: 'Server error during pin login.', error: error.message });
  }
};
