import crypto from 'node:crypto';
import type express from 'express';
import type Database from 'better-sqlite3';
import type { AuthedRequest } from './auth';

export interface RoarCafeChainDeps {
  app: express.Express;
  db: Database.Database;
  requireAuth: express.RequestHandler;
  requireOrdersPermission: express.RequestHandler;
  logAudit: (
    userId: number | null,
    email: string,
    action: string,
    targetType: string,
    targetId: string | number,
    details: Record<string, unknown>
  ) => void;
}

export interface MaterialSeed {
  materialCode: string;
  nameVi: string;
  category: 'coffee' | 'dairy' | 'syrup' | 'packaging' | 'topping';
  baseUnit: 'g' | 'ml' | 'cái';
  packLabel: string;
  conversionFactor: number; // how many baseUnit inside 1 HQ order pack
  packPriceVnd: number;
  defaultMinStockBase: number;
  defaultInitialStockBase: number;
}

const DEFAULT_MATERIALS: MaterialSeed[] = [
  {
    materialCode: 'MAT-ESP-BLEND',
    nameVi: 'Hạt ROAR Espresso Blend (70R/30A)',
    category: 'coffee',
    baseUnit: 'g',
    packLabel: 'Túi 1kg',
    conversionFactor: 1000,
    packPriceVnd: 235000,
    defaultMinStockBase: 3000,
    defaultInitialStockBase: 8000,
  },
  {
    materialCode: 'MAT-PHIN-ROBUSTA',
    nameVi: 'Cà Phê Phin Fine Robusta Đắk Lắk',
    category: 'coffee',
    baseUnit: 'g',
    packLabel: 'Túi 1kg',
    conversionFactor: 1000,
    packPriceVnd: 210000,
    defaultMinStockBase: 3000,
    defaultInitialStockBase: 7000,
  },
  {
    materialCode: 'MAT-ARABICA-CD',
    nameVi: 'Arabica Cầu Đất (Cold Brew / Specialty)',
    category: 'coffee',
    baseUnit: 'g',
    packLabel: 'Túi 1kg',
    conversionFactor: 1000,
    packPriceVnd: 340000,
    defaultMinStockBase: 1500,
    defaultInitialStockBase: 3000,
  },
  {
    materialCode: 'MAT-CONDENSED-MILK',
    nameVi: 'Sữa Đặc Pha Chế Chuyên Dụng',
    category: 'dairy',
    baseUnit: 'ml',
    packLabel: 'Thùng 12 hộp (12L)',
    conversionFactor: 12000,
    packPriceVnd: 540000,
    defaultMinStockBase: 3000,
    defaultInitialStockBase: 9000,
  },
  {
    materialCode: 'MAT-FRESH-MILK',
    nameVi: 'Sữa Tươi Thanh Trùng Barista',
    category: 'dairy',
    baseUnit: 'ml',
    packLabel: 'Thùng 12 hộp (12L)',
    conversionFactor: 12000,
    packPriceVnd: 420000,
    defaultMinStockBase: 4000,
    defaultInitialStockBase: 12000,
  },
  {
    materialCode: 'MAT-SYRUP-SUGAR',
    nameVi: 'Nước Đường & Syrup Nền ROAR',
    category: 'syrup',
    baseUnit: 'ml',
    packLabel: 'Can 5 Lít',
    conversionFactor: 5000,
    packPriceVnd: 165000,
    defaultMinStockBase: 1500,
    defaultInitialStockBase: 5000,
  },
  {
    materialCode: 'MAT-MATCHA-POWDER',
    nameVi: 'Bột Matcha Uji Ceremonial',
    category: 'topping',
    baseUnit: 'g',
    packLabel: 'Gói 500g',
    conversionFactor: 500,
    packPriceVnd: 390000,
    defaultMinStockBase: 300,
    defaultInitialStockBase: 1000,
  },
  {
    materialCode: 'MAT-CUP-16OZ',
    nameVi: 'Ly Nhựa PET 16oz In Logo ROAR',
    category: 'packaging',
    baseUnit: 'cái',
    packLabel: 'Cây 50 ly',
    conversionFactor: 50,
    packPriceVnd: 65000,
    defaultMinStockBase: 150,
    defaultInitialStockBase: 400,
  },
  {
    materialCode: 'MAT-LID-STRAW',
    nameVi: 'Bộ Nắp Cầu + Ống Hút + Túi Mang Đi',
    category: 'packaging',
    baseUnit: 'cái',
    packLabel: 'Lốc 100 bộ',
    conversionFactor: 100,
    packPriceVnd: 58000,
    defaultMinStockBase: 150,
    defaultInitialStockBase: 400,
  },
];

interface DefaultDrinkRecipe {
  drinkCode: string;
  nameVi: string;
  category: string;
  sellPriceVnd: number;
  bom: Array<{ materialCode: string; qtyBase: number }>;
}

