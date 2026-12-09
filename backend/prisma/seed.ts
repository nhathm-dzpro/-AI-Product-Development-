/// <reference types="node" />
import process from 'node:process';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Development/testing seed only. Safe & idempotent via upsert.
async function main(): Promise<void> {
  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const staffPassword = await bcrypt.hash('Staff@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@aln.local' },
    update: { phone: '0901000001' },
    create: {
      name: 'Admin',
      email: 'admin@aln.local',
      phone: '0901000001',
      password: adminPassword,
      role: 'ADMIN',
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: 'staff@aln.local' },
    update: { phone: '0901000002' },
    create: {
      name: 'Staff',
      email: 'staff@aln.local',
      phone: '0901000002',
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

  // 1. Categories (preserve legacy categories + add 5 Vietnamese F&B categories)
  const categorySeeds = [
    { name: 'Main', description: 'Main dishes' },
    { name: 'Drinks', description: 'Beverages' },
    { name: 'Dessert', description: 'Desserts' },
    {
      name: 'Combo Lẩu Đặc Biệt',
      description: 'Các nồi lẩu đặc trưng đầy đặn dành cho nhóm 2–4 người',
    },
    {
      name: 'Món Nướng & Xào',
      description: 'Hải sản và thịt bò Mỹ nướng sốt đậm đà, xào nóng trên chảo gang',
    },
    {
      name: 'Món Chính & Cơm',
      description: 'Cơm chiên, cơm gà, mì xào và các món mặn ăn no chuẩn vị',
    },
    {
      name: 'Khai Vị & Ăn Kèm',
      description: 'Món khai vị giòn rụm, gỏi thanh mát và đĩa nhúng lẩu gọi thêm',
    },
    {
      name: 'Đồ Uống & Tráng Miệng',
      description: 'Trà trái cây pha chế tươi, nước ngọt và bia giải khát',
    },
  ];

  const categories = await Promise.all(
    categorySeeds.map((c) =>
      prisma.category.upsert({
        where: { name: c.name },
        update: { description: c.description },
        create: c,
      })
    )
  );
  const categoryByName = new Map(categories.map((c) => [c.name, c.id]));

  // 2. Ingredients (preserve legacy ingredients + add 20 realistic Vietnamese ingredients)
  // Includes 2 intentional low_stock items (Nấm kim châm, Đào ngâm) for low-stock alert demos.
  const ingredientSeeds = [
    { name: 'Beef', unit: 'kg', currentPrice: 280000, stockQuantity: 12, minimumStock: 5 },
    { name: 'Rice noodles', unit: 'kg', currentPrice: 25000, stockQuantity: 20, minimumStock: 5 },
    { name: 'Herbs', unit: 'kg', currentPrice: 40000, stockQuantity: 3, minimumStock: 2 },
    { name: 'Pork', unit: 'kg', currentPrice: 150000, stockQuantity: 10, minimumStock: 4 },
    { name: 'Coffee', unit: 'kg', currentPrice: 200000, stockQuantity: 5, minimumStock: 2 },
    { name: 'Milk', unit: 'liter', currentPrice: 30000, stockQuantity: 8, minimumStock: 3 },
    { name: 'Sugar', unit: 'kg', currentPrice: 22000, stockQuantity: 15, minimumStock: 5 },
    { name: 'Ice', unit: 'kg', currentPrice: 5000, stockQuantity: 30, minimumStock: 10 },
    // Vietnamese F&B & Hotpot inventory
    { name: 'Thịt bò Mỹ', unit: 'kg', currentPrice: 310000, stockQuantity: 18, minimumStock: 5 },
    { name: 'Tôm sú tươi', unit: 'kg', currentPrice: 360000, stockQuantity: 12, minimumStock: 4 },
    { name: 'Mực ống tươi', unit: 'kg', currentPrice: 290000, stockQuantity: 10, minimumStock: 3 },
    { name: 'Cá diêu hồng', unit: 'kg', currentPrice: 95000, stockQuantity: 15, minimumStock: 4 },
    { name: 'Thịt ba chỉ heo', unit: 'kg', currentPrice: 160000, stockQuantity: 14, minimumStock: 4 },
    { name: 'Gà ta', unit: 'kg', currentPrice: 145000, stockQuantity: 16, minimumStock: 5 },
    { name: 'Xương ống hầm nước dùng', unit: 'kg', currentPrice: 85000, stockQuantity: 20, minimumStock: 6 },
    { name: 'Cốt lẩu Thái Tomyum', unit: 'gói', currentPrice: 38000, stockQuantity: 35, minimumStock: 10 },
    { name: 'Cốt lẩu Riêu cua', unit: 'gói', currentPrice: 45000, stockQuantity: 25, minimumStock: 8 },
    { name: 'Rau nhúng lẩu tổng hợp', unit: 'kg', currentPrice: 45000, stockQuantity: 18, minimumStock: 5 },
    { name: 'Nấm kim châm', unit: 'gói', currentPrice: 16000, stockQuantity: 4, minimumStock: 8 },
    { name: 'Mì trứng / Bún tươi', unit: 'gói', currentPrice: 12000, stockQuantity: 60, minimumStock: 15 },
    { name: 'Gạo tẻ thơm', unit: 'kg', currentPrice: 26000, stockQuantity: 40, minimumStock: 10 },
    { name: 'Khoai tây', unit: 'kg', currentPrice: 32000, stockQuantity: 22, minimumStock: 6 },
    { name: 'Đậu hũ non', unit: 'hộp', currentPrice: 14000, stockQuantity: 30, minimumStock: 10 },
    { name: 'Trà đen / Trà đào', unit: 'gói', currentPrice: 15000, stockQuantity: 45, minimumStock: 12 },
    { name: 'Đào ngâm', unit: 'hộp', currentPrice: 55000, stockQuantity: 2, minimumStock: 5 },
    { name: 'Chanh tươi & Sả', unit: 'kg', currentPrice: 35000, stockQuantity: 10, minimumStock: 3 },
    { name: 'Bia Tiger lon', unit: 'lon', currentPrice: 16500, stockQuantity: 96, minimumStock: 24 },
    { name: 'Nước ngọt lon', unit: 'lon', currentPrice: 8500, stockQuantity: 80, minimumStock: 20 },
  ];

  const ingredientByName = new Map<string, string>();
  for (const ing of ingredientSeeds) {
    const saved = await prisma.ingredient.upsert({
      where: { name: ing.name },
      update: {},
      create: ing,
    });
    ingredientByName.set(ing.name, saved.id);
  }

  // 3. Products (preserve legacy 5 products + add 20 rich Vietnamese products across 5 categories)
  const productSeeds = [
    // Legacy seed products
    {
      name: 'Pho Bo',
      sellingPrice: 55000,
      category: 'Main',
      description: 'Phở bò truyền thống nước dùng ninh xương 12 giờ',
      imageUrl: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Bun Cha',
      sellingPrice: 45000,
      category: 'Main',
      description: 'Bún chả Hà Nội thịt nướng than hoa',
      imageUrl: 'https://images.unsplash.com/photo-1552611052-33e04de081de?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Tra Da',
      sellingPrice: 10000,
      category: 'Drinks',
      description: 'Trà đá giải nhiệt',
      imageUrl: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Ca Phe Sua',
      sellingPrice: 25000,
      category: 'Drinks',
      description: 'Cà phê phin sữa đặc truyền thống',
      imageUrl: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Che Thai',
      sellingPrice: 25000,
      category: 'Dessert',
      description: 'Chè Thái sầu riêng sữa tươi',
      imageUrl: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80',
    },

    // Nhóm 1: Combo Lẩu Đặc Biệt (4 món)
    {
      name: 'Combo Lẩu Thái Hải Sản (2–3 người)',
      sellingPrice: 299000,
      category: 'Combo Lẩu Đặc Biệt',
      description:
        'Nước lẩu Tomyum chua cay chuẩn vị Thái kèm tôm sú tươi, mực ống, thịt bò Mỹ, rau nhúng tổng hợp, nấm kim châm và 2 gói mì.',
      imageUrl: 'https://images.unsplash.com/photo-1555126634-323283e090fa?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Combo Lẩu Bò Nhúng Dấm / Thập Cẩm (4 người)',
      sellingPrice: 399000,
      category: 'Combo Lẩu Đặc Biệt',
      description:
        '0.5kg thịt bò Mỹ thái lát mềm ngọt, nước dùng hầm xương thanh dịu, đậu hũ non, rau nhúng lẩu, nấm kim châm và bún tươi.',
      imageUrl: 'https://images.unsplash.com/photo-1617093727343-374698b1b08d?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Combo Lẩu Riêu Cua Bắp Bò (4 người)',
      sellingPrice: 429000,
      category: 'Combo Lẩu Đặc Biệt',
      description:
        'Nước dùng riêu cua đồng béo ngậy thơm gạch cua, bắp bò Mỹ, đậu hũ non, rau sống ăn kèm và bún tươi.',
      imageUrl: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Combo Lẩu Gà Lá É Đà Lạt (2–3 người)',
      sellingPrice: 279000,
      category: 'Combo Lẩu Đặc Biệt',
      description:
        'Nửa con gà ta chắc thịt hầm nước xương ngọt thanh, thơm nồng lá é, nấm kim châm, rau nhúng và bún tươi.',
      imageUrl: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=800&q=80',
    },

    // Nhóm 2: Món Nướng & Xào (4 món)
    {
      name: 'Ba Chỉ Bò Mỹ Nướng Sốt Tiêu Đen',
      sellingPrice: 135000,
      category: 'Món Nướng & Xào',
      description:
        'Ba chỉ bò Mỹ nướng xèo xèo trên chảo gang nóng, phủ sốt tiêu đen Phú Quốc đậm đà, ăn kèm rau tươi.',
      imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Mực Ống Nướng Sa Tế',
      sellingPrice: 145000,
      category: 'Món Nướng & Xào',
      description:
        'Mực ống tươi nguyên con ướp sa tế sả ớt nướng than hồng giòn ngọt, chấm muối ớt xanh chanh tươi.',
      imageUrl: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Tôm Sú Nướng Muối Ớt',
      sellingPrice: 155000,
      category: 'Món Nướng & Xào',
      description:
        'Tôm sú tươi size lớn áo lớp muối ớt cay nhẹ, nướng lửa vừa giữ trọn vị ngọt thịt.',
      imageUrl: 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Bò Lúc Lắc Khoai Tây',
      sellingPrice: 125000,
      category: 'Món Nướng & Xào',
      description:
        'Thịt bò Mỹ cắt vuông áp chảo lửa lớn mềm mọng, dùng kèm khoai tây chiên giòn rụm.',
      imageUrl: 'https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=800&q=80',
    },

    // Nhóm 3: Món Chính & Cơm (4 món)
    {
      name: 'Cơm Gà Xối Mỡ Da Giòn',
      sellingPrice: 55000,
      category: 'Món Chính & Cơm',
      description:
        'Đùi gà ta xối mỡ vàng ươm da giòn rụm, cơm gạo thơm rang tơi hạt ăn kèm nước tương tỏi ớt.',
      imageUrl: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Cơm Chiên Hải Sản Dương Châu',
      sellingPrice: 65000,
      category: 'Món Chính & Cơm',
      description:
        'Cơm chiên lửa lớn tơi hạt cùng tôm sú, mực ống tươi cắt hạt lựu thơm lừng.',
      imageUrl: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Mì Xào Bò Rau Cải',
      sellingPrice: 60000,
      category: 'Món Chính & Cơm',
      description:
        'Mì trứng dai mềm xào nhanh tay với thịt bò Mỹ thái mỏng và rau cải xanh giòn ngọt.',
      imageUrl: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Cá Diêu Hồng Hấp Xì Dầu',
      sellingPrice: 165000,
      category: 'Món Chính & Cơm',
      description:
        'Cá diêu hồng nguyên con hấp xì dầu Hồng Kông thơm gừng sả, thịt cá trắng ngọt mềm.',
      imageUrl: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&q=80',
    },

    // Nhóm 4: Khai Vị & Ăn Kèm (4 món)
    {
      name: 'Khoai Tây Chiên Bơ Tỏi',
      sellingPrice: 39000,
      category: 'Khai Vị & Ăn Kèm',
      description:
        'Khoai tây cắt thanh chiên vàng giòn lắc bơ tỏi thơm béo, chấm tương ớt và sốt mayonnaise.',
      imageUrl: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Đậu Hũ Chiên Giòn Chấm Mắm Hành',
      sellingPrice: 35000,
      category: 'Khai Vị & Ăn Kèm',
      description:
        'Đậu hũ non ngoài giòn trong mềm béo, rưới mỡ hành và nước mắm tỏi ớt chua ngọt.',
      imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Gỏi Ngó Sen Tôm Thịt',
      sellingPrice: 75000,
      category: 'Khai Vị & Ăn Kèm',
      description:
        'Ngó sen giòn sần sật trộn tôm sú, thịt ba chỉ heo, rau thơm và nước trộn gỏi chanh tỏi.',
      imageUrl: 'https://images.unsplash.com/photo-1543826173-70651703c5a4?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Đĩa Rau & Nấm Nhúng Lẩu Thêm',
      sellingPrice: 45000,
      category: 'Khai Vị & Ăn Kèm',
      description:
        'Đĩa rau nhúng lẩu tổng hợp tươi xanh kèm 1 gói nấm kim châm gọi thêm cho bàn lẩu.',
      imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
    },

    // Nhóm 5: Đồ Uống & Tráng Miệng (4 món)
    {
      name: 'Trà Đào Cam Sả',
      sellingPrice: 32000,
      category: 'Đồ Uống & Tráng Miệng',
      description:
        'Trà đào ủ lạnh thơm hương sả tươi, thêm lát đào ngâm giòn ngọt thanh mát.',
      imageUrl: 'https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Trà Chanh Giã Tay',
      sellingPrice: 25000,
      category: 'Đồ Uống & Tráng Miệng',
      description:
        'Trà đen pha cùng nước cốt chanh tươi giã tay thơm tinh dầu vỏ chanh cực sảng khoái.',
      imageUrl: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Coca-Cola / Sprite Lon',
      sellingPrice: 18000,
      category: 'Đồ Uống & Tráng Miệng',
      description: 'Nước ngọt có gas ướp lạnh phục vụ kèm ly đá viên.',
      imageUrl: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=800&q=80',
    },
    {
      name: 'Tháp Bia Tươi / Combo 4 Lon Tiger',
      sellingPrice: 85000,
      category: 'Đồ Uống & Tráng Miệng',
      description: 'Combo 4 lon bia Tiger ướp lạnh sâu, lựa chọn hoàn hảo cho bàn lẩu nướng.',
      imageUrl: 'https://images.unsplash.com/photo-1535958636474-b021ee887b13?auto=format&fit=crop&w=800&q=80',
    },
  ];

  const productByName = new Map<string, string>();
  for (const p of productSeeds) {
    const categoryId = categoryByName.get(p.category);
    if (!categoryId) throw new Error(`Missing category ${p.category}`);
    const saved = await prisma.product.upsert({
      where: { categoryId_name: { categoryId, name: p.name } },
      update: {
        description: p.description,
        sellingPrice: p.sellingPrice,
        imageUrl: p.imageUrl,
      },
      create: {
        name: p.name,
        sellingPrice: p.sellingPrice,
        categoryId,
        description: p.description,
        imageUrl: p.imageUrl,
        status: 'AVAILABLE',
      },
    });
    productByName.set(p.name, saved.id);
  }

  // 4. Recipe BOMs (Legacy 15 recipes + Full BOM for all 20 Vietnamese products)
  const recipeSeeds: Array<{ product: string; ingredient: string; quantity: number }> = [
    // Legacy products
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

    // Combo Lẩu Đặc Biệt (5–7 nguyên liệu mỗi combo để minh họa trừ kho BOM đồng loạt)
    { product: 'Combo Lẩu Thái Hải Sản (2–3 người)', ingredient: 'Cốt lẩu Thái Tomyum', quantity: 1 },
    { product: 'Combo Lẩu Thái Hải Sản (2–3 người)', ingredient: 'Tôm sú tươi', quantity: 0.25 },
    { product: 'Combo Lẩu Thái Hải Sản (2–3 người)', ingredient: 'Mực ống tươi', quantity: 0.2 },
    { product: 'Combo Lẩu Thái Hải Sản (2–3 người)', ingredient: 'Thịt bò Mỹ', quantity: 0.2 },
    { product: 'Combo Lẩu Thái Hải Sản (2–3 người)', ingredient: 'Rau nhúng lẩu tổng hợp', quantity: 0.4 },
    { product: 'Combo Lẩu Thái Hải Sản (2–3 người)', ingredient: 'Nấm kim châm', quantity: 1 },
    { product: 'Combo Lẩu Thái Hải Sản (2–3 người)', ingredient: 'Mì trứng / Bún tươi', quantity: 2 },

    { product: 'Combo Lẩu Bò Nhúng Dấm / Thập Cẩm (4 người)', ingredient: 'Thịt bò Mỹ', quantity: 0.5 },
    { product: 'Combo Lẩu Bò Nhúng Dấm / Thập Cẩm (4 người)', ingredient: 'Xương ống hầm nước dùng', quantity: 0.4 },
    { product: 'Combo Lẩu Bò Nhúng Dấm / Thập Cẩm (4 người)', ingredient: 'Đậu hũ non', quantity: 1 },
    { product: 'Combo Lẩu Bò Nhúng Dấm / Thập Cẩm (4 người)', ingredient: 'Rau nhúng lẩu tổng hợp', quantity: 0.5 },
    { product: 'Combo Lẩu Bò Nhúng Dấm / Thập Cẩm (4 người)', ingredient: 'Nấm kim châm', quantity: 1 },
    { product: 'Combo Lẩu Bò Nhúng Dấm / Thập Cẩm (4 người)', ingredient: 'Mì trứng / Bún tươi', quantity: 2 },

    { product: 'Combo Lẩu Riêu Cua Bắp Bò (4 người)', ingredient: 'Cốt lẩu Riêu cua', quantity: 1 },
    { product: 'Combo Lẩu Riêu Cua Bắp Bò (4 người)', ingredient: 'Thịt bò Mỹ', quantity: 0.45 },
    { product: 'Combo Lẩu Riêu Cua Bắp Bò (4 người)', ingredient: 'Xương ống hầm nước dùng', quantity: 0.35 },
    { product: 'Combo Lẩu Riêu Cua Bắp Bò (4 người)', ingredient: 'Đậu hũ non', quantity: 2 },
    { product: 'Combo Lẩu Riêu Cua Bắp Bò (4 người)', ingredient: 'Rau nhúng lẩu tổng hợp', quantity: 0.5 },
    { product: 'Combo Lẩu Riêu Cua Bắp Bò (4 người)', ingredient: 'Mì trứng / Bún tươi', quantity: 2 },

    { product: 'Combo Lẩu Gà Lá É Đà Lạt (2–3 người)', ingredient: 'Gà ta', quantity: 0.7 },
    { product: 'Combo Lẩu Gà Lá É Đà Lạt (2–3 người)', ingredient: 'Xương ống hầm nước dùng', quantity: 0.3 },
    { product: 'Combo Lẩu Gà Lá É Đà Lạt (2–3 người)', ingredient: 'Rau nhúng lẩu tổng hợp', quantity: 0.35 },
    { product: 'Combo Lẩu Gà Lá É Đà Lạt (2–3 người)', ingredient: 'Nấm kim châm', quantity: 1 },
    { product: 'Combo Lẩu Gà Lá É Đà Lạt (2–3 người)', ingredient: 'Mì trứng / Bún tươi', quantity: 2 },

    // Món Nướng & Xào
    { product: 'Ba Chỉ Bò Mỹ Nướng Sốt Tiêu Đen', ingredient: 'Thịt bò Mỹ', quantity: 0.25 },
    { product: 'Ba Chỉ Bò Mỹ Nướng Sốt Tiêu Đen', ingredient: 'Rau nhúng lẩu tổng hợp', quantity: 0.1 },

    { product: 'Mực Ống Nướng Sa Tế', ingredient: 'Mực ống tươi', quantity: 0.3 },
    { product: 'Mực Ống Nướng Sa Tế', ingredient: 'Chanh tươi & Sả', quantity: 0.05 },

    { product: 'Tôm Sú Nướng Muối Ớt', ingredient: 'Tôm sú tươi', quantity: 0.3 },
    { product: 'Tôm Sú Nướng Muối Ớt', ingredient: 'Chanh tươi & Sả', quantity: 0.05 },

    { product: 'Bò Lúc Lắc Khoai Tây', ingredient: 'Thịt bò Mỹ', quantity: 0.22 },
    { product: 'Bò Lúc Lắc Khoai Tây', ingredient: 'Khoai tây', quantity: 0.25 },

    // Món Chính & Cơm
    { product: 'Cơm Gà Xối Mỡ Da Giòn', ingredient: 'Gà ta', quantity: 0.25 },
    { product: 'Cơm Gà Xối Mỡ Da Giòn', ingredient: 'Gạo tẻ thơm', quantity: 0.18 },

    { product: 'Cơm Chiên Hải Sản Dương Châu', ingredient: 'Gạo tẻ thơm', quantity: 0.2 },
    { product: 'Cơm Chiên Hải Sản Dương Châu', ingredient: 'Tôm sú tươi', quantity: 0.08 },
    { product: 'Cơm Chiên Hải Sản Dương Châu', ingredient: 'Mực ống tươi', quantity: 0.08 },

    { product: 'Mì Xào Bò Rau Cải', ingredient: 'Mì trứng / Bún tươi', quantity: 1 },
    { product: 'Mì Xào Bò Rau Cải', ingredient: 'Thịt bò Mỹ', quantity: 0.12 },
    { product: 'Mì Xào Bò Rau Cải', ingredient: 'Rau nhúng lẩu tổng hợp', quantity: 0.12 },

    { product: 'Cá Diêu Hồng Hấp Xì Dầu', ingredient: 'Cá diêu hồng', quantity: 0.85 },
    { product: 'Cá Diêu Hồng Hấp Xì Dầu', ingredient: 'Chanh tươi & Sả', quantity: 0.08 },
    { product: 'Cá Diêu Hồng Hấp Xì Dầu', ingredient: 'Rau nhúng lẩu tổng hợp', quantity: 0.15 },

    // Khai Vị & Ăn Kèm
    { product: 'Khoai Tây Chiên Bơ Tỏi', ingredient: 'Khoai tây', quantity: 0.3 },

    { product: 'Đậu Hũ Chiên Giòn Chấm Mắm Hành', ingredient: 'Đậu hũ non', quantity: 1 },

    { product: 'Gỏi Ngó Sen Tôm Thịt', ingredient: 'Tôm sú tươi', quantity: 0.1 },
    { product: 'Gỏi Ngó Sen Tôm Thịt', ingredient: 'Thịt ba chỉ heo', quantity: 0.12 },
    { product: 'Gỏi Ngó Sen Tôm Thịt', ingredient: 'Rau nhúng lẩu tổng hợp', quantity: 0.15 },
    { product: 'Gỏi Ngó Sen Tôm Thịt', ingredient: 'Chanh tươi & Sả', quantity: 0.05 },

    { product: 'Đĩa Rau & Nấm Nhúng Lẩu Thêm', ingredient: 'Rau nhúng lẩu tổng hợp', quantity: 0.35 },
    { product: 'Đĩa Rau & Nấm Nhúng Lẩu Thêm', ingredient: 'Nấm kim châm', quantity: 1 },

    // Đồ Uống & Tráng Miệng
    { product: 'Trà Đào Cam Sả', ingredient: 'Trà đen / Trà đào', quantity: 1 },
    { product: 'Trà Đào Cam Sả', ingredient: 'Đào ngâm', quantity: 0.15 },
    { product: 'Trà Đào Cam Sả', ingredient: 'Chanh tươi & Sả', quantity: 0.05 },

    { product: 'Trà Chanh Giã Tay', ingredient: 'Trà đen / Trà đào', quantity: 1 },
    { product: 'Trà Chanh Giã Tay', ingredient: 'Chanh tươi & Sả', quantity: 0.08 },

    { product: 'Coca-Cola / Sprite Lon', ingredient: 'Nước ngọt lon', quantity: 1 },

    { product: 'Tháp Bia Tươi / Combo 4 Lon Tiger', ingredient: 'Bia Tiger lon', quantity: 4 },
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

  // 5. Suppliers & Expenses (only insert if empty)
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

  const [totalCategories, totalIngredients, totalProducts, totalRecipes, totalTables] =
    await Promise.all([
      prisma.category.count(),
      prisma.ingredient.count(),
      prisma.product.count(),
      prisma.recipe.count(),
      prisma.table.count(),
    ]);

  console.log(
    `Seed done. admin=${admin.email}, staff=${staff.email}, tables=${totalTables}, categories=${totalCategories}, ingredients=${totalIngredients}, products=${totalProducts}, recipes=${totalRecipes}`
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
