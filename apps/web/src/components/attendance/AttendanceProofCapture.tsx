'use client';

import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/lib/http';
import { Button } from '@/components/ui/Button';
import { fetchMe } from '@/lib/auth';

type Proof = { file: File; latitude?: number; longitude?: number; accuracy?: number; capturedAt?: string };

export function AttendanceProofCapture({ employeeId, onComplete }: { employeeId?: string; onComplete: () => void }) {
  const [punch, setPunch] = useState<'check-in' | 'check-out' | null>(null);
  const [proof, setProof] = useState<Proof | null>(null);
  const [busy, setBusy] = useState(false);
  const [requireLocation, setRequireLocation] = useState(false);
  const [locationState, setLocationState] = useState('Location has not been requested.');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [canManageGpsUpgrade, setCanManageGpsUpgrade] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([apiFetch('/attendance/requirements'), fetchMe()]).then(async ([response, user]) => {
      if (!response.ok) return;
      const value = await response.json();
      if (!active) return;
      setRequireLocation(value.requireLocation === true);
      setCanManageGpsUpgrade(user.role === 'org_admin' || user.permissions.includes('attendance.manage') || user.permissions.includes('subscriptions.billing.manage'));
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!punch) return;
    let active = true;
    apiFetch('/attendance/requirements').then(async (response) => {
      if (!response.ok) throw new Error('Unable to load attendance requirements. Refresh and try again.');
      const value = await response.json(); if (active) setRequireLocation(value.requireLocation === true);
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load attendance requirements.'); });
    if (!navigator.mediaDevices?.getUserMedia) setError('This browser does not support camera capture.');
    else navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then((media) => { if (active) { stream.current = media; if (video.current) video.current.srcObject = media; } else media.getTracks().forEach((track) => track.stop()); }).catch(() => { if (active) setError('Camera access was denied or unavailable. Allow camera access and try again.'); });
    return () => { active = false; stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; };
  }, [punch, cameraAttempt]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const close = () => { setPunch(null); setProof(null); setPreview(''); setError(''); setLocationState('Location has not been requested.'); };
  const capture = async () => {
    setError(''); const element = video.current;
    if (!element || element.videoWidth === 0) { setError('The camera is not ready yet.'); return; }
    const canvas = document.createElement('canvas'); canvas.width = element.videoWidth; canvas.height = element.videoHeight;
    const context = canvas.getContext('2d'); if (!context) { setError('Unable to capture the camera image.'); return; }
    context.drawImage(element, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob) { setError('Unable to create the camera image.'); return; }
    const file = new File([blob], 'attendance.jpg', { type: 'image/jpeg' });
    const save = (position?: GeolocationPosition) => {
      stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null;
      setProof({ file, latitude: position?.coords.latitude, longitude: position?.coords.longitude, accuracy: position?.coords.accuracy, capturedAt: position ? new Date(position.timestamp).toISOString() : undefined });
      setPreview(URL.createObjectURL(blob));
      setLocationState(position ? `Location captured (±${Math.round(position.coords.accuracy)} m).` : 'Photo captured. Location is optional for this plan.');
    };
    if (!requireLocation) { save(); return; }
    if (!navigator.geolocation) { setError('This plan requires location, but this browser does not support it.'); return; }
    setLocationState('Requesting current location…');
    navigator.geolocation.getCurrentPosition(save, (geoError) => {
      setLocationState('Location unavailable.');
      if (requireLocation) setError(geoError.code === geoError.PERMISSION_DENIED ? 'This plan requires location. Enable browser location permission and try again.' : 'This plan requires a current location. Try again where location is available.');
      else save();
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };
  const submit = async () => {
    if (!punch || !proof) return;
    setBusy(true); setError(''); const body = new FormData(); body.append('image', proof.file);
    if (proof.latitude !== undefined) body.append('latitude', String(proof.latitude));
    if (proof.longitude !== undefined) body.append('longitude', String(proof.longitude));
    if (proof.accuracy !== undefined) body.append('accuracy', String(proof.accuracy));
    if (proof.capturedAt) body.append('locationCapturedAt', proof.capturedAt);
    if (employeeId) body.append('employeeId', employeeId);
    try { const response = await apiFetch(`/attendance/${punch}`, { method: 'POST', body }); if (!response.ok) { const result = await response.json().catch(() => null); throw new Error(result?.message ?? `Attendance request failed (${response.status})`); } close(); onComplete(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to submit attendance.'); }
    finally { setBusy(false); }
  };

  return <>
    {!requireLocation && canManageGpsUpgrade && <button type="button" onClick={() => setShowUpgrade(true)} className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-800 hover:bg-indigo-100">Unlock GPS Attendance</button>}
    <div className="flex flex-wrap gap-2"><Button onClick={() => { setPunch('check-in'); setError(''); }}>Punch In</Button><Button variant="outline" onClick={() => { setPunch('check-out'); setError(''); }}>Punch Out</Button></div>
    {error && !punch && <p role="alert" className="text-sm text-danger">{error}</p>}
    {showUpgrade && <div className="fixed inset-0 z-[60] flex justify-end bg-slate-950/45" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowUpgrade(false); }}><section role="dialog" aria-modal="true" aria-labelledby="gps-upgrade-title" className="h-full w-full max-w-md space-y-5 bg-card p-6 text-foreground shadow-2xl"><div className="flex items-start justify-between"><div><span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-indigo-800">Enterprise feature</span><h2 id="gps-upgrade-title" className="mt-5 text-xl font-semibold">Unlock GPS Attendance</h2></div><button type="button" onClick={() => setShowUpgrade(false)} aria-label="Close" className="rounded-lg px-3 py-2 hover:bg-muted">Close</button></div><p className="text-sm leading-6 text-muted-foreground">GPS-based attendance tracking is available with Enterprise. Upgrade your plan to capture employee attendance locations.</p><Button onClick={() => { window.location.href = '/subscription'; }}>Upgrade</Button></section></div>}
    {punch && <div role="dialog" aria-modal="true" aria-labelledby="attendance-proof-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><section className="w-full max-w-xl space-y-4 rounded-2xl bg-card p-5 text-foreground shadow-xl">
      <div className="flex items-start justify-between gap-3"><div><h2 id="attendance-proof-title" className="text-lg font-semibold">{punch === 'check-in' ? 'Punch in' : 'Punch out'}</h2><p className="text-sm text-muted-foreground">A photo is required. Location is {requireLocation ? 'required' : 'optional'} for your plan.</p></div><button type="button" onClick={close} className="rounded px-2 py-1" aria-label="Close">×</button></div>
      {!proof ? <><video ref={video} autoPlay playsInline muted className="max-h-72 w-full rounded-xl bg-black object-cover"/><p className="text-sm text-muted-foreground" role="status">{locationState}</p><Button type="button" onClick={capture}>Capture photo{requireLocation ? ' and location' : ''}</Button></> : <><img src={preview} alt="Captured attendance photo preview" className="max-h-72 w-full rounded-xl bg-black object-contain"/><p className="text-sm">{locationState}{proof.capturedAt ? ` Captured ${new Date(proof.capturedAt).toLocaleString()}.` : ''}</p>{proof.latitude !== undefined && proof.longitude !== undefined && <p className="text-xs text-muted-foreground">Coordinates: {proof.latitude.toFixed(5)}, {proof.longitude.toFixed(5)}</p>}<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { setProof(null); setPreview(''); setLocationState('Location has not been requested.'); setError(''); setCameraAttempt((value) => value + 1); }}>Retake</Button><Button onClick={submit} disabled={busy || (requireLocation && proof.latitude === undefined)}>{busy ? 'Submitting…' : `Confirm ${punch === 'check-in' ? 'Punch In' : 'Punch Out'}`}</Button></div></>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}<p className="text-xs text-muted-foreground">A camera photo is required. Attendance proof is stored privately.</p>
    </section></div>}
  </>;
}
