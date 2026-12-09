import { prisma } from '../config/database.js';
import { HttpError } from './order.service.js';

export interface CreateBankAccountDto {
  bankId: string;
  bankName: string;
  accountNo: string;
  accountName: string;
  isDefault?: boolean | undefined;
}

/**
 * Strips Vietnamese diacritics and normalizes account holder name to uppercase ASCII
 * required by VietQR / NAPAS banking standards.
 */
export function normalizeAccountName(raw: string): string {
  return raw
    .trim()
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

export const bankAccountService = {
  async listActive() {
    return prisma.bankAccount.findMany({
      where: { isActive: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
  },

  async create(dto: CreateBankAccountDto) {
    const bankId = dto.bankId.trim().toUpperCase();
    const bankName = dto.bankName.trim();
    const accountNo = dto.accountNo.trim().replace(/\s+/g, '');
    const accountName = normalizeAccountName(dto.accountName);

    return prisma.$transaction(async (tx) => {
      const existingActiveCount = await tx.bankAccount.count({
        where: { isActive: true },
      });

      const shouldBeDefault = Boolean(dto.isDefault) || existingActiveCount === 0;

      if (shouldBeDefault) {
        await tx.bankAccount.updateMany({
          where: { isActive: true, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.bankAccount.create({
        data: {
          bankId,
          bankName,
          accountNo,
          accountName,
          isDefault: shouldBeDefault,
          isActive: true,
        },
      });
    });
  },

  async setDefault(id: string) {
    return prisma.$transaction(async (tx) => {
      const target = await tx.bankAccount.findUnique({ where: { id } });
      if (!target || !target.isActive) {
        throw new HttpError(404, 'Không tìm thấy tài khoản ngân hàng');
      }

      await tx.bankAccount.updateMany({
        where: { isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });

      return tx.bankAccount.update({
        where: { id },
        data: { isDefault: true },
      });
    });
  },

  async remove(id: string) {
    return prisma.$transaction(async (tx) => {
      const target = await tx.bankAccount.findUnique({ where: { id } });
      if (!target || !target.isActive) {
        throw new HttpError(404, 'Không tìm thấy tài khoản ngân hàng');
      }

      await tx.bankAccount.update({
        where: { id },
        data: { isActive: false, isDefault: false },
      });

      // If the removed account was default, automatically promote the next active account
      let nextDefaultId: string | null = null;
      if (target.isDefault) {
        const replacement = await tx.bankAccount.findFirst({
          where: { isActive: true, id: { not: id } },
          orderBy: { createdAt: 'asc' },
        });
        if (replacement) {
          await tx.bankAccount.update({
            where: { id: replacement.id },
            data: { isDefault: true },
          });
          nextDefaultId = replacement.id;
        }
      }

      return { deletedId: id, nextDefaultId };
    });
  },
};
