const { Op } = require('sequelize');
const { Product } = require('../db/models');

exports.getAllProducts = async (req, res) => {
  try {
    const { category, search, sort } = req.query;
    const whereClause = {};

    if (category && category !== 'All') {
      whereClause.category = category;
    }

    if (search) {
      whereClause[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } }
      ];
    }

    let orderClause = [['createdAt', 'DESC']];
    if (sort) {
      if (sort === 'price-asc') {
        orderClause = [['price', 'ASC']];
      } else if (sort === 'price-desc') {
        orderClause = [['price', 'DESC']];
      } else if (sort === 'name-asc') {
        orderClause = [['name', 'ASC']];
      } else if (sort === 'name-desc') {
        orderClause = [['name', 'DESC']];
      }
    }

    const products = await Product.findAll({
      where: whereClause,
      order: orderClause,
    });

    return res.json(products);
  } catch (error) {
    console.error('Fetch products error:', error);
    return res.status(500).json({ message: 'Error retrieving products.', error: error.message });
  }
};

exports.getProductById = async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    return res.json(product);
  } catch (error) {
    console.error('Fetch product detail error:', error);
    return res.status(500).json({ message: 'Error retrieving product details.', error: error.message });
  }
};

exports.createProduct = async (req, res) => {
  try {
    const { name, description, price, imageUrl, category, stock } = req.body;

    if (!name || !description || price === undefined || !category || stock === undefined) {
      return res.status(400).json({ message: 'Name, description, price, category, and stock are required.' });
    }

    const product = await Product.create({
      name,
      description,
      price: parseFloat(price),
      imageUrl: imageUrl || '/images/placeholder.jpg',
      category,
      stock: parseInt(stock),
    });

    return res.status(201).json({ message: 'Product created successfully', product });
  } catch (error) {
    console.error('Create product error:', error);
    return res.status(500).json({ message: 'Error creating product.', error: error.message });
  }
};

exports.updateProduct = async (req, res) => {
  try {
    const { name, description, price, imageUrl, category, stock } = req.body;
    const product = await Product.findByPk(req.params.id);

    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    if (name !== undefined) product.name = name;
    if (description !== undefined) product.description = description;
    if (price !== undefined) product.price = parseFloat(price);
    if (imageUrl !== undefined) product.imageUrl = imageUrl;
    if (category !== undefined) product.category = category;
    if (stock !== undefined) product.stock = parseInt(stock);

    await product.save();

    return res.json({ message: 'Product updated successfully', product });
  } catch (error) {
    console.error('Update product error:', error);
    return res.status(500).json({ message: 'Error updating product.', error: error.message });
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByPk(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    // Check if there are any associated order items (prevent deletion if referenced to avoid db constraint fail)
    // Actually, Sequelize has onDelete: 'RESTRICT' for OrderItems -> Products
    await product.destroy();
    return res.json({ message: 'Product deleted successfully.' });
  } catch (error) {
    console.error('Delete product error:', error);
    if (error.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(400).json({ 
        message: 'Cannot delete this product because it is referenced in existing customer orders. Consider setting its stock to 0 instead.' 
      });
    }
    return res.status(500).json({ message: 'Error deleting product.', error: error.message });
  }
};
