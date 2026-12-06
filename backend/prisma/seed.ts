import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Development/testing seed only. No business logic.
async function main(): Promise<void> {
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const staffPassword = await bcrypt.hash('Staff@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@aln.local' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@aln.local',
      password: adminPassword,
      role: 'ADMIN',
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: 'staff@aln.local' },
    update: {},
    create: {
      name: 'Staff',
      email: 'staff@aln.local',
      password: staffPassword,
      role: 'STAFF',
    },
  });

  const tables = [
    { tableNumber: 'Bàn 1', qrToken: 'qr-table-1' },
    { tableNumber: 'Bàn 2', qrToken: 'qr-table-2' },
    { tableNumber: 'Bàn 3', qrToken: 'qr-table-3' },
    { tableNumber: 'Bàn 4', qrToken: 'qr-table-4' },
    { tableNumber: 'Bàn 5', qrToken: 'qr-table-5' },
  ];

  for (const t of tables) {
    await prisma.table.upsert({
      where: { tableNumber: t.tableNumber },
      update: { qrToken: t.qrToken },
      create: {
        tableNumber: t.tableNumber,
        qrToken: t.qrToken,
        status: 'AVAILABLE',
      },
    });
  }

  const categories = await Promise.all(
    [
      { name: 'Main', description: 'Main dishes' },
      { name: 'Drinks', description: 'Beverages' },
      { name: 'Dessert', description: 'Desserts' },
    ].map((c) => prisma.category.upsert({ where: { name: c.name }, update: {}, create: c }))
  );

  const byName = new Map(categories.map((c) => [c.name, c.id]));
  const products = [
    { name: 'Pho Bo', sellingPrice: 55000, category: 'Main', description: 'Phở bò truyền thống nước dùng ninh xương 12 giờ' },
    { name: 'Bun Cha', sellingPrice: 45000, category: 'Main', description: 'Bún chả Hà Nội thịt nướng than hoa' },
    { name: 'Tra Da', sellingPrice: 10000, category: 'Drinks', description: 'Trà đá giải nhiệt' },
    { name: 'Ca Phe Sua', sellingPrice: 25000, category: 'Drinks', description: 'Cà phê phin sữa đặc truyền thống' },
    { name: 'Che Thai', sellingPrice: 25000, category: 'Dessert', description: 'Chè Thái sầu riêng sữa tươi' },
  ];
  const productByName = new Map<string, string>();
  for (const p of products) {
    const categoryId = byName.get(p.category);
    if (!categoryId) throw new Error(`Missing category ${p.category}`);
    const saved = await prisma.product.upsert({
      where: { categoryId_name: { categoryId, name: p.name } },
      update: { description: p.description },
      create: {
        name: p.name,
        sellingPrice: p.sellingPrice,
        categoryId,
        description: p.description,
      },
    });
    productByName.set(p.name, saved.id);
  }

  const ingredients = [
    { name: 'Beef', unit: 'kg', currentPrice: 280000, stockQuantity: 12, minimumStock: 5 },
    { name: 'Rice noodles', unit: 'kg', currentPrice: 25000, stockQuantity: 20, minimumStock: 5 },
    { name: 'Herbs', unit: 'kg', currentPrice: 40000, stockQuantity: 3, minimumStock: 2 },
    { name: 'Pork', unit: 'kg', currentPrice: 150000, stockQuantity: 10, minimumStock: 4 },
    { name: 'Coffee', unit: 'kg', currentPrice: 200000, stockQuantity: 5, minimumStock: 2 },
    { name: 'Milk', unit: 'liter', currentPrice: 30000, stockQuantity: 8, minimumStock: 3 },
    { name: 'Sugar', unit: 'kg', currentPrice: 22000, stockQuantity: 15, minimumStock: 5 },
    { name: 'Ice', unit: 'kg', currentPrice: 5000, stockQuantity: 30, minimumStock: 10 },
  ];
  const ingredientByName = new Map<string, string>();
  for (const i of ingredients) {
    const saved = await prisma.ingredient.upsert({ where: { name: i.name }, update: {}, create: i });
    ingredientByName.set(i.name, saved.id);
  }

  // Seed sample Bill-of-Materials (Recipe) for every product
  const recipeSeeds: Array<{ product: string; ingredient: string; quantity: number }> = [
    { product: 'Pho Bo', ingredient: 'Beef', quantity: 0.2 },
    { product: 'Pho Bo', ingredient: 'Rice noodles', quantity: 0.25 },
    { product: 'Pho Bo', ingredient: 'Herbs', quantity: 0.05 },
    { product: 'Bun Cha', ingredient: 'Pork', quantity: 0.2 },
    { product: 'Bun Cha', ingredient: 'Rice noodles', quantity: 0.25 },
    { product: 'Bun Cha', ingredient: 'Herbs', quantity: 0.05 },
    { product: 'Tra Da', ingredient: 'Ice', quantity: 0.2 },
    { product: 'Tra Da', ingredient: 'Sugar', quantity: 0.01 },
    { product: 'Ca Phe Sua', ingredient: 'Coffee', quantity: 0.025 },
    { product: 'Ca Phe Sua', ingredient: 'Milk', quantity: 0.04 },
    { product: 'Ca Phe Sua', ingredient: 'Ice', quantity: 0.15 },
    { product: 'Ca Phe Sua', ingredient: 'Sugar', quantity: 0.01 },
    { product: 'Che Thai', ingredient: 'Milk', quantity: 0.08 },
    { product: 'Che Thai', ingredient: 'Sugar', quantity: 0.03 },
    { product: 'Che Thai', ingredient: 'Ice', quantity: 0.15 },
  ];

  for (const r of recipeSeeds) {
    const productId = productByName.get(r.product);
    const ingredientId = ingredientByName.get(r.ingredient);
    if (!productId || !ingredientId) {
      throw new Error(`Missing product/ingredient for recipe: ${r.product} -> ${r.ingredient}`);
    }
    await prisma.recipe.upsert({
      where: { productId_ingredientId: { productId, ingredientId } },
      update: { quantity: r.quantity },
      create: { productId, ingredientId, quantity: r.quantity },
    });
  }

  // Seed sample suppliers & expenses if none exist yet
  if ((await prisma.supplier.count()) === 0) {
    await prisma.supplier.createMany({
      data: [
        {
          name: 'Công ty Thực phẩm Sạch Việt Nam',
          phone: '0901234567',
          email: 'sales@tpviet.vn',
          address: 'KCN Tân Bình, TP.HCM',
        },
        {
          name: 'Nông sản & Cà phê Tây Nguyên',
          phone: '0909888777',
          email: 'order@taynguyen.vn',
          address: 'Buôn Ma Thuột, Đắk Lắk',
        },
      ],
    });
  }

  if ((await prisma.expense.count()) === 0) {
    const today = new Date();
    await prisma.expense.createMany({
      data: [
        {
          category: 'Mặt bằng',
          description: 'Tiền thuê mặt bằng tháng hiện tại',
          amount: 12000000,
          expenseDate: today,
        },
        {
          category: 'Điện nước',
          description: 'Chi phí điện, nước và gas bếp',
          amount: 2500000,
          expenseDate: today,
        },
      ],
    });
  }

  console.log(
    `Seed done. admin=${admin.email}, staff=${staff.email}, tables=${tables.length}, recipes=${recipeSeeds.length}`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
