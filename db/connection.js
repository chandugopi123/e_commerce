const { Sequelize } = require('sequelize');
const path = require('path');
require('dotenv').config();

let sequelize;

// SQLite configuration by default for zero-config, out-of-the-box local operation.
// To switch to MySQL, PostgreSQL, or other SQL databases, see below comments.
if (process.env.DB_DIALECT === 'mysql') {
  // MySQL integration example:
  // Requires: npm install mysql2
  sequelize = new Sequelize(
    process.env.DB_NAME || 'e_commerce',
    process.env.DB_USER || 'root',
    process.env.DB_PASSWORD || '',
    {
      host: process.env.DB_HOST || 'localhost',
      dialect: 'mysql',
      logging: false,
    }
  );
} else if (process.env.DB_DIALECT === 'postgres') {
  // PostgreSQL integration example:
  // Requires: npm install pg pg-hstore
  sequelize = new Sequelize(
    process.env.DB_NAME || 'e_commerce',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASSWORD || '',
    {
      host: process.env.DB_HOST || 'localhost',
      dialect: 'postgres',
      logging: false,
    }
  );
} else {
  // SQLite (Default)
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: path.join(__dirname, '..', 'database.sqlite'),
    logging: false, // Set to console.log to see database queries
  });
}

module.exports = sequelize;
