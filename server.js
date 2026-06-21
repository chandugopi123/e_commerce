const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');

// Load env variables
dotenv.config();

const { sequelize, Product } = require('./db/models');
const seedDatabase = require('./db/seed');

const authController = require('./controllers/authController');
const productController = require('./controllers/productController');
const orderController = require('./controllers/orderController');
const adminController = require('./controllers/adminController');
const { verifyToken, isAdmin } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static frontend files from 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// --- API ROUTES ---

// Auth Routes
app.post('/api/auth/register', authController.register);
app.post('/api/auth/login', authController.login);
app.post('/api/auth/admin-pin', authController.adminPinLogin);
app.get('/api/auth/me', verifyToken, authController.getMe);

// Product Routes
app.get('/api/products', productController.getAllProducts);
app.get('/api/products/:id', productController.getProductById);
app.post('/api/products', verifyToken, isAdmin, productController.createProduct);
app.put('/api/products/:id', verifyToken, isAdmin, productController.updateProduct);
app.delete('/api/products/:id', verifyToken, isAdmin, productController.deleteProduct);

// Order Routes
app.post('/api/orders', verifyToken, orderController.createOrder);
app.get('/api/orders', verifyToken, orderController.getUserOrders);
app.get('/api/orders/all', verifyToken, isAdmin, orderController.getAllOrders);
app.get('/api/orders/:id', verifyToken, orderController.getOrderDetails);
app.put('/api/orders/:id/status', verifyToken, isAdmin, orderController.updateOrderStatus);

// Admin Routes
app.get('/api/admin/stats', verifyToken, isAdmin, adminController.getStats);

// Catch-all route to serve the HTML SPA frontend for any other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Database Sync and Server Startup
const startServer = async () => {
  try {
    console.log('Authenticating database connection...');
    await sequelize.authenticate();
    console.log('Database connected.');

    // Sync models
    console.log('Syncing database models...');
    await sequelize.sync(); // Using safe sync (does not drop existing data)

    // Auto-seed if database is empty
    const productCount = await Product.count();
    if (productCount === 0) {
      console.log('Database appears to be empty. Automatically seeding initial products and users...');
      await seedDatabase(false);
    }

    app.listen(PORT, () => {
      console.log(`=======================================================`);
      console.log(`🚀 Server successfully launched on port ${PORT}`);
      console.log(`🌐 Access local store: http://localhost:${PORT}`);
      console.log(`=======================================================`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
