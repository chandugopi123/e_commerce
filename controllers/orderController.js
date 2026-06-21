const { sequelize, Order, OrderItem, Product, User } = require('../db/models');

exports.createOrder = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { items, shippingAddress, contactPhone, clientName, paymentMethod } = req.body;
    const userId = req.user.id;

    if (!items || !Array.isArray(items) || items.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ message: 'Cart items are required to place an order.' });
    }

    if (!shippingAddress || !contactPhone || !clientName) {
      await transaction.rollback();
      return res.status(400).json({ message: 'Client name, contact phone, and shipping address are required.' });
    }

    let totalAmount = 0;
    const orderItemsData = [];

    // Verify stock and calculate total
    for (const item of items) {
      const product = await Product.findByPk(item.productId, { transaction });
      if (!product) {
        await transaction.rollback();
        return res.status(404).json({ message: `Product not found.` });
      }

      if (product.stock < item.quantity) {
        await transaction.rollback();
        return res.status(400).json({ 
          message: `Insufficient stock for product "${product.name}". Available stock: ${product.stock}, requested: ${item.quantity}.` 
        });
      }

      // Deduct stock
      product.stock -= item.quantity;
      await product.save({ transaction });

      const itemTotal = product.price * item.quantity;
      totalAmount += itemTotal;

      orderItemsData.push({
        productId: product.id,
        quantity: item.quantity,
        price: product.price, // Lock in the purchase price
      });
    }

    // Create Order
    const order = await Order.create({
      totalAmount,
      shippingAddress,
      contactPhone,
      clientName,
      paymentMethod: paymentMethod || 'Credit Card',
      userId,
      status: 'Pending',
    }, { transaction });

    // Create Order Items mapping the newly created Order ID
    const itemsToCreate = orderItemsData.map(item => ({
      ...item,
      orderId: order.id,
    }));

    await OrderItem.bulkCreate(itemsToCreate, { transaction });

    await transaction.commit();

    // Fetch complete order with items to return
    const completedOrder = await Order.findByPk(order.id, {
      include: [
        {
          model: OrderItem,
          include: [Product]
        }
      ]
    });

    return res.status(201).json({
      message: 'Order placed successfully.',
      order: completedOrder,
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Order creation error:', error);
    return res.status(500).json({ message: 'Error processing order.', error: error.message });
  }
};

exports.getUserOrders = async (req, res) => {
  try {
    const orders = await Order.findAll({
      where: { userId: req.user.id },
      include: [
        {
          model: OrderItem,
          include: [Product]
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    return res.json(orders);
  } catch (error) {
    console.error('Fetch user orders error:', error);
    return res.status(500).json({ message: 'Error retrieving your orders.', error: error.message });
  }
};

exports.getAllOrders = async (req, res) => {
  try {
    const orders = await Order.findAll({
      include: [
        { model: User, attributes: ['name', 'email'] },
        {
          model: OrderItem,
          include: [Product]
        }
      ],
      order: [['createdAt', 'DESC']]
    });

    return res.json(orders);
  } catch (error) {
    console.error('Fetch all orders error (Admin):', error);
    return res.status(500).json({ message: 'Error retrieving all store orders.', error: error.message });
  }
};

exports.getOrderDetails = async (req, res) => {
  try {
    const order = await Order.findByPk(req.params.id, {
      include: [
        { model: User, attributes: ['name', 'email'] },
        {
          model: OrderItem,
          include: [Product]
        }
      ]
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    // Check permissions (Admin can see any order, regular User can only see their own)
    if (req.user.role !== 'Admin' && order.userId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied. You can only view your own orders.' });
    }

    return res.json(order);
  } catch (error) {
    console.error('Fetch order details error:', error);
    return res.status(500).json({ message: 'Error retrieving order details.', error: error.message });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Pending', 'Processing', 'Shipped', 'Delivered'];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
    }

    const order = await Order.findByPk(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    order.status = status;
    await order.save();

    return res.json({
      message: `Order status updated to ${status} successfully.`,
      order
    });
  } catch (error) {
    console.error('Update order status error:', error);
    return res.status(500).json({ message: 'Error updating order status.', error: error.message });
  }
};
