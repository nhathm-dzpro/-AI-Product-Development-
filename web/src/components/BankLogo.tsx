import { useState } from 'react';
import type { BankOption } from '../utils/banks';

interface BankLogoProps {
  bank: BankOption;
  variant?: 'boxed' | 'grid' | 'card';
}

export function BankLogo({ bank, variant = 'boxed' }: BankLogoProps) {
  const [imgError, setImgError] = useState(false);
  const isMoMo = bank.key === 'MOMO' || bank.bankId === '970454';
  const showImage = Boolean(bank.logoUrl) && !imgError;

  if (variant === 'card') {
    return (
      <div className="flex h-10 w-full items-center justify-center">
        {isMoMo ? (
          <div className="flex h-10 w-10 flex-col items-center justify-center rounded-lg bg-[#D82D8B] text-[12px] font-black leading-[0.95] tracking-wide text-white">
            <span>mo</span>
            <span>mo</span>
          </div>
        ) : showImage ? (
          <img
            src={bank.logoUrl!}
            alt={bank.bankName}
            className="h-10 max-w-[128px] object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <div
            className="flex h-10 min-w-10 items-center justify-center rounded-lg px-2.5 text-[12px] font-extrabold text-white"
            style={{ backgroundColor: bank.color }}
          >
            {bank.shortCode}
          </div>
        )}
      </div>
    );
  }

  if (variant === 'grid') {
    return (
      <div className="flex h-10 w-full items-center justify-center">
        {isMoMo ? (
          <div className="flex h-10 w-10 flex-col items-center justify-center rounded-lg bg-[#D82D8B] text-[12px] font-black leading-[0.95] tracking-wide text-white">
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
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[11px] font-extrabold text-white"
            style={{ backgroundColor: bank.color }}
          >
            {bank.shortCode}
          </div>
        )}
      </div>
    );
  }

  // Uniform white rounded container for compact selectors
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-white p-1">
      {isMoMo ? (
        <div className="flex h-8 w-8 flex-col items-center justify-center rounded-md bg-[#D82D8B] text-[10px] font-black leading-[0.95] tracking-wide text-white">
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
          className="flex h-8 w-8 items-center justify-center rounded-md text-[10px] font-extrabold text-white"
          style={{ backgroundColor: bank.color }}
        >
          {bank.shortCode}
        </div>
      )}
    </div>
  );
}
