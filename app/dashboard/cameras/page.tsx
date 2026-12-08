/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";

import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { hikconnectApi, hospitalsApi } from "@/lib/api";
import { Topbar } from "@/components/layout/Topbar";
import { useAuthStore } from "@/stores/auth";
import { isSuperLike, cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  Camera, Maximize2, X, Play, Loader2, RefreshCw,
  Video, AlertCircle, Minimize2, LayoutGrid,
  Plus, Edit2, Trash2, Settings2,
} from "lucide-react";
import Hls from "hls.js";
import { useConfirmation } from "@/components/ui";

// ─── HLS Video Player ─────────────────────────────────────────────────────────
function HlsPlayer({ url, autoPlay = true, className = "", onError }: {
  url: string; autoPlay?: boolean; className?: string; onError?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;
    let hls: Hls | null = null;
    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: false, lowLatencyMode: true, backBufferLength: 10 });
      hls.loadSource(url);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => { if (autoPlay) video.play().catch(() => {}); });
      hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) onError?.(); });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = url;
      if (autoPlay) video.play().catch(() => {});
    } else { onError?.(); }
    return () => { hls?.destroy(); video.pause(); video.src = ""; };
  }, [url, autoPlay, onError]);
  return <video ref={videoRef} className={cn("w-full h-full object-contain bg-black", className)} muted playsInline controls />;
}

