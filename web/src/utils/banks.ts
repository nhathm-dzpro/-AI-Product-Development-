export interface BankOption {
  key: string;
  bankId: string;
  bankName: string;
  shortCode: string;
  color: string;
  logoUrl: string | null;
  keywords: string;
}

// Verified official VietQR PNG logos + crisp native badge for Ví MoMo (#D82D8B)
export const VIETNAM_BANKS: BankOption[] = [
  {
    key: 'MOMO',
    bankId: '970454',
    bankName: 'Ví MoMo',
    shortCode: 'MoMo',
    color: '#D82D8B',
    logoUrl: null,
    keywords: 'momo vi dien tu vietqr 970454',
  },
  {
    key: 'MB',
    bankId: 'MB',
    bankName: 'MB Bank',
    shortCode: 'MB',
    color: '#1D4ED8',
    logoUrl: 'https://api.vietqr.io/img/MB.png',
    keywords: 'mb mbbank quan doi 970422',
  },
  {
    key: 'VCB',
    bankId: 'VCB',
    bankName: 'Vietcombank',
    shortCode: 'VCB',
    color: '#15803D',
    logoUrl: 'https://api.vietqr.io/img/VCB.png',
    keywords: 'vcb vietcombank ngoai thuong 970436',
  },
  {
    key: 'TCB',
    bankId: 'TCB',
    bankName: 'Techcombank',
    shortCode: 'TCB',
    color: '#DC2626',
    logoUrl: 'https://api.vietqr.io/img/TCB.png',
    keywords: 'tcb techcombank ky thuong 970407',
  },
  {
    key: 'BIDV',
    bankId: 'BIDV',
    bankName: 'BIDV',
    shortCode: 'BIDV',
    color: '#0369A1',
    logoUrl: 'https://api.vietqr.io/img/BIDV.png',
    keywords: 'bidv dau tu phat trien 970418',
  },
  {
    key: 'ACB',
    bankId: 'ACB',
    bankName: 'ACB',
    shortCode: 'ACB',
    color: '#2563EB',
    logoUrl: 'https://api.vietqr.io/img/ACB.png',
    keywords: 'acb a chau 970416',
  },
  {
    key: 'TPB',
    bankId: 'TPB',
    bankName: 'TPBank',
    shortCode: 'TPB',
    color: '#7C3AED',
    logoUrl: 'https://api.vietqr.io/img/TPB.png',
    keywords: 'tpb tpbank tien phong 970423',
  },
  {
    key: 'ICB',
    bankId: 'ICB',
    bankName: 'VietinBank',
    shortCode: 'ICB',
    color: '#0284C7',
    logoUrl: 'https://api.vietqr.io/img/ICB.png',
    keywords: 'icb vietinbank cong thuong 970415',
  },
  {
    key: 'VPB',
    bankId: 'VPB',
    bankName: 'VPBank',
    shortCode: 'VPB',
    color: '#16A34A',
    logoUrl: 'https://api.vietqr.io/img/VPB.png',
    keywords: 'vpb vpbank viet nam thinh vuong 970432',
  },
  {
    key: 'STB',
    bankId: 'STB',
    bankName: 'Sacombank',
    shortCode: 'STB',
    color: '#1E40AF',
    logoUrl: 'https://api.vietqr.io/img/STB.png',
    keywords: 'stb sacombank sai gon thuong tin 970403',
  },
  {
    key: 'VBA',
    bankId: 'VBA',
    bankName: 'Agribank',
    shortCode: 'AGR',
    color: '#9F1239',
    logoUrl: 'https://api.vietqr.io/img/VBA.png',
    keywords: 'vba agribank nong nghiep 970405',
  },
  {
    key: 'HDB',
    bankId: 'HDB',
    bankName: 'HDBank',
    shortCode: 'HDB',
    color: '#B91C1C',
    logoUrl: 'https://api.vietqr.io/img/HDB.png',
    keywords: 'hdb hdbank phat trien tphcm 970437',
  },
  {
    key: 'VIB',
    bankId: 'VIB',
    bankName: 'VIB',
    shortCode: 'VIB',
    color: '#EA580C',
    logoUrl: 'https://api.vietqr.io/img/VIB.png',
    keywords: 'vib quoc te 970441',
  },
  {
    key: 'SHB',
    bankId: 'SHB',
    bankName: 'SHB',
    shortCode: 'SHB',
    color: '#D97706',
    logoUrl: 'https://api.vietqr.io/img/SHB.png',
    keywords: 'shb sai gon ha noi 970443',
  },
  {
    key: 'OCB',
    bankId: 'OCB',
    bankName: 'OCB',
    shortCode: 'OCB',
    color: '#0D9488',
    logoUrl: 'https://api.vietqr.io/img/OCB.png',
    keywords: 'ocb phuong dong 970448',
  },
  {
    key: 'MSB',
    bankId: 'MSB',
    bankName: 'MSB',
    shortCode: 'MSB',
    color: '#C2410C',
    logoUrl: 'https://api.vietqr.io/img/MSB.png',
    keywords: 'msb hang hai 970426',
  },
];

export function findBankMeta(bankId: string): BankOption {
  const normalized = bankId.trim().toUpperCase();
  const match = VIETNAM_BANKS.find(
    (b) =>
      b.bankId.toUpperCase() === normalized ||
      b.key.toUpperCase() === normalized ||
      b.keywords.toUpperCase().includes(normalized)
  );
  if (match) return match;
  return {
    key: normalized,
    bankId: normalized,
    bankName: normalized,
    shortCode: normalized.slice(0, 4),
    color: '#334155',
    logoUrl: `https://api.vietqr.io/img/${normalized}.png`,
    keywords: normalized.toLowerCase(),
  };
}
