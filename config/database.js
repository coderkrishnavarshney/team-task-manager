const { Sequelize } = require('sequelize');

// Force Vercel's bundler to include these dependencies 
// (Sequelize loads them dynamically, which Vercel misses)
try { require('sqlite3'); require('pg'); require('pg-hstore'); } catch(e) {}

let sequelize;

if (process.env.DATABASE_URL) {
  // Production: PostgreSQL (Railway provides DATABASE_URL)
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    dialectOptions: {
      ssl: process.env.NODE_ENV === 'production' ? {
        require: true,
        rejectUnauthorized: false
      } : false
    },
    logging: false,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  });
} else {
  // Development: SQLite
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: process.env.VERCEL ? ':memory:' : './database.sqlite',
    logging: false
  });
}

module.exports = sequelize;
