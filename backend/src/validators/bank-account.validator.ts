import { z } from 'zod';

export const createBankAccountSchema = z.object({
  body: z.object({
    bankId: z
      .string()
      .trim()
      .min(2, 'Mã ngân hàng tối thiểu 2 ký tự (VD: MB, VCB, TCB)')
      .max(20, 'Mã ngân hàng tối đa 20 ký tự')
      .regex(/^[A-Za-z0-9_-]+$/, 'Mã ngân hàng chỉ chứa chữ cái và số'),
    bankName: z.string().trim().min(2, 'Vui lòng nhập tên ngân hàng hiển thị').max(100),
    accountNo: z
      .string()
      .trim()
      .transform((val) => val.replace(/\s+/g, ''))
      .refine((val) => /^[A-Za-z0-9]{4,30}$/.test(val), {
        message: 'Số tài khoản không hợp lệ (4–30 ký tự chữ/số)',
      }),
    accountName: z.string().trim().min(2, 'Vui lòng nhập tên chủ tài khoản').max(120),
    isDefault: z.boolean().optional(),
  }),
});

export const bankAccountIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'BankAccount ID is required'),
  }),
});
