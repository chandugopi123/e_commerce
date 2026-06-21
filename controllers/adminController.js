const { Order, Product, sequelize } = require('../db/models');

exports.getStats = async (req, res) => {
  try {
    // 1. Total revenue
    const totalRevenue = await Order.sum('totalAmount') || 0;

    // 2. Total orders count
    const totalOrders = await Order.count();

    // 3. Total products count
    const totalProducts = await Product.count();

    // 4. Low stock count (stock < 5)
    const lowStockProducts = await Product.findAll({
      where: {
        stock: {
          [sequelize.Sequelize.Op.lt]: 5
        }
      },
      attributes: ['id', 'name', 'stock', 'category'],
      limit: 10
    });

    // 5. Sales by category
    const categoryStats = await Product.findAll({
      attributes: [
        'category',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: ['category']
    });

    // 6. Recent Orders
    const recentOrders = await Order.findAll({
      limit: 5,
      order: [['createdAt', 'DESC']],
      attributes: ['id', 'clientName', 'totalAmount', 'status', 'createdAt']
    });

    return res.json({
      revenue: parseFloat(totalRevenue.toFixed(2)),
      ordersCount: totalOrders,
      productsCount: totalProducts,
      lowStockCount: lowStockProducts.length,
      lowStockAlerts: lowStockProducts,
      categories: categoryStats.map(stat => ({
        category: stat.category,
        count: parseInt(stat.get('count'))
      })),
      recentOrders,
    });
  } catch (error) {
    console.error('Fetch admin stats error:', error);
    return res.status(500).json({ message: 'Error retrieving store statistics.', error: error.message });
  }
};