const DEFAULT_DRINK_RECIPES: DefaultDrinkRecipe[] = [
  {
    drinkCode: 'DRK-CFSD',
    nameVi: 'Cà Phê Sữa Đá ROAR',
    category: 'Cà phê Việt',
    sellPriceVnd: 29000,
    bom: [
      { materialCode: 'MAT-PHIN-ROBUSTA', qtyBase: 25 },
      { materialCode: 'MAT-CONDENSED-MILK', qtyBase: 40 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-CFDD',
    nameVi: 'Cà Phê Đen Đá Đậm Vị',
    category: 'Cà phê Việt',
    sellPriceVnd: 25000,
    bom: [
      { materialCode: 'MAT-PHIN-ROBUSTA', qtyBase: 25 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 15 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-BACXIU',
    nameVi: 'Bạc Xỉu Kem Sữa',
    category: 'Cà phê Việt',
    sellPriceVnd: 32000,
    bom: [
      { materialCode: 'MAT-PHIN-ROBUSTA', qtyBase: 15 },
      { materialCode: 'MAT-CONDENSED-MILK', qtyBase: 35 },
      { materialCode: 'MAT-FRESH-MILK', qtyBase: 90 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-LATTE',
    nameVi: 'Iced Espresso Latte',
    category: 'Espresso Bar',
    sellPriceVnd: 45000,
    bom: [
      { materialCode: 'MAT-ESP-BLEND', qtyBase: 18 },
      { materialCode: 'MAT-FRESH-MILK', qtyBase: 150 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 10 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-AMERICANO',
    nameVi: 'Iced Americano ROAR',
    category: 'Espresso Bar',
    sellPriceVnd: 39000,
    bom: [
      { materialCode: 'MAT-ESP-BLEND', qtyBase: 18 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 10 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-COLDBREW',
    nameVi: 'Cold Brew Cầu Đất',
    category: 'Specialty',
    sellPriceVnd: 49000,
    bom: [
      { materialCode: 'MAT-ARABICA-CD', qtyBase: 22 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 15 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
  {
    drinkCode: 'DRK-MATCHA',
    nameVi: 'Matcha Latte Uji',
    category: 'Non-Coffee',
    sellPriceVnd: 49000,
    bom: [
      { materialCode: 'MAT-MATCHA-POWDER', qtyBase: 6 },
      { materialCode: 'MAT-FRESH-MILK', qtyBase: 160 },
      { materialCode: 'MAT-SYRUP-SUGAR', qtyBase: 15 },
      { materialCode: 'MAT-CUP-16OZ', qtyBase: 1 },
      { materialCode: 'MAT-LID-STRAW', qtyBase: 1 },
    ],
  },
];

const VALID_STORE_TYPES = ['cafe', 'cart', 'kiosk'] as const;
const VALID_HQ_STATUSES = ['submitted', 'approved', 'preparing', 'shipped', 'delivered', 'cancelled'] as const;

export function registerRoarCafeChainRoutes({
  app,
  db,
  requireAuth,
  requireOrdersPermission,
  logAudit,
}: RoarCafeChainDeps): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roar_cafe_materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      material_code TEXT NOT NULL UNIQUE,
      name_vi TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'coffee',
      base_unit TEXT NOT NULL DEFAULT 'g',
      pack_label TEXT NOT NULL DEFAULT 'Túi 1kg',
      conversion_factor REAL NOT NULL DEFAULT 1000,
      pack_price_vnd INTEGER NOT NULL DEFAULT 0,
      default_min_stock_base REAL NOT NULL DEFAULT 1000,
      default_initial_stock_base REAL NOT NULL DEFAULT 5000,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_stores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      store_code TEXT NOT NULL,
      store_name TEXT NOT NULL,
      store_type TEXT NOT NULL DEFAULT 'cafe',
      manager_name TEXT NOT NULL DEFAULT '',
      manager_phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      daily_cup_target INTEGER NOT NULL DEFAULT 150,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_store_inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL,
      material_id INTEGER NOT NULL,
      stock_base_qty REAL NOT NULL DEFAULT 0,
      min_stock_base REAL NOT NULL DEFAULT 1000,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(store_id, material_id),
      FOREIGN KEY (store_id) REFERENCES roar_cafe_stores(id) ON DELETE CASCADE,
      FOREIGN KEY (material_id) REFERENCES roar_cafe_materials(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_menu_recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      drink_code TEXT NOT NULL,
      name_vi TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Cà phê Việt',
      sell_price_vnd INTEGER NOT NULL DEFAULT 30000,
      bom_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(owner_user_id, drink_code)
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_sales_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      store_id INTEGER NOT NULL,
      store_name TEXT NOT NULL,
      shift_label TEXT NOT NULL DEFAULT 'Ca trong ngày',
      total_cups INTEGER NOT NULL DEFAULT 0,
      total_revenue_vnd INTEGER NOT NULL DEFAULT 0,
      total_cogs_vnd INTEGER NOT NULL DEFAULT 0,
      drinks_json TEXT NOT NULL DEFAULT '[]',
      deducted_bom_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (store_id) REFERENCES roar_cafe_stores(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS roar_cafe_hq_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER NOT NULL,
      store_id INTEGER NOT NULL,
      store_code TEXT NOT NULL,
      store_name TEXT NOT NULL,
      store_type TEXT NOT NULL DEFAULT 'cafe',
      order_code TEXT NOT NULL UNIQUE,
      items_json TEXT NOT NULL DEFAULT '[]',
      total_packs INTEGER NOT NULL DEFAULT 0,
      total_vnd INTEGER NOT NULL DEFAULT 0,
      requested_delivery_date TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      inventory_credited INTEGER NOT NULL DEFAULT 0,
      tracking_code TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (store_id) REFERENCES roar_cafe_stores(id) ON DELETE CASCADE
    );
  `);

  // Seed default HQ raw materials idempotently
  const seedMat = db.prepare(`
    INSERT OR IGNORE INTO roar_cafe_materials (
      material_code, name_vi, category, base_unit, pack_label,
      conversion_factor, pack_price_vnd, default_min_stock_base, default_initial_stock_base
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const m of DEFAULT_MATERIALS) {
    seedMat.run(
      m.materialCode,
      m.nameVi,
      m.category,
      m.baseUnit,
      m.packLabel,
      m.conversionFactor,
      m.packPriceVnd,
      m.defaultMinStockBase,
      m.defaultInitialStockBase
    );
  }

  function ensureOwnerDefaultRecipes(ownerId: number): void {
    const count = (
      db.prepare('SELECT COUNT(*) as c FROM roar_cafe_menu_recipes WHERE owner_user_id = ?').get(ownerId) as { c: number }
    ).c;
    if (count > 0) return;
    const materials = db.prepare('SELECT id, material_code FROM roar_cafe_materials WHERE is_active = 1').all() as Array<{
      id: number;
      material_code: string;
    }>;
    const matMap = new Map(materials.map((m) => [m.material_code, m.id]));
    const ins = db.prepare(`
      INSERT OR IGNORE INTO roar_cafe_menu_recipes (
        owner_user_id, drink_code, name_vi, category, sell_price_vnd, bom_json
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const r of DEFAULT_DRINK_RECIPES) {
      const resolvedBom = r.bom
        .map((b) => ({
          materialId: matMap.get(b.materialCode) || 0,
          materialCode: b.materialCode,
          qtyBase: b.qtyBase,
        }))
        .filter((b) => b.materialId > 0);
      ins.run(ownerId, r.drinkCode, r.nameVi, r.category, r.sellPriceVnd, JSON.stringify(resolvedBom));
    }
  }

  function seedInventoryForStore(storeId: number): void {
    const materials = db.prepare('SELECT * FROM roar_cafe_materials WHERE is_active = 1').all() as any[];
    const ins = db.prepare(`
      INSERT OR IGNORE INTO roar_cafe_store_inventory (store_id, material_id, stock_base_qty, min_stock_base)
      VALUES (?, ?, ?, ?)
    `);
    for (const m of materials) {
      ins.run(storeId, m.id, m.default_initial_stock_base, m.default_min_stock_base);
    }
  }

  // Helper: credit store inventory from an HQ order (idempotent via inventory_credited flag)
  function creditStoreInventoryFromHqOrder(orderId: number): boolean {
    const order = db.prepare('SELECT * FROM roar_cafe_hq_orders WHERE id = ?').get(orderId) as any;
    if (!order || order.inventory_credited) return false;
    let items: any[] = [];
    try {
      items = JSON.parse(order.items_json || '[]');
    } catch {
      items = [];
    }
    const tx = db.transaction(() => {
      const upsert = db.prepare(`
        INSERT INTO roar_cafe_store_inventory (store_id, material_id, stock_base_qty, min_stock_base, updated_at)
        VALUES (?, ?, ?, 1000, datetime('now'))
        ON CONFLICT(store_id, material_id) DO UPDATE SET
          stock_base_qty = stock_base_qty + excluded.stock_base_qty,
          updated_at = datetime('now')
      `);
      for (const item of items) {
        const materialId = Number(item.materialId || 0);
        const totalBaseQty = Number(item.totalBaseQty || 0);
        if (materialId > 0 && totalBaseQty > 0) {
          upsert.run(order.store_id, materialId, totalBaseQty);
        }
      }
      db.prepare("UPDATE roar_cafe_hq_orders SET inventory_credited = 1, updated_at = datetime('now') WHERE id = ?").run(orderId);
    });
    tx();
    return true;
  }

  // 1) Overview for authenticated F&B Chain Owner (stores, materials, recipes, inventory, sales logs, HQ orders)
  app.get('/api/roar-cafe/overview', requireAuth, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    ensureOwnerDefaultRecipes(ownerId);

    const materials = db
      .prepare('SELECT * FROM roar_cafe_materials WHERE is_active = 1 ORDER BY id ASC')
      .all() as any[];
    const matById = new Map<number, any>(materials.map((m) => [m.id, m]));

    const stores = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE owner_user_id = ? ORDER BY id ASC')
      .all(ownerId) as any[];

    const storeIds = stores.map((s) => s.id);
    const inventoryRows =
      storeIds.length > 0
        ? (db
            .prepare(
              `SELECT * FROM roar_cafe_store_inventory WHERE store_id IN (${storeIds.map(() => '?').join(',')})`
            )
            .all(...storeIds) as any[])
        : [];

    const invByStore: Record<number, any[]> = {};
    for (const row of inventoryRows) {
      const mat = matById.get(row.material_id);
      if (!mat) continue;
      if (!invByStore[row.store_id]) invByStore[row.store_id] = [];
      const stockBase = Number(row.stock_base_qty || 0);
      const minBase = Number(row.min_stock_base || mat.default_min_stock_base || 0);
      const deficitBase = Math.max(0, minBase * 2 - stockBase);
      const suggestedPacks =
        stockBase < minBase ? Math.max(1, Math.ceil(deficitBase / Math.max(1, Number(mat.conversion_factor)))) : 0;
      invByStore[row.store_id].push({
        id: row.id,
        storeId: row.store_id,
        materialId: mat.id,
        materialCode: mat.material_code,
        nameVi: mat.name_vi,
        category: mat.category,
        baseUnit: mat.base_unit,
        packLabel: mat.pack_label,
        conversionFactor: Number(mat.conversion_factor),
        packPriceVnd: Number(mat.pack_price_vnd),
        stockBaseQty: Number(stockBase.toFixed(1)),
        minStockBase: minBase,
        packsEquivalent: Number((stockBase / Math.max(1, Number(mat.conversion_factor))).toFixed(2)),
        isLowStock: stockBase < minBase,
        suggestedOrderPacks: suggestedPacks,
        updatedAt: row.updated_at,
      });
    }

    const rawRecipes = db
      .prepare('SELECT * FROM roar_cafe_menu_recipes WHERE owner_user_id = ? AND is_active = 1 ORDER BY id ASC')
      .all(ownerId) as any[];

    const recipes = rawRecipes.map((r) => {
      let bom: Array<{ materialId: number; materialCode: string; qtyBase: number }> = [];
      try {
        bom = JSON.parse(r.bom_json || '[]');
      } catch {
        bom = [];
      }
      let cogsVnd = 0;
      const enrichedBom = bom.map((b) => {
        const mat = matById.get(Number(b.materialId));
        const unitCost = mat ? Number(mat.pack_price_vnd) / Math.max(1, Number(mat.conversion_factor)) : 0;
        const lineCost = Math.round(unitCost * Number(b.qtyBase || 0));
        cogsVnd += lineCost;
        return {
          materialId: Number(b.materialId),
          materialCode: mat?.material_code || b.materialCode || '',
          nameVi: mat?.name_vi || b.materialCode || '',
          baseUnit: mat?.base_unit || 'g',
          qtyBase: Number(b.qtyBase || 0),
          lineCostVnd: lineCost,
        };
      });
      const marginPct =
        r.sell_price_vnd > 0 ? Math.round(((r.sell_price_vnd - cogsVnd) / r.sell_price_vnd) * 100) : 0;
      return {
        id: r.id,
        drinkCode: r.drink_code,
        nameVi: r.name_vi,
        category: r.category,
        sellPriceVnd: Number(r.sell_price_vnd || 0),
        cogsVnd,
        marginPct,
        bom: enrichedBom,
      };
    });

    const salesLogs = (
      db
        .prepare('SELECT * FROM roar_cafe_sales_logs WHERE owner_user_id = ? ORDER BY id DESC LIMIT 60')
        .all(ownerId) as any[]
    ).map((l) => {
      let drinks: any[] = [];
      let deductedBom: any[] = [];
      try {
        drinks = JSON.parse(l.drinks_json || '[]');
        deductedBom = JSON.parse(l.deducted_bom_json || '[]');
      } catch {
        // ignore
      }
      return { ...l, drinks, deductedBom };
    });

    const hqOrders = (
      db
        .prepare('SELECT * FROM roar_cafe_hq_orders WHERE owner_user_id = ? ORDER BY id DESC LIMIT 80')
        .all(ownerId) as any[]
    ).map((o) => {
      let items: any[] = [];
      try {
        items = JSON.parse(o.items_json || '[]');
      } catch {
        items = [];
      }
      return { ...o, items };
    });

    const lowStockAlertsCount = Object.values(invByStore)
      .flat()
      .filter((i) => i.isLowStock).length;

    res.json({
      ok: true,
      materials,
      stores: stores.map((s) => ({
        ...s,
        inventory: invByStore[s.id] || [],
        lowStockCount: (invByStore[s.id] || []).filter((i) => i.isLowStock).length,
      })),
      recipes,
      salesLogs,
      hqOrders,
      summary: {
        storeCount: stores.length,
        lowStockAlertsCount,
        totalCupsLogged: salesLogs.reduce((acc, s) => acc + Number(s.total_cups || 0), 0),
        totalRevenueLoggedVnd: salesLogs.reduce((acc, s) => acc + Number(s.total_revenue_vnd || 0), 0),
        pendingHqOrdersCount: hqOrders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length,
      },
    });
  });

  // 2) Create a new ROAR Café Store / Coffee Cart / Kiosk (auto-seeds starter inventory)
  app.post('/api/roar-cafe/stores', requireAuth, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const body = req.body || {};
    const storeName = String(body.storeName || '').trim().slice(0, 110);
    if (!storeName) {
      res.status(400).json({ error: 'Vui lòng nhập tên cửa hàng / xe / kiosk.' });
      return;
    }

    const existingCount = (
      db.prepare('SELECT COUNT(*) as c FROM roar_cafe_stores WHERE owner_user_id = ?').get(ownerId) as { c: number }
    ).c;
    if (existingCount >= 50) {
      res.status(400).json({ error: 'Đã đạt giới hạn 50 điểm bán cho tài khoản.' });
      return;
    }

    const storeType = VALID_STORE_TYPES.includes(body.storeType) ? body.storeType : 'cafe';
    const prefix = storeType === 'cart' ? 'XE' : storeType === 'kiosk' ? 'KSK' : 'CAFE';
    const storeCode =
      String(body.storeCode || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 18) || `${prefix}-${String(existingCount + 1).padStart(2, '0')}`;
    const managerName = String(body.managerName || '').trim().slice(0, 80);
    const managerPhone = String(body.managerPhone || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 24);
    const address = String(body.address || '').trim().slice(0, 220);
    const dailyCupTarget = Math.min(5000, Math.max(10, Math.round(Number(body.dailyCupTarget || 150))));

    const ins = db
      .prepare(`
        INSERT INTO roar_cafe_stores (
          owner_user_id, store_code, store_name, store_type, manager_name, manager_phone, address, daily_cup_target
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(ownerId, storeCode, storeName, storeType, managerName, managerPhone, address, dailyCupTarget);

    const storeId = Number(ins.lastInsertRowid);
    seedInventoryForStore(storeId);
    ensureOwnerDefaultRecipes(ownerId);

    logAudit(ownerId, req.authUser!.email, 'create_roar_cafe_store', 'roar_cafe_store', storeId, {
      storeCode,
      storeType,
      storeName,
    });

    res.status(201).json({ ok: true, id: storeId, storeCode });
  });

  // 3) Delete store strictly scoped to owner
  app.delete('/api/roar-cafe/stores/:id', requireAuth, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const row = db
      .prepare('SELECT id FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId);
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
      return;
    }
    db.prepare('DELETE FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?').run(storeId, ownerId);
    res.json({ ok: true });
  });

  // 4) Create or update a Drink BOM Recipe for the owner's chain
  app.post('/api/roar-cafe/recipes', requireAuth, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const body = req.body || {};
    const nameVi = String(body.nameVi || '').trim().slice(0, 100);
    if (!nameVi) {
      res.status(400).json({ error: 'Vui lòng nhập tên món nước.' });
      return;
    }
    const category = String(body.category || 'Cà phê Việt').trim().slice(0, 50);
    const sellPriceVnd = Math.min(500000, Math.max(5000, Math.round(Number(body.sellPriceVnd || 35000))));
    const rawBom = Array.isArray(body.bom) ? body.bom : [];
    const validMaterials = new Set(
      (db.prepare('SELECT id FROM roar_cafe_materials WHERE is_active = 1').all() as Array<{ id: number }>).map((m) => m.id)
    );
    const cleanBom = rawBom
      .map((item: any) => ({
        materialId: Number(item?.materialId || 0),
        qtyBase: Math.min(5000, Math.max(0.1, Number(item?.qtyBase || 0))),
      }))
      .filter((item: any) => validMaterials.has(item.materialId) && item.qtyBase > 0);

    if (cleanBom.length === 0) {
      res.status(400).json({ error: 'Công thức BOM cần ít nhất 1 nguyên vật liệu.' });
      return;
    }

    if (body.id) {
      const existing = db
        .prepare('SELECT id FROM roar_cafe_menu_recipes WHERE id = ? AND owner_user_id = ?')
        .get(Number(body.id), ownerId);
      if (!existing) {
        res.status(404).json({ error: 'Không tìm thấy công thức món.' });
        return;
      }
      db.prepare(`
        UPDATE roar_cafe_menu_recipes
        SET name_vi = ?, category = ?, sell_price_vnd = ?, bom_json = ?, updated_at = datetime('now')
        WHERE id = ? AND owner_user_id = ?
      `).run(nameVi, category, sellPriceVnd, JSON.stringify(cleanBom), Number(body.id), ownerId);
      res.json({ ok: true, id: Number(body.id) });
      return;
    }

    const drinkCode = `DRK-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const ins = db
      .prepare(`
        INSERT INTO roar_cafe_menu_recipes (owner_user_id, drink_code, name_vi, category, sell_price_vnd, bom_json)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(ownerId, drinkCode, nameVi, category, sellPriceVnd, JSON.stringify(cleanBom));

    res.status(201).json({ ok: true, id: Number(ins.lastInsertRowid), drinkCode });
  });

  // 5) Manual stocktake / adjustment for a store's material inventory
  app.patch('/api/roar-cafe/stores/:id/inventory', requireAuth, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const store = db
      .prepare('SELECT id FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId);
    if (!store) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán thuộc tài khoản.' });
      return;
    }
    const materialId = Number(req.body?.materialId || 0);
    const stockBaseQty = Math.min(10000000, Math.max(0, Number(req.body?.stockBaseQty ?? 0)));
    const minStockBase = Math.min(1000000, Math.max(0, Number(req.body?.minStockBase ?? 1000)));
    const mat = db.prepare('SELECT id FROM roar_cafe_materials WHERE id = ?').get(materialId);
    if (!mat) {
      res.status(400).json({ error: 'Nguyên vật liệu không tồn tại.' });
      return;
    }
    db.prepare(`
      INSERT INTO roar_cafe_store_inventory (store_id, material_id, stock_base_qty, min_stock_base, updated_at)
      VALUES (?, ?, ?, ?, datetime('now'))
      ON CONFLICT(store_id, material_id) DO UPDATE SET
        stock_base_qty = excluded.stock_base_qty,
        min_stock_base = excluded.min_stock_base,
        updated_at = datetime('now')
    `).run(storeId, materialId, stockBaseQty, minStockBase);
    res.json({ ok: true });
  });

  // 6) Record Drink Sales → Explode BOM Recipes → Automatically Deduct Store Raw Material Inventory
  app.post('/api/roar-cafe/stores/:id/sales', requireAuth, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const store = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId) as any;
    if (!store) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
      return;
    }

    const body = req.body || {};
    const shiftLabel = String(body.shiftLabel || 'Chốt ca bán hàng').trim().slice(0, 60);
    const rawSales = Array.isArray(body.drinks) ? body.drinks : [];
    if (rawSales.length === 0 || rawSales.length > 50) {
      res.status(400).json({ error: 'Vui lòng nhập số lượng bán ít nhất 1 món.' });
      return;
    }

    const materials = db.prepare('SELECT * FROM roar_cafe_materials').all() as any[];
    const matById = new Map<number, any>(materials.map((m) => [m.id, m]));

    const recipeMap = new Map<number, any>(
      (db.prepare('SELECT * FROM roar_cafe_menu_recipes WHERE owner_user_id = ?').all(ownerId) as any[]).map((r) => [
        r.id,
        r,
      ])
    );

    const validatedDrinks: Array<{ recipeId: number; nameVi: string; qty: number; revenueVnd: number }> = [];
    const deductionMap = new Map<number, number>(); // materialId -> total base unit consumed
    let totalCups = 0;
    let totalRevenueVnd = 0;
    let totalCogsVnd = 0;

    for (const entry of rawSales) {
      const recipeId = Number(entry?.recipeId || 0);
      const qty = Math.min(5000, Math.max(0, Math.round(Number(entry?.qty || 0))));
      if (qty <= 0) continue;
      const recipe = recipeMap.get(recipeId);
      if (!recipe) continue;

      let bom: Array<{ materialId: number; qtyBase: number }> = [];
      try {
        bom = JSON.parse(recipe.bom_json || '[]');
      } catch {
        bom = [];
      }

      const lineRev = Number(recipe.sell_price_vnd || 0) * qty;
      totalCups += qty;
      totalRevenueVnd += lineRev;
      validatedDrinks.push({ recipeId, nameVi: recipe.name_vi, qty, revenueVnd: lineRev });

      for (const b of bom) {
        const matId = Number(b.materialId);
        const consumed = Number(b.qtyBase || 0) * qty;
        if (matId > 0 && consumed > 0) {
          deductionMap.set(matId, (deductionMap.get(matId) || 0) + consumed);
          const mat = matById.get(matId);
          if (mat) {
            totalCogsVnd += (Number(mat.pack_price_vnd) / Math.max(1, Number(mat.conversion_factor))) * consumed;
          }
        }
      }
    }

    if (validatedDrinks.length === 0) {
      res.status(400).json({ error: 'Không có món hợp lệ có số lượng > 0.' });
      return;
    }

    const deductedBomSummary: Array<{
      materialId: number;
      materialCode: string;
      nameVi: string;
      baseUnit: string;
      consumedBase: number;
      remainingBase: number;
    }> = [];

    const tx = db.transaction(() => {
      for (const [materialId, consumedBase] of deductionMap.entries()) {
        const mat = matById.get(materialId);
        const currentRow = db
          .prepare('SELECT stock_base_qty FROM roar_cafe_store_inventory WHERE store_id = ? AND material_id = ?')
          .get(storeId, materialId) as { stock_base_qty: number } | undefined;
        const currentQty = Number(currentRow?.stock_base_qty ?? 0);
        const nextQty = Math.max(0, Number((currentQty - consumedBase).toFixed(2)));

        if (currentRow) {
          db.prepare(
            "UPDATE roar_cafe_store_inventory SET stock_base_qty = ?, updated_at = datetime('now') WHERE store_id = ? AND material_id = ?"
          ).run(nextQty, storeId, materialId);
        } else {
          db.prepare(
            "INSERT INTO roar_cafe_store_inventory (store_id, material_id, stock_base_qty, min_stock_base) VALUES (?, ?, ?, ?)"
          ).run(storeId, materialId, nextQty, mat?.default_min_stock_base || 1000);
        }

        deductedBomSummary.push({
          materialId,
          materialCode: mat?.material_code || '',
          nameVi: mat?.name_vi || '',
          baseUnit: mat?.base_unit || 'g',
          consumedBase: Number(consumedBase.toFixed(1)),
          remainingBase: nextQty,
        });
      }

      db.prepare(`
        INSERT INTO roar_cafe_sales_logs (
          owner_user_id, store_id, store_name, shift_label, total_cups,
          total_revenue_vnd, total_cogs_vnd, drinks_json, deducted_bom_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ownerId,
        storeId,
        store.store_name,
        shiftLabel,
        totalCups,
        totalRevenueVnd,
        Math.round(totalCogsVnd),
        JSON.stringify(validatedDrinks),
        JSON.stringify(deductedBomSummary)
      );
    });
    tx();

    logAudit(ownerId, req.authUser!.email, 'log_cafe_sales_bom', 'roar_cafe_store', storeId, {
      storeCode: store.store_code,
      totalCups,
      totalRevenueVnd,
    });

    res.status(201).json({
      ok: true,
      totalCups,
      totalRevenueVnd,
      totalCogsVnd: Math.round(totalCogsVnd),
      deductedBom: deductedBomSummary,
    });
  });

  // 7) Submit Converted Raw Material Supply Order from Store/Cart/Kiosk → Admin HQ
  app.post('/api/roar-cafe/stores/:id/hq-orders', requireAuth, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const storeId = Number(req.params.id);
    const store = db
      .prepare('SELECT * FROM roar_cafe_stores WHERE id = ? AND owner_user_id = ?')
      .get(storeId, ownerId) as any;
    if (!store) {
      res.status(404).json({ error: 'Không tìm thấy điểm bán.' });
      return;
    }

    const body = req.body || {};
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 40) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 nguyên vật liệu để đặt về công ty.' });
      return;
    }

    const validatedItems: Array<{
      materialId: number;
      materialCode: string;
      nameVi: string;
      packLabel: string;
      baseUnit: string;
      conversionFactor: number;
      packQty: number;
      totalBaseQty: number;
      packPriceVnd: number;
      lineTotalVnd: number;
    }> = [];

    let totalPacks = 0;
    let totalVnd = 0;

    for (const entry of rawItems) {
      const materialId = Number(entry?.materialId || 0);
      const packQty = Math.min(500, Math.max(0, Math.round(Number(entry?.packQty || 0))));
      if (packQty <= 0) continue;
      const mat = db
        .prepare('SELECT * FROM roar_cafe_materials WHERE id = ? AND is_active = 1')
        .get(materialId) as any;
      if (!mat) continue;

      const conversionFactor = Number(mat.conversion_factor || 1);
      const packPriceVnd = Number(mat.pack_price_vnd || 0);
      const lineTotalVnd = packPriceVnd * packQty;
      const totalBaseQty = Number((conversionFactor * packQty).toFixed(1));

      totalPacks += packQty;
      totalVnd += lineTotalVnd;
      validatedItems.push({
        materialId: mat.id,
        materialCode: mat.material_code,
        nameVi: mat.name_vi,
        packLabel: mat.pack_label,
        baseUnit: mat.base_unit,
        conversionFactor,
        packQty,
        totalBaseQty,
        packPriceVnd,
        lineTotalVnd,
      });
    }

    if (validatedItems.length === 0) {
      res.status(400).json({ error: 'Số lượng đặt phải lớn hơn 0.' });
      return;
    }

    const orderCode = `HQ-${store.store_code}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const requestedDeliveryDate = String(body.requestedDeliveryDate || '').trim().slice(0, 24);
    const notes = String(body.notes || '').trim().slice(0, 300);

    const ins = db
      .prepare(`
        INSERT INTO roar_cafe_hq_orders (
          owner_user_id, store_id, store_code, store_name, store_type, order_code,
          items_json, total_packs, total_vnd, requested_delivery_date, notes, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')
      `)
      .run(
        ownerId,
        store.id,
        store.store_code,
        store.store_name,
        store.store_type,
        orderCode,
        JSON.stringify(validatedItems),
        totalPacks,
        totalVnd,
        requestedDeliveryDate,
        notes
      );

    logAudit(ownerId, req.authUser!.email, 'create_roar_cafe_hq_order', 'roar_cafe_hq_order', Number(ins.lastInsertRowid), {
      orderCode,
      storeCode: store.store_code,
      totalPacks,
      totalVnd,
    });

    res.status(201).json({
      ok: true,
      id: Number(ins.lastInsertRowid),
      orderCode,
      totalPacks,
      totalVnd,
    });
  });

  // 8) Store owner confirms receipt of a shipped HQ order → automatically credits converted BOM units into store stock
  app.post('/api/roar-cafe/hq-orders/:id/confirm-received', requireAuth, (req: AuthedRequest, res) => {
    const ownerId = req.authUser!.userId;
    const orderId = Number(req.params.id);
    const order = db
      .prepare('SELECT * FROM roar_cafe_hq_orders WHERE id = ? AND owner_user_id = ?')
      .get(orderId, ownerId) as any;
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng cung ứng.' });
      return;
    }
    if (order.status === 'cancelled') {
      res.status(400).json({ error: 'Đơn đã hủy không thể xác nhận nhập kho.' });
      return;
    }
    db.prepare("UPDATE roar_cafe_hq_orders SET status = 'delivered', updated_at = datetime('now') WHERE id = ?").run(orderId);
    const credited = creditStoreInventoryFromHqOrder(orderId);
    res.json({ ok: true, credited });
  });

  // ==================== ADMIN HQ FULFILLMENT & CHAIN PO APPROVAL ====================

  // 9) Admin overview of ALL ROAR Café Chain HQ Orders + Multi-Branch B2B POs
  app.get('/api/admin/chain-ops/overview', requireOrdersPermission, (_req, res) => {
    const hqOrders = (
      db
        .prepare(`
          SELECT o.*, u.full_name as owner_name, u.email as owner_email, s.manager_name, s.manager_phone, s.address as store_address
          FROM roar_cafe_hq_orders o
          LEFT JOIN users u ON u.id = o.owner_user_id
          LEFT JOIN roar_cafe_stores s ON s.id = o.store_id
          ORDER BY o.id DESC LIMIT 120
        `)
        .all() as any[]
    ).map((o) => {
      let items: any[] = [];
      try {
        items = JSON.parse(o.items_json || '[]');
      } catch {
        items = [];
      }
      return { ...o, items };
    });

    // Multi-branch B2B POs from cafe_branch_orders (if table exists)
    let branchOrders: any[] = [];
    try {
      branchOrders = (
        db
          .prepare(`
            SELECT o.*, u.full_name as owner_name, u.email as owner_email, b.manager_name, b.manager_phone, b.address as branch_address
            FROM cafe_branch_orders o
            LEFT JOIN users u ON u.id = o.owner_user_id
            LEFT JOIN cafe_chain_branches b ON b.id = o.branch_id
            ORDER BY o.id DESC LIMIT 120
          `)
          .all() as any[]
      ).map((o) => {
        let items: any[] = [];
        try {
          items = JSON.parse(o.items_json || '[]');
        } catch {
          items = [];
        }
        return { ...o, items };
      });
    } catch {
      branchOrders = [];
    }

    const totalStores = (db.prepare('SELECT COUNT(*) as c FROM roar_cafe_stores').get() as { c: number }).c;

    res.json({
      ok: true,
      hqOrders,
      branchOrders,
      stats: {
        totalStores,
        pendingHqOrders: hqOrders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length,
        hqRevenueVnd: hqOrders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + Number(o.total_vnd || 0), 0),
        pendingBranchPos: branchOrders.filter((o) => !['completed', 'cancelled'].includes(o.status)).length,
      },
    });
  });

  // 10) Admin updates ROAR Café HQ Order status (automatically credits store inventory when marked 'delivered')
  app.patch('/api/admin/chain-ops/hq-orders/:id', requireOrdersPermission, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const nextStatus = String(req.body?.status || '').trim();
    const trackingCode = String(req.body?.trackingCode || '').trim().slice(0, 64);

    if (!VALID_HQ_STATUSES.includes(nextStatus as any)) {
      res.status(400).json({ error: 'Trạng thái đơn cung ứng không hợp lệ.' });
      return;
    }

    const order = db.prepare('SELECT * FROM roar_cafe_hq_orders WHERE id = ?').get(id) as any;
    if (!order) {
      res.status(404).json({ error: 'Không tìm thấy đơn cung ứng.' });
      return;
    }

    db.prepare(
      "UPDATE roar_cafe_hq_orders SET status = ?, tracking_code = CASE WHEN ? != '' THEN ? ELSE tracking_code END, updated_at = datetime('now') WHERE id = ?"
    ).run(nextStatus, trackingCode, trackingCode, id);

    let inventoryCredited = false;
    if (nextStatus === 'delivered') {
      inventoryCredited = creditStoreInventoryFromHqOrder(id);
    }

    logAudit(req.authUser!.userId, req.authUser!.email, 'update_roar_cafe_hq_order', 'roar_cafe_hq_order', id, {
      orderCode: order.order_code,
      nextStatus,
      trackingCode,
      inventoryCredited,
    });

    res.json({ ok: true, id, status: nextStatus, inventoryCredited });
  });

  // 11) Admin updates Multi-Branch B2B PO status
  app.patch('/api/admin/chain-ops/branch-orders/:id', requireOrdersPermission, (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const nextStatus = String(req.body?.status || '').trim();
    const allowed = ['submitted', 'roasting', 'shipped', 'completed', 'cancelled'];
    if (!allowed.includes(nextStatus)) {
      res.status(400).json({ error: 'Trạng thái PO không hợp lệ.' });
      return;
    }

    const row = db.prepare('SELECT * FROM cafe_branch_orders WHERE id = ?').get(id) as any;
    if (!row) {
      res.status(404).json({ error: 'Không tìm thấy PO chi nhánh.' });
      return;
    }

    db.prepare('UPDATE cafe_branch_orders SET status = ? WHERE id = ?').run(nextStatus, id);

    logAudit(req.authUser!.userId, req.authUser!.email, 'update_branch_po_status', 'cafe_branch_order', id, {
      poNumber: row.po_number,
      nextStatus,
    });

    res.json({ ok: true, id, status: nextStatus });
  });
}
