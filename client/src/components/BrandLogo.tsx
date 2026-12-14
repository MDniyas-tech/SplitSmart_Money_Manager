import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  showTagline = false,
  size = 'md',
}) => {
  const frameSize =
    size === 'lg'
      ? 'w-16 h-11 rounded-2xl'
      : size === 'sm'
      ? 'w-11 h-8 rounded-lg'
      : 'h-9 rounded-xl';
  const wordmarkSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`relative ${frameSize} bg-[#02050d] border border-[#293B50] overflow-hidden flex items-center justify-center shadow-card shrink-0`}
        style={{ width: size === 'lg' ? '4.25rem' : size === 'sm' ? '2.75rem' : '3.25rem' }}
      >
        <img
          src="/logo.jpg"
          alt="Split Smart logo"
          className="w-full h-full object-cover object-center scale-110"
        />
      </div>

      {!compact && (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={`font-extrabold tracking-[-0.03em] text-[#F5F7FA] ${wordmarkSize} leading-none`}>
              Split{' '}
              <span className="bg-gradient-to-r from-[#21C58E] to-[#65A9FF] bg-clip-text text-transparent">
                Smart
              </span>
            </span>
          </div>
          {showTagline && (
            <p className="text-[11px] text-[#A9B7C7] mt-1 tracking-wide">
              Track smarter. Spend better. Split fairly.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
