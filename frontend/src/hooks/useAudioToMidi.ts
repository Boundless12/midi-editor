import { useState } from 'react';
import { uploadAudio, convertToMidi } from '../api/client';
import { useProjectStore } from '../stores/useProjectStore';
import { createTrackId } from '../utils/midi';

export function useAudioToMidi() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setTracks = useProjectStore((s) => s.setTracks);

  async function process(file: File, mode: 'poly' | 'mono') {
    setLoading(true);
    setError(null);
    try {
      const upload = await uploadAudio(file);
      const result = await convertToMidi(upload.file_id, mode);
      const tracks = result.tracks.map((t, i) => ({
        id: createTrackId(),
        name: t.name || `Track ${i + 1}`,
        instrument: t.instrument,
        notes: t.notes.map((n, j) => ({
          id: `note_${i}_${j}`,
          pitch: n.pitch,
          startTime: n.start_time ?? n.startTime,
          duration: n.duration,
          velocity: n.velocity,
          track: i,
        })),
        isMuted: t.is_muted ?? t.isMuted ?? false,
        isSolo: t.is_solo ?? t.isSolo ?? false,
        color: ['#4fc3f7', '#f48fb1', '#a5d6a7', '#ffd54f'][i % 4],
      }));
      setTracks(tracks);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  return { loading, error, process };
}
