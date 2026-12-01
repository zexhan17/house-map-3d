import type { SavedProjectSummary } from '../core/storage';

export interface ProjectsModalProps {
  currentProjectId: string;
  savedProjects: SavedProjectSummary[];
  onClose: () => void;
  onLoadSaved: (id: string) => void;
  onDeleteSaved: (id: string) => void;
  onNewBlank: () => void;
  onLoadSample: () => void;
  onLoadPakistani5Marla: () => void;
  onTriggerUpload: () => void;
}

export function ProjectsModal({
  currentProjectId,
  savedProjects,
  onClose,
  onLoadSaved,
  onDeleteSaved,
  onNewBlank,
  onLoadSample,
  onLoadPakistani5Marla,
  onTriggerUpload,
}: ProjectsModalProps) {
  return (
    <div class="modal-backdrop" onClick={onClose}>
      <div class="modal-card" onClick={(e) => e.stopPropagation()}>
        <div class="modal-header">
          <h2>Local Projects & Templates</h2>
          <button class="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div class="modal-actions-row">
          <button class="btn-primary" onClick={onNewBlank}>
            + Blank House
          </button>
          <button class="btn-secondary" onClick={onLoadPakistani5Marla}>
            🇵🇰 5 Marla Pakistani House (3F)
          </button>
          <button class="btn-secondary" onClick={onLoadSample}>
            2-Floor Villa Sample
          </button>
          <button class="btn-secondary" onClick={onTriggerUpload}>
            Upload .json File
          </button>
        </div>

        <div class="modal-section-title">Saved in This Browser ({savedProjects.length})</div>

        {savedProjects.length === 0 ? (
          <p class="muted-text">No plans saved in browser storage yet.</p>
        ) : (
          <div class="project-list">
            {savedProjects.map((item) => {
              const isCurrent = item.id === currentProjectId;
              return (
                <div key={item.id} class={`project-row ${isCurrent ? 'current' : ''}`}>
                  <div class="project-row-info" onClick={() => onLoadSaved(item.id)}>
                    <div class="project-row-name">
                      {item.name} {isCurrent && <span class="tag">Active</span>}
                    </div>
                    <div class="project-row-meta">
                      {item.floorCount} floor{item.floorCount === 1 ? '' : 's'} · Updated{' '}
                      {new Date(item.updatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div class="project-row-btns">
                    {!isCurrent && (
                      <button class="btn-secondary" onClick={() => onLoadSaved(item.id)}>
                        Open
                      </button>
                    )}
                    <button
                      class="btn-danger-sm"
                      onClick={() => onDeleteSaved(item.id)}
                      title="Remove from browser storage"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
