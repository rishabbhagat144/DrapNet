"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties
} from "react";
import type { InventoryItem } from "@/lib/types";

type PoseLandmarkerLike = {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => { landmarks?: Array<Array<{ x: number; y: number }>> };
  close: () => void;
};

const VIDEO_WIDTH = 960;
const VIDEO_HEIGHT = 540;

export default function LiveTryOn() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const poseRef = useRef<PoseLandmarkerLike | null>(null);
  const overlayCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [cameraStatus, setCameraStatus] = useState<
    "idle" | "starting" | "ready" | "error"
  >("idle");
  const [poseStatus, setPoseStatus] = useState<
    "inactive" | "loading" | "ready" | "fallback"
  >("inactive");
  const videoContainerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string>("");
  const [switchLatencyMs, setSwitchLatencyMs] = useState<number>(0);
  const switchStartedAt = useRef<number>(0);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedItemId),
    [items, selectedItemId]
  );

  const preloadOverlay = useCallback(async (url: string) => {
    if (overlayCacheRef.current.has(url)) return;
    await new Promise<void>((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        overlayCacheRef.current.set(url, image);
        resolve();
      };
      image.onerror = () => reject(new Error("Overlay image failed to load"));
      image.src = url;
    });
  }, []);

  const fetchInventory = useCallback(async () => {
    const response = await fetch("/api/inventory?inStock=true", {
      cache: "no-store"
    });
    if (!response.ok) {
      throw new Error("Failed to fetch inventory");
    }
    const body = (await response.json()) as { items: InventoryItem[] };
    setItems(body.items);
    if (body.items.length > 0) {
      setSelectedItemId(body.items[0].id);
      await Promise.all(
        body.items.slice(0, 3).map((item) => preloadOverlay(item.overlayAssetUrl))
      );
    }
  }, [preloadOverlay]);

  const initPoseLandmarker = useCallback(async (): Promise<PoseLandmarkerLike | null> => {
    try {
      setPoseStatus("loading");
      const vision = await import("@mediapipe/tasks-vision");
      const filesetResolver = await vision.FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
      );

      const pose = await vision.PoseLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task"
        },
        runningMode: "VIDEO",
        numPoses: 1
      });
      setPoseStatus("ready");
      return pose as PoseLandmarkerLike;
    } catch {
      setPoseStatus("fallback");
      return null;
    }
  }, []);

  const drawGarment = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      overlay: HTMLImageElement | undefined,
      landmarks: Array<{ x: number; y: number }> | undefined
    ) => {
      if (!overlay) return;

      let x = VIDEO_WIDTH * 0.3;
      let y = VIDEO_HEIGHT * 0.18;
      let w = VIDEO_WIDTH * 0.4;
      let h = VIDEO_HEIGHT * 0.58;

      if (landmarks && landmarks.length >= 25) {
        const leftShoulder = landmarks[11];
        const rightShoulder = landmarks[12];
        const leftHip = landmarks[23];
        const rightHip = landmarks[24];

        if (leftShoulder && rightShoulder && leftHip && rightHip) {
          const shoulderY = ((leftShoulder.y + rightShoulder.y) / 2) * VIDEO_HEIGHT;
          const hipY = ((leftHip.y + rightHip.y) / 2) * VIDEO_HEIGHT;
          const centerX = ((leftShoulder.x + rightShoulder.x) / 2) * VIDEO_WIDTH;
          const shoulderWidth =
            Math.abs(rightShoulder.x - leftShoulder.x) * VIDEO_WIDTH;

          w = Math.max(shoulderWidth * 1.9, 170);
          h = Math.max((hipY - shoulderY) * 1.65, 230);
          x = centerX - w / 2;
          y = shoulderY - h * 0.18;
        }
      }

      ctx.globalAlpha = 0.78;
      ctx.drawImage(overlay, x, y, w, h);
      ctx.globalAlpha = 1;
    },
    []
  );

  const renderLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const drawFrame = () => {
      if (!video || video.readyState < 2) {
        rafRef.current = requestAnimationFrame(drawFrame);
        return;
      }

      ctx.clearRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
      ctx.drawImage(video, 0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);

      const activeOverlayUrl = selectedItem?.overlayAssetUrl;
      const overlay = activeOverlayUrl
        ? overlayCacheRef.current.get(activeOverlayUrl)
        : undefined;

      let landmarks: Array<{ x: number; y: number }> | undefined;
      if (poseRef.current && typeof poseRef.current.detectForVideo === "function") {
        try {
          const result = poseRef.current.detectForVideo(video, performance.now());
          landmarks = result.landmarks?.[0];
        } catch {
          // If the pose detector fails mid-stream, just skip drawing overlays for this frame.
        }
      }

      drawGarment(ctx, overlay, landmarks);
      rafRef.current = requestAnimationFrame(drawFrame);
    };

    rafRef.current = requestAnimationFrame(drawFrame);
  }, [drawGarment, selectedItem?.overlayAssetUrl]);

  const startCamera = useCallback(async () => {
    try {
      setError("");
      setCameraStatus("starting");

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("MEDIA_DEVICES_UNAVAILABLE");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: VIDEO_WIDTH },
          height: { ideal: VIDEO_HEIGHT }
        },
        audio: false
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;

      video.srcObject = stream;
      await video.play();

      poseRef.current = await initPoseLandmarker();
      setCameraStatus("ready");

      // Attempt to enter full-screen mode on the camera container for an immersive experience.
      try {
        await videoContainerRef.current?.requestFullscreen();
      } catch {
        // Fullscreen may be blocked by the browser; ignore silently.
      }

      renderLoop();
    } catch (caughtError) {
      setCameraStatus("error");

      if (caughtError instanceof DOMException) {
        if (caughtError.name === "NotAllowedError") {
          setError("Camera permission was denied. Allow camera access in the browser and retry.");
          return;
        }

        if (caughtError.name === "NotFoundError") {
          setError("No camera was found on this device.");
          return;
        }

        if (caughtError.name === "NotReadableError") {
          setError("Camera is already in use by another app. Close it there and retry.");
          return;
        }

        if (caughtError.name === "OverconstrainedError") {
          setError("Requested camera settings are not supported on this device.");
          return;
        }

        if (caughtError.name === "SecurityError") {
          setError("Camera access is blocked on this page. Use localhost or HTTPS and retry.");
          return;
        }
      }

      if (
        caughtError instanceof Error &&
        caughtError.message === "MEDIA_DEVICES_UNAVAILABLE"
      ) {
        setError("Camera API is unavailable here. Open the app on localhost or HTTPS.");
        return;
      }

      setError("Camera failed to start. Check browser permissions, close other camera apps, and retry.");
    }
  }, [initPoseLandmarker, renderLoop]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    poseRef.current?.close();
    poseRef.current = null;

    // Exit full-screen mode if we are in it
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {
        // Ignore if exit fails
      });
    }

    setCameraStatus("idle");
    setPoseStatus("inactive");
  }, []);

  useEffect(() => {
    fetchInventory().catch(() => {
      setError("Inventory service unavailable. Try refreshing.");
    });
  }, [fetchInventory]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!selectedItem) return;
    switchStartedAt.current = performance.now();
    preloadOverlay(selectedItem.overlayAssetUrl)
      .then(() => {
        setSwitchLatencyMs(Math.round(performance.now() - switchStartedAt.current));
      })
      .catch(() => {
        setError("Selected garment asset failed to load.");
      });
  }, [preloadOverlay, selectedItem]);

  return (
    <main ref={videoContainerRef} className="full-screen">
      <canvas
        ref={canvasRef}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          background: "#0a0c12"
        }}
      />
      <video ref={videoRef} playsInline muted style={{ display: "none" }} />

      {/* Top-left overlay: title + start button */}
      <div
        style={{
          position: "absolute",
          top: 16,
          left: 16,
          zIndex: 20,
          maxWidth: 320,
          padding: "1rem",
          borderRadius: 14,
          background: "rgba(12, 15, 23, 0.76)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255, 255, 255, 0.12)"
        }}
      >
        <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.2rem" }}>
          Live Inventory Try-On
        </h1>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: "0.9rem" }}>
          Tap start to begin tracking and overlay garments.
        </p>
        {cameraStatus !== "ready" ? (
          <div style={{ marginTop: "1rem" }}>
            <button
              onClick={startCamera}
              style={buttonStyle}
              disabled={cameraStatus === "starting"}
            >
              {cameraStatus === "starting" ? "Starting..." : "Start Try-On"}
            </button>
          </div>
        ) : null}
      </div>

      {/* Stop button overlay when camera is active */}
      {cameraStatus === "ready" ? (
        <button
          onClick={stopCamera}
          style={overlayButtonStyle}
          aria-label="Stop camera"
        >
          Stop
        </button>
      ) : null}

      {/* Inventory overlay panel */}
      <aside
        style={{
          position: "absolute",
          top: 16,
          right: 16,
          zIndex: 20,
          width: 320,
          maxHeight: "70vh",
          overflow: "auto",
          padding: "1rem",
          borderRadius: 14,
          background: "rgba(12, 15, 23, 0.76)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255, 255, 255, 0.12)"
        }}
      >
        <h2 style={{ fontSize: "1rem", marginTop: 0 }}>Available Inventory</h2>
        <div style={{ color: "var(--muted)", fontSize: "0.85rem", marginBottom: 10 }}>
          In-stock items only
        </div>

        <div style={{ display: "grid", gap: "0.5rem" }}>
          {items.map((item) => {
            const active = item.id === selectedItemId;
            return (
              <button
                key={item.id}
                onClick={() => setSelectedItemId(item.id)}
                style={{
                  textAlign: "left",
                  border: `1px solid ${active ? item.tint : "rgba(255,255,255,0.14)"}`,
                  borderRadius: 10,
                  background: active ? "rgba(45, 65, 98, 0.8)" : "rgba(18, 21, 30, 0.8)",
                  padding: "0.65rem",
                  color: "var(--text)",
                  cursor: "pointer"
                }}
              >
                <div style={{ fontWeight: 600 }}>{item.name}</div>
                <div style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                  {item.id} | {item.category}
                </div>
              </button>
            );
          })}
        </div>

        <hr style={{ borderColor: "rgba(255,255,255,0.12)", margin: "1rem 0" }} />

        <div style={metaLine}>
          <span>Camera:</span>
          <strong>{cameraStatus}</strong>
        </div>
        <div style={metaLine}>
          <span>Pose:</span>
          <strong>{poseStatus}</strong>
        </div>
        <div style={metaLine}>
          <span>Switch latency:</span>
          <strong>{switchLatencyMs} ms</strong>
        </div>
        {error ? (
          <p style={{ marginTop: 12, color: "#ff9c9c", fontSize: "0.9rem" }}>{error}</p>
        ) : null}
      </aside>
    </main>
  );
}

const buttonStyle: CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: 10,
  background: "var(--accent)",
  color: "#fff",
  padding: "0.55rem 0.95rem",
  fontWeight: 700,
  cursor: "pointer"
};

const overlayButtonStyle: CSSProperties = {
  position: "absolute",
  top: 12,
  right: 12,
  zIndex: 12,
  border: "1px solid rgba(255, 255, 255, 0.35)",
  borderRadius: 999,
  background: "rgba(25, 28, 36, 0.8)",
  color: "#fff",
  padding: "0.5rem 0.9rem",
  fontWeight: 700,
  cursor: "pointer",
  backdropFilter: "blur(8px)"
};

const metaLine: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  marginBottom: 6,
  fontSize: "0.9rem"
};
