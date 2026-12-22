import React, { useRef } from 'react';
import { ChevronRight, ImagePlus } from 'lucide-react';
import { AppTheme } from '../data/themes';
import { Project } from '../types/project';
import { BrandLogo } from './BrandLogo';

interface HomeScreenProps {
  theme: AppTheme;
  projects: Project[];
  onOpenProject: (id: string) => void;
  onImportFile: (file: File) => void;
  onOpenAllProjects: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  theme,
  projects,
  onOpenProject,
  onImportFile,
  onOpenAllProjects
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
    }
    e.target.value = '';
  };

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: theme.backgroundCss,
        color: theme.textColor,
        padding: '20px 16px calc(20px + var(--safe-bottom))',
        overflowY: 'auto',
        overflowX: 'hidden',
        minHeight: 0
      }}
    >
      {/* Centered Brand Logo */}
      <div
        style={{
          flex: 1,
          minHeight: 160,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
          padding: '16px 0'
        }}
      >
        <BrandLogo textColor={theme.textColor} subtitleColor={theme.mutedTextColor} />
      </div>

      {/* Bottom Card Section: Recent strip + New Project CTA + Pro / Settings */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div
          style={{
            background: '#111C2E',
            border: '1px solid #263449',
            borderRadius: 14,
            padding: '12px 12px 14px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10
            }}
          >
            <span style={{ fontSize: 13, fontWeight: 600, color: '#FFFFFF' }}>
              Recent Projects
            </span>
            <button
              type="button"
              onClick={onOpenAllProjects}
              aria-label="View all projects"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#2583F5',
                fontSize: 12.5,
                fontWeight: 500,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
                cursor: 'pointer',
                padding: 0
              }}
            >
              <span>See all</span>
              <ChevronRight size={16} />
            </button>
          </div>

          <div
            className="no-scrollbar"
            style={{
              display: 'flex',
              gap: 10,
              overflowX: 'auto',
              paddingBottom: 2
            }}
          >
            {projects.slice(0, 8).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenProject(p.id)}
                title={p.title}
                style={{
                  flex: '0 0 82px',
                  aspectRatio: '3 / 4',
                  padding: 0,
                  borderRadius: 8,
                  overflow: 'hidden',
                  border: '1px solid #263449',
                  background: '#080F1C',
                  cursor: 'pointer',
                  position: 'relative'
                }}
              >
                <img
                  src={p.thumbnailDataUrl}
                  alt={p.title}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block'
                  }}
                />
              </button>
            ))}

            {projects.length === 0 && (
              <div
                style={{
                  width: '100%',
                  minHeight: 88,
                  borderRadius: 10,
                  border: '1.5px dashed #263449',
                  background: '#080F1C',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  fontSize: 12.5,
                  color: '#AAB5C5',
                  padding: 12,
                  textAlign: 'center'
                }}
              >
                <span>No projects yet</span>
                <span style={{ fontSize: 11, color: '#536176' }}>Tap New Project below to upload an image</span>
              </div>
            )}
          </div>
        </div>

        {/* New Project Primary CTA */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            style={{
              width: '100%',
              maxWidth: 320,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              height: 50,
              padding: '0 24px',
              borderRadius: 12,
              border: 'none',
              background: '#2583F5',
              color: '#FFFFFF',
              fontSize: 15.5,
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 6px 18px rgba(37, 131, 245, 0.35)'
            }}
          >
            <ImagePlus size={20} strokeWidth={2.2} />
            <span>New Project</span>
          </button>
        </div>
      </div>
    </div>
  );
};
