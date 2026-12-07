import React from 'react';
import { PAY_MINUTES } from '../../../api/ownerApi';

const two = (n: number) => String(n).padStart(2, '0');

export const PayExpiry: React.FC<{ expireAt: string; seconds: number | null }> = ({ expireAt, seconds }) => {
  const at = new Date(expireAt);
  return (
    <span data-testid="payment-expiry">
      {seconds ? <>Hết hạn thanh toán lúc <b className="ht-mono">{two(at.getHours())}:{two(at.getMinutes())}</b> (còn <b className="ht-mono">{two(Math.floor(seconds / 60))}:{two(seconds % 60)}</b>). Mỗi giao dịch có hiệu lực {PAY_MINUTES} phút.</>
        : <>Giao dịch đã hết hạn thanh toán lúc <b className="ht-mono">{two(at.getHours())}:{two(at.getMinutes())}</b>.</>}
    </span>
  );
};
