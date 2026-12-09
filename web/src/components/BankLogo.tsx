import { useState } from 'react';
import type { BankOption } from '../utils/banks';

interface BankLogoProps {
  bank: BankOption;
  variant?: 'boxed' | 'grid';
}

export function BankLogo({ bank, variant = 'boxed' }: BankLogoProps) {
  const [imgError, setImgError] = useState(false);
  const isMoMo = bank.key === 'MOMO' || bank.bankId === '970454';
  const showImage = Boolean(bank.logoUrl) && !imgError;

  if (variant === 'grid') {
    return (
      <div className="flex h-12 w-full items-center justify-center">
        {isMoMo ? (
          <div className="flex h-11 w-11 flex-col items-center justify-center rounded-xl bg-[#D82D8B] text-white font-black leading-[0.95] text-[13px] tracking-wide">
            <span>mo</span>
            <span>mo</span>
          </div>
        ) : showImage ? (
          <img
            src={bank.logoUrl!}
            alt={bank.bankName}
            className="h-10 max-w-[88%] object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className="flex h-11 w-11 items-center justify-center rounded-xl text-xs font-extrabold text-white"
            style={{ backgroundColor: bank.color }}
          >
            {bank.shortCode}
          </div>
        )}
      </div>
    );
  }

  // Uniform 48x48 white rounded container for saved lists & selectors
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-white p-1.5">
      {isMoMo ? (
        <div className="flex h-[34px] w-[34px] flex-col items-center justify-center rounded-lg bg-[#D82D8B] text-white font-black leading-[0.95] text-[11px] tracking-wide">
          <span>mo</span>
          <span>mo</span>
        </div>
      ) : showImage ? (
        <img
          src={bank.logoUrl!}
          alt={bank.bankName}
          className="h-full w-full object-contain"
          onError={() => setImgError(true)}
        />
      ) : (
        <div
          className="flex h-[34px] w-[34px] items-center justify-center rounded-lg text-[10px] font-extrabold text-white"
          style={{ backgroundColor: bank.color }}
        >
          {bank.shortCode}
        </div>
      )}
    </div>
  );
}
