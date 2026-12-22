import React from 'react';

interface BrandLogoProps {
  textColor: string;
  subtitleColor: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ textColor, subtitleColor }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', userSelect: 'none' }}>
      <img
        src="/logo.png"
        alt="GridKraft Logo"
        draggable={false}
        style={{
          width: 176,
          maxWidth: '58vw',
          height: 'auto',
          objectFit: 'contain',
          background: 'transparent',
          filter: 'drop-shadow(0 6px 18px rgba(0, 0, 0, 0.45))',
          display: 'block'
        }}
      />

      <div style={{ marginTop: 10, lineHeight: 1.15, textAlign: 'center' }}>
        <div
          style={{
            fontSize: 30,
            fontWeight: 700,
            letterSpacing: '-0.6px',
            color: textColor,
            textAlign: 'center'
          }}
        >
          GridKraft
        </div>
        <div
          style={{
            fontSize: 13,
            fontWeight: 500,
            color: subtitleColor,
            textAlign: 'center',
            marginTop: 4
          }}
        >
          Grid Drawing &amp; Kraft Sketching
        </div>
      </div>
    </div>
  );
};
