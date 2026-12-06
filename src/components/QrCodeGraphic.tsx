import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeGraphicProps {
  value: string;
  size?: number;
  label: string;
}

export function QrCodeGraphic({ value, size = 192, label }: QrCodeGraphicProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (failed) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-slate-600"
        style={{ width: size, height: size }}
      >
        <span>QR preview unavailable. Copy the URL below instead.</span>
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        aria-busy="true"
        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt={label}
      className="rounded-lg border border-[#E2E8F0] bg-white p-2"
    />
  );
}
