import React, { useState } from 'react';

interface BranchOutLogoProps {
  size?: number;
  className?: string;
}

export const BranchOutLogo: React.FC<BranchOutLogoProps> = ({
  size = 28,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src="/icon.svg"
        alt="BranchOut logo"
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        className={`rounded-lg object-contain shrink-0 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="512" height="512" rx="116" fill="#0F172A" />
      <rect x="16" y="16" width="480" height="480" rx="100" stroke="#334155" strokeWidth="4" strokeOpacity="0.6" />
      <path d="M256 414V316" stroke="#3B82F6" strokeWidth="24" strokeLinecap="round" />
      <path d="M256 316C256 244 256 196 256 128" stroke="#10B981" strokeWidth="22" strokeLinecap="round" />
      <path d="M256 310C220 270 156 264 134 198" stroke="#60A5FA" strokeWidth="20" strokeLinecap="round" />
      <path d="M256 310C292 270 356 264 378 198" stroke="#38BDF8" strokeWidth="20" strokeLinecap="round" />
      <circle cx="134" cy="188" r="32" fill="#1E293B" stroke="#60A5FA" strokeWidth="14" />
      <circle cx="378" cy="188" r="32" fill="#1E293B" stroke="#38BDF8" strokeWidth="14" />
      <circle cx="256" cy="114" r="38" fill="#10B981" stroke="#ECFDF5" strokeWidth="12" />
      <circle cx="256" cy="318" r="46" fill="#2563EB" stroke="#FFFFFF" strokeWidth="14" />
      <circle cx="256" cy="318" r="14" fill="#FFFFFF" />
    </svg>
  );
};
