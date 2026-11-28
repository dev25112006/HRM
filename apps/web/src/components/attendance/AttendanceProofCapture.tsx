'use client';

import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/lib/http';
import { Button } from '@/components/ui/Button';

type Proof = { file: File; latitude: number; longitude: number; accuracy: number; capturedAt: string };

export function AttendanceProofCapture({ employeeId, onComplete }: { employeeId?: string; onComplete: () => void }) {
  const [punch, setPunch] = useState<'check-in' | 'check-out' | null>(null);
  const [proof, setProof] = useState<Proof | null>(null);
  const [busy, setBusy] = useState(false);
  const [locationState, setLocationState] = useState('Location has not been requested.');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!punch) return;
    let active = true;
    if (!navigator.mediaDevices?.getUserMedia) { setError('This browser does not support camera capture.'); return () => { active = false; }; }
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((media) => { if (active) { stream.current = media; if (video.current) video.current.srcObject = media; } else media.getTracks().forEach((track) => track.stop()); })
      .catch(() => setError('Camera access was denied or unavailable. Allow camera access and try again.'));
    return () => { active = false; stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; };
  }, [punch, cameraAttempt]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const close = () => { setPunch(null); setProof(null); setPreview(''); setError(''); setLocationState('Location has not been requested.'); };
  const punchOut = async () => {
    setError('');
    setBusy(true);
    try {
      const body = JSON.stringify(employeeId ? { employeeId } : {});
      const response = await apiFetch('/attendance/check-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.message ?? `Attendance request failed (${response.status})`);
      }
      onComplete();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit attendance.');
    } finally {
      setBusy(false);
    }
  };
  const capture = async () => {
    setError('');
    const element = video.current;
    if (!element || element.videoWidth === 0) { setError('The camera is not ready yet.'); return; }
    if (!navigator.geolocation) { setLocationState('Location unavailable.'); setError('This browser does not support location.'); return; }
    const canvas = document.createElement('canvas'); canvas.width = element.videoWidth; canvas.height = element.videoHeight;
    const context = canvas.getContext('2d'); if (!context) { setError('Unable to capture the camera image.'); return; }
    context.drawImage(element, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) { setError('Unable to create the camera image.'); return; }
    setLocationState('Requesting current location…');
    navigator.geolocation.getCurrentPosition((position) => {
      stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null;
      const file = new File([blob], 'attendance.jpg', { type: 'image/jpeg' });
      setProof({ file, latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy, capturedAt: new Date(position.timestamp).toISOString() });
      setPreview(URL.createObjectURL(blob));
      setLocationState(`Location captured (±${Math.round(position.coords.accuracy)} m).`);
    }, (geoError) => {
      setLocationState('Location unavailable.');
      setError(geoError.code === geoError.PERMISSION_DENIED ? 'Location permission was denied. Enable location access to record attendance.' : 'Unable to determine your current location. Try again where location is available.');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };

  const submit = async () => {
    if (!punch || !proof) return;
    setBusy(true); setError('');
    const body = new FormData(); body.append('image', proof.file); body.append('latitude', String(proof.latitude)); body.append('longitude', String(proof.longitude)); body.append('accuracy', String(proof.accuracy)); body.append('locationCapturedAt', proof.capturedAt);
    if (employeeId) body.append('employeeId', employeeId);
    try {
      const response = await apiFetch(`/attendance/${punch}`, { method: 'POST', body });
      if (!response.ok) { const result = await response.json().catch(() => null); throw new Error(result?.message ?? `Attendance request failed (${response.status})`); }
      close(); onComplete();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to submit attendance.'); }
    finally { setBusy(false); }
  };

  return <>
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => { setPunch('check-in'); setError(''); }}>Punch In</Button>
      <Button variant="outline" onClick={() => void punchOut()} disabled={busy}>Punch Out</Button>
    </div>
    {error && !punch && <p role="alert" className="text-sm text-danger">{error}</p>}
    {punch && <div role="dialog" aria-modal="true" aria-labelledby="attendance-proof-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <section className="w-full max-w-xl space-y-4 rounded-2xl bg-card p-5 text-foreground shadow-xl">
        <div className="flex items-start justify-between gap-3"><div><h2 id="attendance-proof-title" className="text-lg font-semibold">Punch in</h2><p className="text-sm text-muted-foreground">Capture a live camera photo and current location.</p></div><button type="button" onClick={close} className="rounded px-2 py-1" aria-label="Close">×</button></div>
        {!proof ? <><video ref={video} autoPlay playsInline muted className="max-h-72 w-full rounded-xl bg-black object-cover" /><p className="text-sm text-muted-foreground" role="status">{locationState}</p><Button type="button" onClick={capture}>Capture photo and location</Button></> : <><img src={preview} alt="Captured attendance photo preview" className="max-h-72 w-full rounded-xl bg-black object-contain"/><p className="text-sm">{locationState} Captured {new Date(proof.capturedAt).toLocaleString()}.</p><p className="text-xs text-muted-foreground">Coordinates: {proof.latitude.toFixed(5)}, {proof.longitude.toFixed(5)}</p><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { setProof(null); setPreview(''); setLocationState('Location has not been requested.'); setError(''); setCameraAttempt((value) => value + 1); }}>Retake</Button><Button onClick={submit} disabled={busy}>{busy ? 'Submitting…' : `Confirm ${punch === 'check-in' ? 'Punch In' : 'Punch Out'}`}</Button></div></>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <p className="text-xs text-muted-foreground">Camera and location access are required for Punch In. Attendance proof is stored privately.</p>
      </section>
    </div>}
  </>;
}
