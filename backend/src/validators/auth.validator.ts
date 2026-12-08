import { z } from 'zod';

const phoneRegex = /^(\+84|84|0)[0-9]{8,10}$/;

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Họ và tên cần tối thiểu 2 ký tự'),
    email: z.string().trim().email('Địa chỉ email không hợp lệ'),
    phone: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s.-]/g, ''))
      .refine((val) => val === '' || phoneRegex.test(val), {
        message: 'Số điện thoại không hợp lệ (VD: 0905123456)',
      })
      .optional(),
    password: z.string().min(6, 'Mật khẩu cần tối thiểu 6 ký tự'),
  }),
});

export const loginSchema = z.object({
  body: z
    .object({
      identifier: z.string().trim().min(1).optional(),
      email: z.string().trim().min(1).optional(),
      phone: z.string().trim().min(1).optional(),
      password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
    })
    .refine((b) => Boolean(b.identifier || b.email || b.phone), {
      message: 'Vui lòng nhập Email hoặc Số điện thoại',
    }),
});
