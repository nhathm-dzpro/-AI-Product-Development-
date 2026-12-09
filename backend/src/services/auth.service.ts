import { prisma } from '../config/database.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { signToken } from '../utils/jwt.js';
import type { AuthTokens, AuthUser } from '../types/index.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  password: string;
}

function toAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role as AuthUser['role'],
  };
}

function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.trim().replace(/[\s.-]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+84')) return `0${digits.slice(3)}`;
  if (digits.startsWith('84') && digits.length >= 10) return `0${digits.slice(2)}`;
  return digits;
}

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const authService = {
  async register(
    name: string,
    email: string,
    plainPassword: string,
    phone?: string
  ): Promise<AuthTokens> {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = normalizePhone(phone);

    const existingEmail = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingEmail) {
      throw new HttpError(409, 'Email này đã được đăng ký. Vui lòng dùng email khác.');
    }

    if (normalizedPhone) {
      const existingPhone = await prisma.user.findUnique({ where: { phone: normalizedPhone } });
      if (existingPhone) {
        throw new HttpError(409, 'Số điện thoại này đã được đăng ký.');
      }
    }

    const password = await hashPassword(plainPassword);
    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        phone: normalizedPhone,
        password,
      },
    });
    const authUser = toAuthUser(user);
    const token = signToken({ sub: user.id, email: user.email, role: user.role });
    return { token, user: authUser };
  },

  async login(identifier: string, password: string): Promise<AuthTokens> {
    const trimmed = identifier.trim();
    const isEmail = trimmed.includes('@');
    const normalizedEmail = trimmed.toLowerCase();
    const normalizedPhone = normalizePhone(trimmed);

    const user = isEmail
      ? await prisma.user.findFirst({
          where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        })
      : await prisma.user.findFirst({
          where: {
            OR: [
              ...(normalizedPhone ? [{ phone: normalizedPhone }] : []),
              { email: { equals: normalizedEmail, mode: 'insensitive' } },
            ],
          },
        });

    if (!user) {
      throw new HttpError(401, 'Email/Số điện thoại hoặc mật khẩu không chính xác');
    }

    const valid = await verifyPassword(password, user.password);
    if (!valid) {
      throw new HttpError(401, 'Email/Số điện thoại hoặc mật khẩu không chính xác');
    }

    const token = signToken({ sub: user.id, email: user.email, role: user.role });
    return { token, user: toAuthUser(user) };
  },

  async me(userId: string): Promise<AuthUser> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new HttpError(404, 'User not found');
    return toAuthUser(user);
  },
};
