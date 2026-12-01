import { useMemo, useState } from 'preact/hooks';
import type { HouseProject } from '../types/house';
import {
  COST_PRESETS,
  buildRoomScheduleCsv,
  computeProjectMetrics,
  estimateConstructionCost,
  formatMoney,
  type CostInputs,
} from '../core/analytics';

export interface SummaryCostModalProps {
  project: HouseProject;
  onClose: () => void;
}

export function SummaryCostModal({ project, onClose }: SummaryCostModalProps) {
  const [presetKey, setPresetKey] = useState<string>(
    project.unit === 'ft' ? 'pkr_standard' : 'usd_standard',
  );
  const [costInputs, setCostInputs] = useState<CostInputs>(
    () => COST_PRESETS[project.unit === 'ft' ? 'pkr_standard' : 'usd_standard'].inputs,
  );

  const metrics = useMemo(() => computeProjectMetrics(project), [project]);
  const estimate = useMemo(
    () => estimateConstructionCost(metrics, costInputs),
    [metrics, costInputs],
  );

  const handleDownloadCsv = () => {
    const csv = buildRoomScheduleCsv(project);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'house'}-schedule.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div class="modal-backdrop" onClick={onClose}>
      <div class="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div class="modal-header">
          <h2>📊 Area Summary &amp; Cost Estimator</h2>
          <button class="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {/* Key House Metrics */}
        <div class="summary-kpis">
          <div class="stat-box">
            <span class="stat-label">Covered Area</span>
            <span class="stat-value">
              {Math.round(metrics.totalCoveredSqFt).toLocaleString()} ft²
            </span>
            <span class="floor-item-meta">{metrics.totalCoveredSqM.toFixed(1)} m²</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Open / Terrace</span>
            <span class="stat-value">
              {Math.round(metrics.totalOutdoorSqFt).toLocaleString()} ft²
            </span>
            <span class="floor-item-meta">{metrics.totalOutdoorSqM.toFixed(1)} m²</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Plot Footprint</span>
            <span class="stat-value">{metrics.footprintMarla.toFixed(2)} Marla</span>
            <span class="floor-item-meta">1 Marla = 225 ft²</span>
          </div>
          <div class="stat-box">
            <span class="stat-label">Structure</span>
            <span class="stat-value">
              {metrics.totalRooms} Rooms · {metrics.floors.length}F
            </span>
            <span class="floor-item-meta">
              {metrics.totalDoors} Doors · {metrics.totalWindows} Win
            </span>
          </div>
        </div>

        {/* Per-Floor Breakdown Table */}
        <div class="modal-section-title">Per-Floor Area Breakdown</div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Floor</th>
                <th>Covered</th>
                <th>Open / Roof</th>
                <th>Rooms</th>
                <th>Walls</th>
              </tr>
            </thead>
            <tbody>
              {metrics.floors.map((fl) => (
                <tr key={fl.floorId}>
                  <td>{fl.floorName}</td>
                  <td>
                    {Math.round(fl.coveredSqFt).toLocaleString()} ft² ({fl.coveredSqM.toFixed(0)} m²)
                  </td>
                  <td>
                    {Math.round(fl.outdoorSqFt).toLocaleString()} ft²
                  </td>
                  <td>{fl.roomCount}</td>
                  <td>{fl.wallLengthM.toFixed(1)} m</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Construction Cost Estimator */}
        <div class="modal-section-title">Quick Construction Cost Estimator (Editable)</div>
        <div class="cost-grid">
          <div class="form-group">
            <label>Region / Preset</label>
            <select
              value={presetKey}
              onChange={(e) => {
                const k = (e.target as HTMLSelectElement).value;
                setPresetKey(k);
                setCostInputs({ ...COST_PRESETS[k].inputs });
              }}
            >
              {Object.entries(COST_PRESETS).map(([k, p]) => (
                <option key={k} value={k}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div class="form-group">
            <label>Grey Structure ({costInputs.currency} / ft²)</label>
            <input
              type="number"
              min="0"
              step="50"
              value={costInputs.greyRatePerSqFt}
              onInput={(e) =>
                setCostInputs((prev) => ({
                  ...prev,
                  greyRatePerSqFt: Number((e.target as HTMLInputElement).value) || 0,
                }))
              }
            />
          </div>
          <div class="form-group">
            <label>Finishing ({costInputs.currency} / ft²)</label>
            <input
              type="number"
              min="0"
              step="50"
              value={costInputs.finishingRatePerSqFt}
              onInput={(e) =>
                setCostInputs((prev) => ({
                  ...prev,
                  finishingRatePerSqFt: Number((e.target as HTMLInputElement).value) || 0,
                }))
              }
            />
          </div>
        </div>

        <div class="cost-summary-card">
          <div class="cost-line">
            <span>Grey Structure ({Math.round(metrics.totalCoveredSqFt).toLocaleString()} ft²)</span>
            <strong>{formatMoney(estimate.greyCost, costInputs.currency)}</strong>
          </div>
          <div class="cost-line">
            <span>Finishing &amp; Fixtures</span>
            <strong>{formatMoney(estimate.finishingCost, costInputs.currency)}</strong>
          </div>
          <div class="cost-line">
            <span>Open Terraces / Roof Finishing ({Math.round(metrics.totalOutdoorSqFt).toLocaleString()} ft²)</span>
            <strong>{formatMoney(estimate.outdoorCost, costInputs.currency)}</strong>
          </div>
          <div class="cost-line cost-total">
            <span>Estimated Grand Total</span>
            <strong>{formatMoney(estimate.grandTotal, costInputs.currency)}</strong>
          </div>
        </div>

        <div class="modal-footer-row">
          <button class="btn-secondary" onClick={handleDownloadCsv}>
            ⬇ Export Room Schedule (.csv)
          </button>
          <button class="btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
