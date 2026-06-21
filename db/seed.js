const bcrypt = require('bcryptjs');
const { sequelize, User, Product } = require('./models');

const seedDatabase = async (exitOnComplete = false) => {
  try {
    console.log('Connecting to database...');
    await sequelize.authenticate();
    console.log('Database connection established successfully.');

    console.log('Syncing database (recreating tables)...');
    await sequelize.sync({ force: true });
    console.log('Tables synced.');

    console.log('Creating users...');
    const hashedAdminPassword = await bcrypt.hash('admin123', 10);
    const hashedUserPassword = await bcrypt.hash('user123', 10);

    const admin = await User.create({
      name: 'Admin Manager',
      email: 'admin@shop.com',
      password: hashedAdminPassword,
      role: 'Admin',
    });

    const user = await User.create({
      name: 'John Doe',
      email: 'user@shop.com',
      password: hashedUserPassword,
      role: 'User',
    });

    console.log(`Users seeded! \n- Admin: admin@shop.com (admin123)\n- User: user@shop.com (user123)`);

    console.log('Creating products...');
    const products = [
      // --- PHYSICAL GOODS ---
      {
        name: 'Quantum Pro Wireless Headphones',
        description: 'Immerse yourself in pure sound. Featuring active hybrid noise cancellation, 45-hour battery life, high-res audio drivers, and premium plush memory foam earcups for ultimate comfort.',
        price: 14999.00,
        imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
        category: 'Physical Goods',
        stock: 25,
      },
      {
        name: 'AeroLite Mechanical Keyboard',
        description: 'A sleek, compact 75% mechanical keyboard designed for both typing comfort and fast-paced gaming. Featuring hot-swappable tactile switches, dynamic RGB backlighting, and a premium aluminum case.',
        price: 8499.00,
        imageUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
        category: 'Physical Goods',
        stock: 15,
      },
      {
        name: 'Classic Minimalist Chronograph Watch',
        description: 'A timeless timepiece featuring a precision Japanese quartz movement, surgical-grade stainless steel casing, scratch-resistant sapphire glass, and a genuine full-grain Italian leather strap.',
        price: 9999.00,
        imageUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
        category: 'Physical Goods',
        stock: 12,
      },
      {
        name: 'Nomad Waterproof Backpack',
        description: 'The ultimate travel and commute companion. Crafted from water-resistant ballistic nylon, featuring a padded 16-inch laptop pocket, hidden anti-theft compartments, and an integrated USB charging port.',
        price: 4499.00,
        imageUrl: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80',
        category: 'Physical Goods',
        stock: 40,
      },
      {
        name: 'Lumina Smart Ambient Table Lamp',
        description: 'Create the perfect atmosphere. Fully dimmable smart lamp supporting 16 million colors, seamless integration with major voice assistants, scheduler options, and custom music-sync lighting modes.',
        price: 3499.00,
        imageUrl: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80',
        category: 'Physical Goods',
        stock: 50,
      },

      // --- DIGITAL PRODUCTS ---
      {
        name: 'Complete Full-Stack Web Development Course',
        description: 'Master HTML, CSS, React, Node.js, and Databases. Includes 100+ hours of video lectures, 15 real-world projects, access to a private developer Discord, and lifetime updates.',
        price: 1999.00,
        imageUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=600&q=80',
        category: 'Digital Products',
        stock: 999, // High stock for digital items
      },
      {
        name: 'Adobe Lightroom Cinematic Presets Pack',
        description: 'A bundle of 25 premium mobile and desktop presets for photographers. Instantly give your photos a professional, filmic tone with realistic grains and moody color grades.',
        price: 499.00,
        imageUrl: 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=600&q=80',
        category: 'Digital Products',
        stock: 999,
      },
      {
        name: 'SaaS SaaS Dashboard Figma Template',
        description: 'A professionally designed dashboard UI kit including 50+ modular widgets, responsive grid layouts, custom vector icons, and an interactive prototyping system ready in Figma.',
        price: 999.00,
        imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
        category: 'Digital Products',
        stock: 999,
      },

      // --- SERVICES ---
      {
        name: '1-on-1 Tech Career Coaching Session',
        description: 'Get personalized career guidance from industry veterans. Includes a 60-minute live video call, a complete portfolio and resume review, and a mock coding interview with detailed feedback.',
        price: 4999.00,
        imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80',
        category: 'Services',
        stock: 5, // Services are highly limited by time
      },
      {
        name: 'Premium Cloud Storage Annual Subscription',
        description: 'Unlock 2TB of ultra-secure encrypted cloud storage. Features automated device back-up, easy secure link sharing, high-speed streaming playback, and dedicated 24/7 technical support.',
        price: 2999.00,
        imageUrl: 'https://images.unsplash.com/photo-1600132806370-bf17e65e942f?auto=format&fit=crop&w=600&q=80',
        category: 'Services',
        stock: 100,
      },
      {
        name: 'Web Application Security Audit & Penetration Test',
        description: 'Full security testing of your website. We identify vulnerabilities like XSS, SQL injection, and authorization leaks, providing a comprehensive remediation roadmap report.',
        price: 24999.00,
        imageUrl: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=600&q=80',
        category: 'Services',
        stock: 3,
      }
    ];

    await Product.bulkCreate(products);
    console.log('Products successfully seeded!');
    console.log('Seeding complete! Database is ready.');
    if (exitOnComplete) {
      process.exit(0);
    }
  } catch (error) {
    console.error('Error seeding database:', error);
    if (exitOnComplete) {
      process.exit(1);
    }
    throw error;
  }
};

// Run if called directly
if (require.main === module) {
  seedDatabase(true);
}

module.exports = seedDatabase;
