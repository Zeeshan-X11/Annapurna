import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeBoxProps {
  value: string;
  size?: number;
  label?: string;
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
}

export const QrCodeBox: React.FC<QrCodeBoxProps> = ({
  value,
  size = 92,
  label,
  errorCorrectionLevel = 'M',
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(value, {
      width: Math.max(size * 2, 240),
      margin: 1,
      errorCorrectionLevel,
      color: {
        dark: '#154334',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (mounted) setDataUrl(url);
      })
      .catch(() => {
        if (mounted) setDataUrl('');
      });
    return () => {
      mounted = false;
    };
  }, [value, size, errorCorrectionLevel]);

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <div
        className="bg-white border border-[#E5DFD2] rounded-lg p-1.5 flex items-center justify-center"
        style={{ width: size + 12, height: size + 12 }}
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`QR code for ${value}`}
            width={size}
            height={size}
            className="block rounded-sm"
          />
        ) : (
          <div className="w-full h-full bg-[#F3EFE6] animate-pulse rounded-sm" />
        )}
      </div>
      {label && (
        <span className="font-mono text-[11px] font-medium text-[#4C5D54] tabular-nums">
          {label}
        </span>
      )}
    </div>
  );
};
