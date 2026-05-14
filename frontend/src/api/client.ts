import type { MidiTrack, MidiNote, Project } from '../types/midi';

const BASE_URL = 'http://localhost:8000';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { detail?: string }).detail || res.statusText);
  }
  return res.json() as Promise<T>;
}

function projectToExportPayload(project: Project): object {
  return {
    bpm: project.bpm,
    time_signature: project.timeSignature,
    tracks: project.tracks.map((t) => ({
      name: t.name,
      instrument: t.instrument,
      is_muted: t.isMuted,
      is_solo: t.isSolo,
      notes: t.notes.map((n) => ({
        pitch: n.pitch,
        start_time: n.startTime,
        duration: n.duration,
        velocity: n.velocity,
      })),
    })),
  };
}

export async function uploadAudio(file: File): Promise<{ file_id: string; original_filename: string; size_bytes: number }> {
  const form = new FormData();
  form.append('file', file);
  return request('/api/upload-audio', { method: 'POST', body: form });
}

export async function convertToMidi(
  fileId: string,
  mode: 'poly' | 'mono',
): Promise<{ bpm: number; time_signature: [number, number]; tracks: MidiTrack[] }> {
  return request('/api/convert-to-midi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: fileId, mode }),
  });
}

export async function importMidi(file: File): Promise<Project> {
  const form = new FormData();
  form.append('file', file);
  const raw = await request<{ bpm: number; time_signature: [number, number]; tracks: MidiTrack[] }>(
    '/api/import-midi',
    { method: 'POST', body: form },
  );
  return {
    bpm: raw.bpm,
    timeSignature: raw.time_signature,
    tracks: raw.tracks.map((t, i) => ({
      id: `track_${Date.now()}_${i}`,
      name: t.name || `Track ${i + 1}`,
      instrument: t.instrument ?? 0,
      notes: (t.notes || []).map((n: any, j: number) => ({
        id: `note_${i}_${j}_${Date.now()}`,
        pitch: n.pitch,
        startTime: n.start_time ?? n.startTime ?? 0,
        duration: n.duration ?? 0.5,
        velocity: n.velocity ?? 80,
        track: i,
      })),
      isMuted: (t as any).is_muted ?? false,
      isSolo: (t as any).is_solo ?? false,
      color: ['#4fc3f7', '#f48fb1', '#a5d6a7', '#ffd54f', '#ce93d8', '#ffab91'][i % 6],
    })),
  };
}

export async function downloadMidi(data: Project): Promise<Blob> {
  const payload = projectToExportPayload(data);
  const res = await fetch(`${BASE_URL}/api/download-midi`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Export failed');
  return res.blob();
}
