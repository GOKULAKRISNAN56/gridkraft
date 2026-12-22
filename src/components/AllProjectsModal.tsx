import React, { useEffect, useState } from 'react';
import { Check, CheckSquare, ImageOff, Square, Trash2, X } from 'lucide-react';
import { Project } from '../types/project';
import { AppTheme } from '../data/themes';

interface AllProjectsModalProps {
  theme: AppTheme;
  projects: Project[];
  onClose: () => void;
  onOpenProject: (id: string) => void;
  onDeleteProjects: (ids: string[]) => void;
}

export const AllProjectsModal: React.FC<AllProjectsModalProps> = ({
  theme,
  projects,
  onClose,
  onOpenProject,
  onDeleteProjects
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Drop stale IDs if projects list shrinks
  useEffect(() => {
    const validIds = new Set(projects.map((p) => p.id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [projects]);

  const selectedCount = selectedIds.size;
  const allSelected = projects.length > 0 && selectedCount === projects.length;
  const selectionMode = selectedCount > 0;

  const toggleSelect = (id: string) => {
    setConfirmDelete(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setConfirmDelete(false);
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(projects.map((p) => p.id)));
    }
  };

  const handleConfirmDelete = () => {
    if (selectedCount === 0) return;
    onDeleteProjects(Array.from(selectedIds));
    setSelectedIds(new Set());
    setConfirmDelete(false);
  };

  return (
    <div
      className="modal-backdrop"
      style={{ background: '#080F1C', color: '#FFFFFF' }}
    >
      {/* Top Header with Select All & Delete at top-right corner */}
      <header
        style={{
          height: 54,
          minHeight: 54,
          padding: '0 10px 0 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          background: theme.navBarColor || '#111C2E',
          borderBottom: '1px solid #263449',
          color: '#FFFFFF',
          flexShrink: 0
        }}
      >
        <span
          style={{
            fontWeight: 600,
            fontSize: 15.5,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            minWidth: 0
          }}
        >
          {selectionMode
            ? `${selectedCount} selected`
            : `All Projects (${projects.length})`}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {projects.length > 0 && (
            <>
              <button
                type="button"
                onClick={toggleSelectAll}
                title={allSelected ? 'Deselect all' : 'Select all'}
                aria-label={allSelected ? 'Deselect all projects' : 'Select all projects'}
                aria-pressed={allSelected}
                style={{
                  height: 34,
                  padding: '0 8px',
                  borderRadius: 8,
                  border: `1px solid ${allSelected ? '#2583F5' : '#263449'}`,
                  background: allSelected ? 'rgba(37, 131, 245, 0.2)' : '#080F1C',
                  color: allSelected ? '#7AB8FF' : '#FFFFFF',
                  fontSize: 12,
                  fontWeight: 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  cursor: 'pointer'
                }}
              >
                {allSelected ? <CheckSquare size={15} color="#2583F5" /> : <Square size={15} color="#AAB5C5" />}
                <span>All</span>
              </button>

              <button
                type="button"
                disabled={!selectionMode}
                onClick={() => setConfirmDelete((v) => !v)}
                title={selectionMode ? `Delete ${selectedCount} selected` : 'Select projects to delete'}
                aria-label={selectionMode ? `Delete ${selectedCount} selected projects` : 'Delete selected projects'}
                style={{
                  position: 'relative',
                  width: 36,
                  height: 34,
                  borderRadius: 8,
                  border: `1px solid ${selectionMode ? '#7f1d1d' : '#263449'}`,
                  background: selectionMode ? 'rgba(220, 38, 38, 0.16)' : '#080F1C',
                  color: selectionMode ? '#f87171' : '#536176',
                  opacity: selectionMode ? 1 : 0.55,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: selectionMode ? 'pointer' : 'not-allowed'
                }}
              >
                <Trash2 size={17} />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#FFFFFF',
              cursor: 'pointer',
              padding: 5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={22} />
          </button>
        </div>
      </header>

      {/* Inline Delete Confirmation Bar (touch-safe, no native browser confirm popup) */}
      {confirmDelete && selectionMode && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 14px',
            background: '#1c1926',
            borderBottom: '1px solid #7f1d1d',
            flexShrink: 0
          }}
        >
          <span style={{ fontSize: 13, color: '#fecaca', fontWeight: 500 }}>
            Delete {selectedCount === projects.length && projects.length > 1
              ? `all ${selectedCount} projects`
              : `${selectedCount} project${selectedCount === 1 ? '' : 's'}`}?
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              style={{
                height: 32,
                padding: '0 12px',
                borderRadius: 7,
                border: '1px solid #263449',
                background: '#080F1C',
                color: '#FFFFFF',
                fontSize: 12.5,
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              style={{
                height: 32,
                padding: '0 12px',
                borderRadius: 7,
                border: 'none',
                background: '#dc2626',
                color: '#FFFFFF',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {projects.length === 0 ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            padding: 24,
            color: '#AAB5C5',
            textAlign: 'center'
          }}
        >
          <ImageOff size={36} color="#536176" />
          <div style={{ fontSize: 15, fontWeight: 600, color: '#FFFFFF' }}>No saved projects</div>
          <div style={{ fontSize: 12.5 }}>Close this list and tap New Project to add an image.</div>
        </div>
      ) : (
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: 12,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 10,
            alignContent: 'start'
          }}
        >
          {projects.map((p) => {
            const isSelected = selectedIds.has(p.id);
            return (
              <div
                key={p.id}
                style={{
                  position: 'relative',
                  borderRadius: 9,
                  overflow: 'hidden',
                  background: '#111C2E',
                  border: isSelected ? '2px solid #2583F5' : '1px solid #263449',
                  boxShadow: isSelected
                    ? '0 0 0 2px rgba(37, 131, 245, 0.28)'
                    : '0 4px 12px rgba(0,0,0,0.28)',
                  transition: 'border-color 0.14s ease, box-shadow 0.14s ease'
                }}
              >
                <button
                  type="button"
                  onClick={() => (selectionMode ? toggleSelect(p.id) : onOpenProject(p.id))}
                  style={{
                    position: 'relative',
                    width: '100%',
                    padding: 0,
                    border: 'none',
                    background: '#080F1C',
                    cursor: 'pointer',
                    display: 'block'
                  }}
                >
                  <img
                    src={p.thumbnailDataUrl}
                    alt={p.title}
                    style={{
                      width: '100%',
                      aspectRatio: '3 / 4',
                      objectFit: 'cover',
                      display: 'block',
                      opacity: isSelected ? 0.78 : 1
                    }}
                  />
                  {isSelected && (
                    <span
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(37, 131, 245, 0.16)',
                        pointerEvents: 'none'
                      }}
                    />
                  )}
                </button>

                {/* Individual selection checkbox badge (top-right corner of each thumbnail) */}
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  aria-label={isSelected ? `Deselect ${p.title}` : `Select ${p.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSelect(p.id);
                  }}
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 6,
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    border: isSelected ? '2px solid #FFFFFF' : '2px solid rgba(255,255,255,0.85)',
                    background: isSelected ? '#2583F5' : 'rgba(8, 15, 28, 0.65)',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.4)'
                  }}
                >
                  {isSelected && <Check size={14} strokeWidth={3} />}
                </button>

                <div
                  onClick={() => (selectionMode ? toggleSelect(p.id) : onOpenProject(p.id))}
                  style={{
                    padding: '6px 7px',
                    background: '#111C2E',
                    borderTop: '1px solid #263449',
                    color: '#FFFFFF',
                    cursor: 'pointer'
                  }}
                >
                  <span
                    style={{
                      display: 'block',
                      fontSize: 11,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {p.title}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
