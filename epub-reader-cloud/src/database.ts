import Database from 'better-sqlite3'
import { config } from './config'
import fs from 'fs'
import path from 'path'

let db: Database.Database | null = null

export function initDatabase() {
  // 确保数据目录存在
  const dataDir = path.dirname(config.database.path)
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true })
  }
  
  db = new Database(config.database.path)
  
  // 创建表
  db.exec(`
    -- 设备表
    CREATE TABLE IF NOT EXISTS devices (
      device_id TEXT PRIMARY KEY,
      quota INTEGER DEFAULT ${config.quota.initial},
      total_used INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      last_active_at TEXT DEFAULT (datetime('now'))
    );
    
    -- 使用记录表
    CREATE TABLE IF NOT EXISTS usage_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id TEXT NOT NULL,
      type TEXT NOT NULL,
      characters INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (device_id) REFERENCES devices(device_id)
    );
    
    -- 订单表
    CREATE TABLE IF NOT EXISTS orders (
      order_id TEXT PRIMARY KEY,
      device_id TEXT NOT NULL,
      amount REAL NOT NULL,
      quota INTEGER NOT NULL,
      status TEXT DEFAULT 'pending',
      trade_no TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      paid_at TEXT,
      FOREIGN KEY (device_id) REFERENCES devices(device_id)
    );
    
    -- 创建索引
    CREATE INDEX IF NOT EXISTS idx_usage_device ON usage_logs(device_id);
    CREATE INDEX IF NOT EXISTS idx_orders_device ON orders(device_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  `)
  
  console.log('[Database] 数据库初始化完成')
  return db
}

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized')
  }
  return db
}

export function closeDatabase() {
  if (db) {
    db.close()
    db = null
  }
}
