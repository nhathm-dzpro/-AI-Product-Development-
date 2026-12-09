import 'dotenv/config';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 5000),
  databaseUrl: process.env.DATABASE_URL ?? '',
  jwtSecret: required('JWT_SECRET', 'change-this-secret'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  aiApiKey: process.env.AI_API_KEY ?? '',
  nodeEnv: process.env.NODE_ENV ?? 'development',
  vietqr: {
    bankId: (process.env.VIETQR_BANK_ID ?? 'MB').trim(),
    accountNo: (process.env.VIETQR_ACCOUNT_NO ?? '0901234567').trim(),
    accountName: (process.env.VIETQR_ACCOUNT_NAME ?? 'HO MINH NHAT').trim(),
    template: (process.env.VIETQR_TEMPLATE ?? 'compact2').trim(),
  },
};