// ─── Camera Modal (Add/Edit) ──────────────────────────────────────────────────
function CameraModal({ open, onClose, camera, hospitals, targetHospitalId, isSuper }: {
  open: boolean; onClose: () => void; camera?: any;
  hospitals: any[]; targetHospitalId?: string; isSuper: boolean;
}) {
  useT();
  const qc = useQueryClient();
  const [form, setForm] = useState({ hospitalId: "", name: "", streamPath: "", deviceSerial: "" });

  useEffect(() => {
    if (open) {
      setForm({
        hospitalId: camera?.hospitalId ?? targetHospitalId ?? "",
        name: camera?.name ?? "",
        streamPath: camera?.streamPath ?? "",
        deviceSerial: camera?.deviceSerial ?? "",
      });
    }
  }, [open, camera, targetHospitalId]);

  const createMut = useMutation({
    mutationFn: () => hikconnectApi.createCamera({
      hospitalId: form.hospitalId || targetHospitalId!,
      name: form.name,
      streamPath: form.streamPath || undefined,
      deviceSerial: form.deviceSerial || undefined,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cameras"] }); toast.success(t("m.g9.1")); onClose(); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.g9.2")),
  });

  const updateMut = useMutation({
    mutationFn: () => hikconnectApi.updateCamera(
      camera.id,
      {
        name: form.name,
        streamPath: form.streamPath || undefined,
        deviceSerial: form.deviceSerial || undefined,
      },
      camera.hospitalId || targetHospitalId,
    ),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cameras"] }); toast.success(t("m.g9.3")); onClose(); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.g9.2")),
  });

  const isPending = createMut.isPending || updateMut.isPending;
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center sheet-safe justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative card w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)] sticky top-0 bg-[var(--bg-card)] z-10">
          <h2 className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <Camera className="w-4 h-4 text-[var(--danger-strong)]" />
            {camera ? t("m.g9.4") : t("m.g9.5")}
          </h2>
          <button onClick={onClose} className="btn-ghost p-1.5"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 space-y-4">
          {isSuper && !camera && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">{t("m.g9.6")}</label>
              <select value={form.hospitalId} onChange={e => setForm(f => ({ ...f, hospitalId: e.target.value }))} className="input-field">
                <option value="">Tanlang...</option>
                {hospitals.map((h: any) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">{t("m.g9.7")}</label>
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="input-field" placeholder={t("m.g9.8")} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">{t("m.g9.9")} <span className="text-[var(--success-strong)]">(MediaMTX)</span>
            </label>
            <input value={form.streamPath} onChange={e => setForm(f => ({ ...f, streamPath: e.target.value }))} className="input-field font-mono" placeholder="hospital1/cam1" />
            <p className="text-xs text-[var(--text-muted)] mt-1">
              FFmpeg: <code className="font-mono text-[var(--success-strong)]">ffmpeg -i rtsp://... -f rtsp rtsp://vps:8554/hospital1/cam1</code>
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">{t("m.g9.10")}</label>
            <input value={form.deviceSerial} onChange={e => setForm(f => ({ ...f, deviceSerial: e.target.value }))} className="input-field font-mono" placeholder="rtsp://admin:pass@192.168.1.3:554/..." />
          </div>
          <div className="flex gap-3 pt-2">
            <button onClick={onClose} className="btn-secondary flex-1">{t("m.g9.11")}</button>
            <button
              onClick={() => camera ? updateMut.mutate() : createMut.mutate()}
              disabled={isPending || !form.name || (!camera && isSuper && !form.hospitalId)}
              className="btn-primary flex-1"
            >
              {isPending ? "Saqlanmoqda..." : camera ? t("m.g9.12") : t("m.g9.13")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Single Camera Tile ───────────────────────────────────────────────────────
function CameraTile({ cam, onExpand, onEdit, onDelete, onToggle, isSuper }: {
  cam: any; onExpand: (cam: any) => void;
  onEdit: (cam: any) => void; onDelete: (id: string) => void;
  onToggle: (id: string, isActive: boolean) => void; isSuper: boolean;
}) {
  useT();
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  const loadStream = async () => {
    setLoading(true); setError(null);
    try {
      const result = await hikconnectApi.liveUrl(cam.id, cam.hospitalId);
      setLiveUrl(result.url); setPlaying(true);
    } catch (e: any) {
      setError(e?.response?.data?.message || t("m.g9.14"));
    } finally { setLoading(false); }
  };

  const stopStream = () => { setPlaying(false); setLiveUrl(null); setError(null); };

  return (
    <div className="card overflow-hidden flex flex-col group">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-2 min-w-0">
          <span className={cn("w-2 h-2 rounded-full flex-shrink-0", cam.isActive ? playing ? "bg-[var(--danger)] animate-pulse" : "bg-[var(--success)]" : "bg-[var(--bg-soft)]")} />
          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{cam.name}</p>
          {cam.hospital && (
            <span className="text-xs text-[var(--text-muted)] bg-[var(--bg-hover)] px-1.5 py-0.5 rounded flex-shrink-0">{cam.hospital.name}</span>
          )}
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {playing && liveUrl && (
            <button onClick={() => onExpand({ ...cam, liveUrl })} className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-white" title={t("m.g9.15")}>
              <Maximize2 className="w-4 h-4" />
            </button>
          )}
          {playing && <button onClick={stopStream} className="p-1 rounded hover:bg-[var(--danger-soft)] text-[var(--text-muted)] hover:text-[var(--danger-strong)]"><X className="w-4 h-4" /></button>}
          {isSuper && (
            <>
              <button onClick={() => onEdit(cam)} className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--brand-strong)]"><Edit2 className="w-4 h-4" /></button>
              <button onClick={() => onToggle(cam.id, !cam.isActive)} className={cn("p-1 rounded text-[var(--text-muted)] transition-colors", cam.isActive ? "hover:text-[var(--warning-strong)] hover:bg-[var(--warning-soft)]" : "hover:text-[var(--success-strong)] hover:bg-[var(--success-soft)]")}>
                <Settings2 className="w-4 h-4" />
              </button>
              <button onClick={() => onDelete(cam.id)} className="p-1 rounded hover:bg-[var(--danger-soft)] text-[var(--text-muted)] hover:text-[var(--danger-strong)]"><Trash2 className="w-4 h-4" /></button>
            </>
          )}
        </div>
      </div>

      {/* Video area */}
      <div className="relative bg-[#0a0a0a] aspect-video flex items-center justify-center overflow-hidden">
        {playing && liveUrl ? (
          <HlsPlayer url={liveUrl} onError={() => { setPlaying(false); setError(t("m.g9.16")); }} />
        ) : (
          <div className="flex flex-col items-center gap-3 py-6">
            <div className="w-14 h-14 rounded-full bg-[var(--bg-hover)] flex items-center justify-center">
              <Camera className="w-6 h-6 text-[var(--text-muted)]" />
            </div>
            {error ? (
              <>
                <div className="flex items-center gap-1.5 text-[var(--danger-strong)] text-xs px-4 text-center">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" /><span>{error}</span>
                </div>
                <button onClick={loadStream} className="btn-secondary py-1 px-3 text-xs flex items-center gap-1.5">
                  <RefreshCw className="w-3 h-3" /> {t("m.g9.17")}</button>
              </>
            ) : (
              <button
                onClick={loadStream}
                disabled={loading || !cam.isActive}
                className={cn("py-1.5 px-4 text-sm rounded-lg font-medium flex items-center gap-2 transition-colors",
                  cam.isActive ? "btn-primary" : "bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-not-allowed"
                )}
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                {loading ? "Ulanmoqda..." : cam.isActive ? t("m.g9.18") : t("m.g9.19")}
              </button>
            )}
          </div>
        )}
      </div>

      {(cam.streamPath || cam.cameraIndexCode) && (
        <div className="px-4 py-2 text-xs text-[var(--text-muted)] font-mono border-t border-[var(--border)] truncate">
          {cam.streamPath ? `📡 ${cam.streamPath}` : `🔗 ${cam.cameraIndexCode}`}
        </div>
      )}
    </div>
  );
}

// ─── Fullscreen Modal ─────────────────────────────────────────────────────────
function FullscreenModal({ cam, onClose }: { cam: any; onClose: () => void }) {
  useT();
  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", fn);
    return () => document.removeEventListener("keydown", fn);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      <div className="flex items-center justify-between px-5 py-3 bg-black/80 border-b border-white/10 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-[var(--danger)] animate-pulse" />
          <Camera className="w-4 h-4 text-[var(--danger-strong)]" />
          <span className="text-sm font-semibold text-white">{cam.name}</span>
          {cam.hospital && <span className="text-xs text-[var(--text-muted)] bg-white/10 px-2 py-0.5 rounded">{cam.hospital.name}</span>}
          <span className="text-xs bg-[var(--danger-soft)] text-[var(--danger-strong)] border border-[var(--danger-soft)] px-2 py-0.5 rounded font-mono">LIVE</span>
        </div>
        <button onClick={onClose} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/10 transition-colors text-sm">
          <Minimize2 className="w-4 h-4" /><span>{t("m.g9.20")}</span>
        </button>
      </div>
      <div className="flex-1 overflow-hidden">
        <HlsPlayer url={cam.liveUrl} className="w-full h-full" />
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
const GRID_OPTIONS = [{ cols: 1 }, { cols: 2 }, { cols: 3 }, { cols: 4 }];

export default function CamerasPage() {
  useT();
  const { user, selectedHospital } = useAuthStore();
  const qc = useQueryClient();
  const { confirm } = useConfirmation();
  const isPlatformManager = isSuperLike(user?.role);
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isAssistantAdmin = user?.role === "ASSISTANT_ADMIN";
  const targetHospitalId = isPlatformManager ? selectedHospital?.id : undefined;

  const [fullscreenCam, setFullscreenCam] = useState<any>(null);
  const [gridCols, setGridCols] = useState(2);
  const [modal, setModal] = useState<{ open: boolean; camera?: any }>({ open: false });
  const [filterHospital, setFilterHospital] = useState("");

  const { data: hospitals = [] } = useQuery({
    queryKey: ["hospitals-list"],
    queryFn: () => hospitalsApi.list(),
    enabled: isPlatformManager,
  });

  const effectiveHospitalId = isPlatformManager ? (filterHospital || targetHospitalId) : undefined;

  const { data: cameras = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ["cameras", effectiveHospitalId],
    queryFn: () => hikconnectApi.cameras(effectiveHospitalId),
    enabled: !isAssistantAdmin || !!effectiveHospitalId,
    refetchOnWindowFocus: false,
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive, hospitalId }: { id: string; isActive: boolean; hospitalId: string }) =>
      hikconnectApi.updateCamera(id, { isActive }, hospitalId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cameras"] }),
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.g9.2")),
  });

  const deleteMut = useMutation({
    mutationFn: ({ id, hospitalId }: { id: string; hospitalId: string }) =>
      hikconnectApi.deleteCamera(id, hospitalId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cameras"] }); toast.success(t("m.g9.21")); },
    onError: (e: any) => toast.error(e?.response?.data?.message || t("m.g9.2")),
  });

  const camList = cameras as any[];
  const activeCams = camList.filter(c => c.isActive);

  return (
    <div className="flex flex-col h-full">
      <Topbar title={t("m.g9.22")} subtitle={isLoading ? "yuklanmoqda..." : t("m.g9.23", { length: camList.length })} />

      <div className="flex-1 overflow-auto p-4 lg:p-6">
        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2 flex-wrap">
            {activeCams.length > 0 && <span className="badge-green">{t("m.lf6.1", { length: activeCams.length })}</span>}
            {camList.length - activeCams.length > 0 && <span className="badge-gray">{t("m.lf6.2", { v1: camList.length - activeCams.length })}</span>}
            {isPlatformManager && (
              <select value={filterHospital} onChange={e => setFilterHospital(e.target.value)} className="input-field text-xs py-1.5 w-48">
                <option value="">
                  {isSuperAdmin ? t("m.g9.24") : t("m.g9.25")}
                </option>
                {(hospitals as any[]).map((h: any) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 bg-[var(--bg-hover)] rounded-lg p-1">
              <LayoutGrid className="w-3.5 h-3.5 text-[var(--text-muted)] mx-1.5" />
              {GRID_OPTIONS.map(({ cols }) => (
                <button key={cols} onClick={() => setGridCols(cols)}
                  className={cn("w-7 h-7 rounded text-xs font-medium transition-colors",
                    gridCols === cols ? "bg-[var(--brand)] text-white" : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  )}
                >{cols}</button>
              ))}
            </div>
            <button onClick={() => refetch()} disabled={isFetching} className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5">
              <RefreshCw className={cn("w-3.5 h-3.5", isFetching && "animate-spin")} /> {t("m.g9.12")}</button>
            {isPlatformManager && effectiveHospitalId && (
              <button onClick={() => setModal({ open: true })} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" /> {t("m.g9.26")}</button>
            )}
          </div>
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[var(--brand-strong)]" />
            <p className="text-sm text-[var(--text-muted)]">{t("m.g9.27")}</p>
          </div>
        ) : camList.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[var(--bg-hover)] flex items-center justify-center mb-4">
              <Video className="w-8 h-8 text-[var(--text-muted)]" />
            </div>
            <p className="font-medium text-[var(--text-primary)] mb-1">{t("m.g9.28")}</p>
            {isPlatformManager && effectiveHospitalId && (
              <button onClick={() => setModal({ open: true })} className="btn-primary mt-4 mx-auto">
                <Plus className="w-4 h-4" /> {t("m.g9.26")}</button>
            )}
          </div>
        ) : (
          <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}>
            {camList.map((cam: any) => (
              <CameraTile
                key={cam.id}
                cam={cam}
                isSuper={isPlatformManager}
                onExpand={setFullscreenCam}
                onEdit={(c) => setModal({ open: true, camera: c })}
                onDelete={async (id) => {
                  const approved = await confirm({
                    title: t("m.g9.29"),
                    description: t("m.g9.30", { name: cam.name }),
                    confirmLabel: t("m.g9.31"),
                    tone: "danger",
                  });
                  if (approved) deleteMut.mutate({ id, hospitalId: cam.hospitalId });
                }}
                onToggle={(id, isActive) => toggleMut.mutate({ id, isActive, hospitalId: cam.hospitalId })}
              />
            ))}
          </div>
        )}
      </div>

      {fullscreenCam && <FullscreenModal cam={fullscreenCam} onClose={() => setFullscreenCam(null)} />}

      <CameraModal
        open={modal.open}
        onClose={() => setModal({ open: false })}
        camera={modal.camera}
        hospitals={hospitals as any[]}
        targetHospitalId={effectiveHospitalId}
        isSuper={isPlatformManager}
      />
    </div>
  );
}
