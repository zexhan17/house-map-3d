import type { HouseProject, View3DOptions } from '../types/house';
import { buildHouse3DGroup, disposeObject3D } from './houseMeshBuilder';
import { serializeProjectFile } from './storage';

function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'house-plan'
  );
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadProjectJson(project: HouseProject): void {
  const json = serializeProjectFile(project);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, `${slugifyFilename(project.name)}.housemap.json`);
}

export function downloadPngDataUrl(dataUrl: string, projectName: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${slugifyFilename(projectName)}-3d-view.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Exports the entire 3D house as a universal binary glTF 2.0 (.glb) file.
 * Viewable directly in Windows 3D Viewer, macOS Quick Look, Android, iOS, Blender,
 * Three.js, and online viewers — easy to send & show to anyone.
 */
export async function exportHouseAsGlb(
  project: HouseProject,
  options: View3DOptions,
): Promise<void> {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const exportGroup = buildHouse3DGroup({
    project,
    activeFloorId: project.floors[0]?.id ?? '',
    options: {
      ...options,
      showAllFloors: true,
      cutawayWalls: false,
    },
    selection: null,
    forExport: true,
  });

  try {
    const exporter = new GLTFExporter();
    const result = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        exportGroup,
        (output) => {
          if (output instanceof ArrayBuffer) {
            resolve(output);
          } else {
            const encoded = new TextEncoder().encode(JSON.stringify(output));
            resolve(encoded.buffer);
          }
        },
        (err) => reject(err instanceof Error ? err : new Error('Failed to export GLB')),
        { binary: true },
      );
    });

    const blob = new Blob([result], { type: 'model/gltf-binary' });
    triggerBlobDownload(blob, `${slugifyFilename(project.name)}-3d-model.glb`);
  } finally {
    disposeObject3D(exportGroup);
  }
}
