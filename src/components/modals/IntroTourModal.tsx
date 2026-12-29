import React, { useEffect, useMemo, useState } from "react";
import {
  AudioLines,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  MonitorCog,
  PlayCircle,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Wand2,
  WifiOff,
  X,
} from "lucide-react";
import {
  getTourVideoUrl,
  normalizeTourVersion,
  TOUR_STEPS,
  type TourStepIcon,
} from "../../data/tourSteps";

type TourTab = "tour" | "video";

export interface IntroTourModalProps {
  open: boolean;
  version: string;
  onClose: () => void;
}

function renderStepIcon(icon: TourStepIcon): React.ReactElement {
  const props = { size: 22, strokeWidth: 1.9, "aria-hidden": true as const };
  switch (icon) {
    case "sparkles":
      return <Sparkles {...props} />;
    case "audio":
      return <AudioLines {...props} />;
    case "layers":
      return <Layers {...props} />;
    case "monitor":
      return <MonitorCog {...props} />;
    case "wand":
      return <Wand2 {...props} />;
    case "sliders":
      return <SlidersHorizontal {...props} />;
    case "terminal":
      return <Terminal {...props} />;
  }
}

export const IntroTourModal: React.FC<IntroTourModalProps> = ({
  open,
  version,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TourTab>("tour");
  const [stepIndex, setStepIndex] = useState(0);
  const [videoError, setVideoError] = useState(false);

  const normalizedVersion = useMemo(() => normalizeTourVersion(version), [version]);
  const videoUrl = useMemo(() => getTourVideoUrl(normalizedVersion), [normalizedVersion]);

  const totalSteps = TOUR_STEPS.length;
  const currentStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;

  useEffect(() => {
    if (!open) return;
    setActiveTab("tour");
    setStepIndex(0);
    setVideoError(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (activeTab !== "tour") return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setStepIndex((idx) => Math.min(totalSteps - 1, idx + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStepIndex((idx) => Math.max(0, idx - 1));
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open, activeTab, totalSteps, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`What's New in L-MPV Enhanced v${normalizedVersion}`}
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "rgba(4, 6, 10, 0.72)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(680px, 94vw)",
          maxHeight: "min(620px, 90vh)",
          display: "flex",
          flexDirection: "column",
          borderRadius: 18,
          background: "linear-gradient(180deg, rgba(22, 24, 32, 0.98) 0%, rgba(14, 15, 21, 0.98) 100%)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
          boxShadow: "0 28px 80px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
          color: "#f8fafc",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "16px 20px 14px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.09)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 9,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(127, 199, 255, 0.14)",
                border: "1px solid rgba(127, 199, 255, 0.35)",
                color: "#7fc7ff",
              }}
            >
              <Sparkles size={16} aria-hidden="true" />
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 650, letterSpacing: "-0.015em", lineHeight: 1.2 }}>
                What&apos;s New in L-MPV Enhanced
              </div>
              <div style={{ fontSize: 12, color: "rgba(226, 232, 240, 0.68)", marginTop: 2 }}>
                Version v{normalizedVersion}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close tour"
            title="Close (Esc)"
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              border: "1px solid rgba(255, 255, 255, 0.12)",
              background: "rgba(255, 255, 255, 0.05)",
              color: "rgba(241, 245, 249, 0.82)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Tour view"
          style={{
            display: "flex",
            gap: 8,
            padding: "12px 20px 0",
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tour"}
            onClick={() => setActiveTab("tour")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "8px 14px",
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              border:
                activeTab === "tour"
                  ? "1px solid rgba(127, 199, 255, 0.45)"
                  : "1px solid rgba(255, 255, 255, 0.1)",
              background:
                activeTab === "tour"
                  ? "rgba(127, 199, 255, 0.16)"
                  : "rgba(255, 255, 255, 0.04)",
              color: activeTab === "tour" ? "#e0f2fe" : "rgba(226, 232, 240, 0.78)",
            }}
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>Interactive Tour</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "video"}
            onClick={() => {
              setVideoError(false);
              setActiveTab("video");
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "8px 14px",
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              border:
                activeTab === "video"
                  ? "1px solid rgba(127, 199, 255, 0.45)"
                  : "1px solid rgba(255, 255, 255, 0.1)",
              background:
                activeTab === "video"
                  ? "rgba(127, 199, 255, 0.16)"
                  : "rgba(255, 255, 255, 0.04)",
              color: activeTab === "video" ? "#e0f2fe" : "rgba(226, 232, 240, 0.78)",
            }}
          >
            <PlayCircle size={14} aria-hidden="true" />
            <span>Watch Video</span>
          </button>
        </div>

        {/* Body */}
        <div
          style={{
            flex: 1,
            padding: "16px 20px",
            overflowY: "auto",
            minHeight: 280,
          }}
        >
          {activeTab === "tour" ? (
            <div
              style={{
                borderRadius: 14,
                padding: 20,
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.09)",
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    flexShrink: 0,
                    borderRadius: 12,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "rgba(127, 199, 255, 0.14)",
                    border: "1px solid rgba(127, 199, 255, 0.28)",
                    color: "#7fc7ff",
                  }}
                >
                  {renderStepIcon(currentStep.icon)}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: "inline-block",
                      fontSize: 11,
                      fontWeight: 650,
                      letterSpacing: "0.04em",
                      textTransform: "uppercase",
                      color: "#7fc7ff",
                      marginBottom: 4,
                    }}
                  >
                    {currentStep.badge}
                  </div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 20,
                      fontWeight: 700,
                      letterSpacing: "-0.02em",
                      lineHeight: 1.25,
                      color: "#ffffff",
                    }}
                  >
                    {currentStep.title}
                  </h2>
                </div>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: 14,
                  lineHeight: 1.55,
                  color: "rgba(241, 245, 249, 0.88)",
                }}
              >
                {currentStep.summary}
              </p>

              <ul
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  fontSize: 13.5,
                  lineHeight: 1.5,
                  color: "rgba(226, 232, 240, 0.92)",
                }}
              >
                {currentStep.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>

              {currentStep.tip && (
                <div
                  style={{
                    marginTop: 2,
                    padding: "9px 12px",
                    borderRadius: 10,
                    background: "rgba(127, 199, 255, 0.08)",
                    border: "1px solid rgba(127, 199, 255, 0.2)",
                    fontSize: 12.5,
                    lineHeight: 1.45,
                    color: "#bae6fd",
                  }}
                >
                  {currentStep.tip}
                </div>
              )}
            </div>
          ) : (
            <div
              style={{
                borderRadius: 14,
                overflow: "hidden",
                background: "rgba(0, 0, 0, 0.45)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
                minHeight: 280,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {videoError ? (
                <div
                  style={{
                    padding: 28,
                    textAlign: "center",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 10,
                    maxWidth: 420,
                  }}
                >
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 12,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "rgba(255, 255, 255, 0.06)",
                      border: "1px solid rgba(255, 255, 255, 0.12)",
                      color: "rgba(226, 232, 240, 0.8)",
                    }}
                  >
                    <WifiOff size={22} aria-hidden="true" />
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 650, color: "#f8fafc" }}>
                    Video unavailable offline
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 13,
                      lineHeight: 1.5,
                      color: "rgba(226, 232, 240, 0.78)",
                    }}
                  >
                    Could not load the v{normalizedVersion} release video right now. Use the
                    Interactive Tour tab to browse every highlight offline.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("tour")}
                    style={{
                      marginTop: 4,
                      padding: "8px 16px",
                      borderRadius: 9,
                      border: "1px solid rgba(127, 199, 255, 0.45)",
                      background: "rgba(127, 199, 255, 0.18)",
                      color: "#e0f2fe",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Open Interactive Tour
                  </button>
                </div>
              ) : (
                <video
                  key={videoUrl}
                  controls
                  muted
                  playsInline
                  preload="metadata"
                  src={videoUrl}
                  onError={() => setVideoError(true)}
                  style={{
                    width: "100%",
                    maxHeight: 340,
                    display: "block",
                    background: "#000000",
                  }}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "12px 20px 16px",
            borderTop: "1px solid rgba(255, 255, 255, 0.09)",
          }}
        >
          {activeTab === "tour" ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }} role="group" aria-label="Tour progress">
                  {TOUR_STEPS.map((step, idx) => {
                    const active = idx === stepIndex;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => setStepIndex(idx)}
                        aria-label={`Go to step ${idx + 1}: ${step.title}`}
                        aria-current={active ? "step" : undefined}
                        style={{
                          width: active ? 20 : 8,
                          height: 8,
                          padding: 0,
                          borderRadius: 999,
                          border: "none",
                          background: active ? "#7fc7ff" : "rgba(255, 255, 255, 0.24)",
                          cursor: "pointer",
                          transition: "width 140ms ease, background-color 140ms ease",
                        }}
                      />
                    );
                  })}
                </div>
                <span style={{ fontSize: 12, color: "rgba(226, 232, 240, 0.65)", marginLeft: 4 }}>
                  {stepIndex + 1} / {totalSteps}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    padding: "7px 12px",
                    borderRadius: 9,
                    border: "1px solid transparent",
                    background: "transparent",
                    color: "rgba(226, 232, 240, 0.72)",
                    fontSize: 12.5,
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Skip
                </button>

                <button
                  type="button"
                  disabled={isFirst}
                  onClick={() => setStepIndex((idx) => Math.max(0, idx - 1))}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "7px 12px",
                    borderRadius: 9,
                    border: "1px solid rgba(255, 255, 255, 0.14)",
                    background: "rgba(255, 255, 255, 0.06)",
                    color: isFirst ? "rgba(226, 232, 240, 0.38)" : "#f8fafc",
                    fontSize: 12.5,
                    fontWeight: 550,
                    cursor: isFirst ? "not-allowed" : "pointer",
                  }}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isLast) {
                      onClose();
                    } else {
                      setStepIndex((idx) => Math.min(totalSteps - 1, idx + 1));
                    }
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "7px 15px",
                    borderRadius: 9,
                    border: "1px solid rgba(127, 199, 255, 0.55)",
                    background: "rgba(56, 189, 248, 0.24)",
                    color: "#f0f9ff",
                    fontSize: 12.5,
                    fontWeight: 650,
                    cursor: "pointer",
                  }}
                >
                  <span>{isLast ? "Finish" : "Next"}</span>
                  {isLast ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    <ChevronRight size={15} aria-hidden="true" />
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <span style={{ fontSize: 12, color: "rgba(226, 232, 240, 0.62)" }}>
                Streaming muted from GitHub Releases
              </span>
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: "7px 15px",
                  borderRadius: 9,
                  border: "1px solid rgba(127, 199, 255, 0.55)",
                  background: "rgba(56, 189, 248, 0.24)",
                  color: "#f0f9ff",
                  fontSize: 12.5,
                  fontWeight: 650,
                  cursor: "pointer",
                }}
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
