import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  X,
  Maximize2,
  Image as ImageIcon,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ImageZoomModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  images: string[];
  initialIndex?: number;
  title?: string;
}

export function ImageZoomModal({
  open,
  onOpenChange,
  images = [],
  initialIndex = 0,
  title,
}: ImageZoomModalProps) {
  const [mounted, setMounted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    hasMoved: boolean;
  }>({
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    hasMoved: false,
  });

  const pinchRef = useRef<{ startDist: number; startZoom: number }>({
    startDist: 0,
    startZoom: 1,
  });

  const touchSwipeRef = useRef<{ startX: number; startY: number; time: number }>({
    startX: 0,
    startY: 0,
    time: 0,
  });

  // Client-side hydration safety for portal
  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync index when initialIndex changes or modal opens
  useEffect(() => {
    if (open) {
      const validIndex = Math.max(0, Math.min(initialIndex, images.length - 1));
      setCurrentIndex(validIndex);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setImageLoading(true);
      setImageError(false);
    }
  }, [open, initialIndex, images.length]);

  // Reset zoom & pan when image changes
  const changeImage = useCallback((newIndex: number) => {
    setCurrentIndex(newIndex);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setImageLoading(true);
    setImageError(false);
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(prev + 0.5, 4));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => {
      const next = Math.max(prev - 0.5, 1);
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const handleReset = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handlePrev = useCallback(() => {
    if (images.length <= 1) return;
    if (currentIndex > 0) {
      changeImage(currentIndex - 1);
    } else {
      changeImage(images.length - 1);
    }
  }, [currentIndex, images.length, changeImage]);

  const handleNext = useCallback(() => {
    if (images.length <= 1) return;
    if (currentIndex < images.length - 1) {
      changeImage(currentIndex + 1);
    } else {
      changeImage(0);
    }
  }, [currentIndex, images.length, changeImage]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onOpenChange(false);
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "+" || e.key === "=") {
        handleZoomIn();
      } else if (e.key === "-") {
        handleZoomOut();
      } else if (e.key === "0") {
        handleReset();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange, handlePrev, handleNext, handleZoomIn, handleZoomOut, handleReset]);

  // Prevent background scroll when open
  useEffect(() => {
    if (!open) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [open]);

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.3 : -0.3;
    setZoom((prev) => {
      const next = Math.min(Math.max(prev + delta, 1), 4);
      if (next === 1) setPan({ x: 0, y: 0 });
      return Math.round(next * 10) / 10;
    });
  };

  // Mouse drag handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      hasMoved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragRef.current.hasMoved = true;
    }
    setPan({
      x: dragRef.current.startPanX + dx,
      y: dragRef.current.startPanY + dy,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Double click toggles zoom
  const handleDoubleClick = () => {
    if (zoom > 1) {
      handleReset();
    } else {
      setZoom(2.2);
    }
  };

  // Touch handlers for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      dragRef.current = {
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        startPanX: pan.x,
        startPanY: pan.y,
        hasMoved: false,
      };
      touchSwipeRef.current = {
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        time: Date.now(),
      };
    } else if (e.touches.length === 2) {
      setIsDragging(false);
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchRef.current = {
        startDist: dist,
        startZoom: zoom,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && isDragging) {
      const dx = e.touches[0].clientX - dragRef.current.startX;
      const dy = e.touches[0].clientY - dragRef.current.startY;
      if (zoom > 1) {
        setPan({
          x: dragRef.current.startPanX + dx,
          y: dragRef.current.startPanY + dy,
        });
      }
    } else if (e.touches.length === 2 && pinchRef.current.startDist > 0) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = dist / pinchRef.current.startDist;
      const next = Math.min(Math.max(pinchRef.current.startZoom * factor, 1), 4);
      setZoom(Math.round(next * 10) / 10);
      if (next <= 1) setPan({ x: 0, y: 0 });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsDragging(false);
    pinchRef.current.startDist = 0;

    // Detect horizontal swipe on 1x zoom for quick next/prev on phones
    if (zoom <= 1 && e.changedTouches.length === 1) {
      const touch = e.changedTouches[0];
      const dx = touch.clientX - touchSwipeRef.current.startX;
      const dy = touch.clientY - touchSwipeRef.current.startY;
      const elapsed = Date.now() - touchSwipeRef.current.time;

      if (elapsed < 350 && Math.abs(dx) > 50 && Math.abs(dy) < 60) {
        if (dx < 0) {
          handleNext();
        } else {
          handlePrev();
        }
      }
    }
  };

  if (!mounted || !open || images.length === 0) return null;

  const currentImage = images[currentIndex] || images[0];

  const content = (
    <div
      className="fixed inset-0 z-[99999] flex flex-col bg-slate-950/98 backdrop-blur-2xl text-white select-none animate-in fade-in duration-200"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Top Header Bar */}
      <div className="relative z-30 flex items-center justify-between px-3 py-2.5 sm:px-6 sm:py-3.5 bg-gradient-to-b from-black/90 via-black/60 to-transparent shrink-0">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 mr-2">
          <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 shrink-0">
            {currentIndex + 1} / {images.length}
          </span>
          {title ? (
            <h3 className="text-xs sm:text-sm font-semibold truncate text-white/90" title={title}>
              {title}
            </h3>
          ) : (
            <h3 className="text-xs sm:text-sm font-semibold text-white/80">
              Product Photo Preview
            </h3>
          )}
        </div>

        {/* Zoom & Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center bg-white/10 backdrop-blur-md border border-white/15 rounded-xl p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= 1}
              className="p-1 sm:p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer"
              title="Zoom out (-)"
              aria-label="Zoom out"
            >
              <ZoomOut className="size-3.5 sm:size-4" />
            </button>
            <span className="px-1.5 sm:px-2 text-[11px] sm:text-xs font-mono font-semibold min-w-10 sm:min-w-12 text-center text-white/90">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= 4}
              className="p-1 sm:p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer"
              title="Zoom in (+)"
              aria-label="Zoom in"
            >
              <ZoomIn className="size-3.5 sm:size-4" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
              className="p-1 sm:p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer border-l border-white/10 ml-0.5"
              title="Reset Zoom (0)"
              aria-label="Reset zoom"
            >
              <RotateCcw className="size-3 sm:size-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="p-1.5 sm:p-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white transition-colors cursor-pointer shrink-0"
            title="Close (Esc)"
            aria-label="Close photo preview"
          >
            <X className="size-4 sm:size-5" />
          </button>
        </div>
      </div>

      {/* Main Image Viewport Area */}
      <div
        className={cn(
          "relative flex-1 w-full min-h-0 flex items-center justify-center p-2 sm:p-6 overflow-hidden select-none",
          zoom > 1 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-default"
        )}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Loading Spinner */}
        {imageLoading && !imageError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-10 text-white/70">
            <Loader2 className="size-7 sm:size-8 animate-spin text-primary" />
            <span className="text-xs font-medium">Loading high-resolution photo…</span>
          </div>
        )}

        {/* Error Fallback */}
        {imageError ? (
          <div className="flex flex-col items-center justify-center gap-3 p-6 text-center max-w-sm rounded-2xl bg-white/5 border border-white/10 text-white">
            <AlertTriangle className="size-10 text-amber-400" />
            <p className="text-sm font-semibold">Unable to load photo preview</p>
            <p className="text-xs text-white/60 leading-relaxed">
              The image format may not be supported or the link has expired.
            </p>
            <button
              type="button"
              onClick={() => {
                setImageError(false);
                setImageLoading(true);
              }}
              className="mt-1 px-4 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
            >
              Retry Loading
            </button>
          </div>
        ) : (
          /* Proper Ratio Image Frame */
          <div
            className="relative flex items-center justify-center max-w-full max-h-full transition-transform duration-100 ease-out"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transition: isDragging ? "none" : "transform 0.15s cubic-bezier(0.2, 0, 0, 1)",
            }}
          >
            <img
              key={currentImage}
              src={currentImage}
              alt={title || `Product photo ${currentIndex + 1}`}
              draggable={false}
              onLoad={() => setImageLoading(false)}
              onError={() => {
                setImageLoading(false);
                setImageError(true);
              }}
              style={{
                maxHeight: "calc(100dvh - 140px)",
                maxWidth: "calc(100dvw - 16px)",
              }}
              className={cn(
                "w-auto h-auto object-contain rounded-xl shadow-2xl ring-1 ring-white/15 bg-black/40",
                imageLoading ? "opacity-0" : "opacity-100 transition-opacity duration-200"
              )}
            />
          </div>
        )}

        {/* Previous Floating Button */}
        {images.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 p-2 sm:p-3 rounded-full bg-black/60 hover:bg-black/90 border border-white/20 text-white backdrop-blur-md shadow-xl transition-all hover:scale-105 active:scale-95 cursor-pointer z-20"
            title="Previous Photo (Left Arrow / Swipe Right)"
            aria-label="Previous photo"
          >
            <ChevronLeft className="size-5 sm:size-6" />
          </button>
        )}

        {/* Next Floating Button */}
        {images.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 p-2 sm:p-3 rounded-full bg-black/60 hover:bg-black/90 border border-white/20 text-white backdrop-blur-md shadow-xl transition-all hover:scale-105 active:scale-95 cursor-pointer z-20"
            title="Next Photo (Right Arrow / Swipe Left)"
            aria-label="Next photo"
          >
            <ChevronRight className="size-5 sm:size-6" />
          </button>
        )}

        {/* Interactive Helper Pill */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/10 text-[10px] sm:text-[11px] text-white/80 pointer-events-none hidden xs:block">
          {zoom > 1
            ? "Drag to pan · Double-tap to reset"
            : "Pinch or double-tap to zoom · Swipe to navigate"}
        </div>
      </div>

      {/* Bottom Thumbnail Strip (if multiple images) */}
      {images.length > 1 && (
        <div className="relative z-30 px-3 py-2 sm:px-6 sm:py-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent shrink-0">
          <div className="flex items-center justify-center gap-2 overflow-x-auto max-w-full pb-0.5">
            {images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => changeImage(idx)}
                className={cn(
                  "size-11 sm:size-14 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer bg-white/5 relative",
                  currentIndex === idx
                    ? "border-primary ring-2 ring-primary/40 scale-105 opacity-100 shadow-md"
                    : "border-white/20 opacity-55 hover:opacity-100 hover:border-white/40"
                )}
                aria-label={`Thumbnail ${idx + 1}`}
              >
                <img
                  src={img}
                  alt={`Thumbnail ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(content, document.body);
}