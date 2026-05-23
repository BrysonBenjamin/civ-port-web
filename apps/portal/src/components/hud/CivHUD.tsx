"use client";
import React, { createContext, useContext, useState } from "react";
import { useRouter } from "next/navigation";

// ─── Theme ───────────────────────────────────────────────────────────────────

const THEME = {
  paper: "#f3e8c8",
  paperDark: "#e0cf9c",
  paperEdge: "#c8b079",
  ink: "#2c1e10",
  inkSoft: "#6b513a",
  border: "#5c3a1e",
  borderInner: "rgba(92, 58, 30, 0.35)",
  accent: "#8b3a2e",
  science: "#3a5a8a",
  culture: "#7a3a6a",
  faith: "#b58a2a",
  gold: "#a87520",
  production: "#a04a2e",
  food: "#4a7a3a",
  fontHead: 'var(--font-cinzel), "Cinzel", serif',
  fontBody: 'var(--font-cormorant), "Cormorant Garamond", "EB Garamond", serif',
};

// ─── ThemeContext ─────────────────────────────────────────────────────────────

const ThemeCtx = createContext(THEME);
function useTheme() {
  return useContext(ThemeCtx);
}

// ─── Icons ───────────────────────────────────────────────────────────────────

function IconScience({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <ellipse cx="12" cy="12" rx="10" ry="4" stroke={color} strokeWidth="1.5" />
      <ellipse cx="12" cy="12" rx="10" ry="4" stroke={color} strokeWidth="1.5" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="10" ry="4" stroke={color} strokeWidth="1.5" transform="rotate(120 12 12)" />
      <circle cx="12" cy="12" r="2" fill={color} />
    </svg>
  );
}

function IconCulture({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <rect x="3" y="18" width="18" height="2" />
      <rect x="4" y="6" width="2" height="12" />
      <rect x="11" y="6" width="2" height="12" />
      <rect x="18" y="6" width="2" height="12" />
      <rect x="3" y="4" width="18" height="2" />
    </svg>
  );
}

function IconFaith({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <polygon points="12,2 14.5,9 22,9 16,14 18.5,21 12,17 5.5,21 8,14 2,9 9.5,9" />
    </svg>
  );
}

function IconGold({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
      <text x="12" y="16" textAnchor="middle" fontSize="10" fill={color} fontWeight="bold">$</text>
    </svg>
  );
}

function IconStrategic({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <polygon points="12,2 22,12 12,22 2,12" />
    </svg>
  );
}

function IconEnvoy({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <polyline points="2,5 12,13 22,5" />
    </svg>
  );
}

function IconProduction({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <circle cx="12" cy="12" r="3" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => (
        <rect
          key={i}
          x="11" y="3" width="2" height="4"
          transform={`rotate(${deg} 12 12)`}
        />
      ))}
    </svg>
  );
}

function IconFood({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M12 2 C6 2 3 8 3 12 C3 17 7 21 12 21 C17 21 21 17 21 12 C21 8 18 2 12 2Z" />
      <path d="M12 6 L12 18" stroke="white" strokeWidth="1.5" />
      <path d="M8 10 Q12 8 16 10" stroke="white" strokeWidth="1.2" fill="none" />
    </svg>
  );
}

function IconHousing({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <polygon points="12,3 22,11 19,11 19,20 5,20 5,11 2,11" />
    </svg>
  );
}

function IconAmenities({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14 Q12 18 16 14" />
      <circle cx="9" cy="10" r="1.5" fill={color} />
      <circle cx="15" cy="10" r="1.5" fill={color} />
    </svg>
  );
}

function IconReligion({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <circle cx="12" cy="12" r="3" />
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, i) => (
        <line
          key={i}
          x1="12" y1="6" x2="12" y2="3"
          stroke={color} strokeWidth="1.5"
          transform={`rotate(${deg} 12 12)`}
        />
      ))}
    </svg>
  );
}

function IconBuildings({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <rect x="3" y="8" width="10" height="13" />
      <rect x="15" y="13" width="6" height="8" />
      <rect x="5" y="4" width="6" height="4" />
      <rect x="16" y="10" width="4" height="3" />
    </svg>
  );
}

function IconCitizen({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <circle cx="12" cy="7" r="4" />
      <path d="M4 21 C4 16 8 13 12 13 C16 13 20 16 20 21" />
    </svg>
  );
}

function IconTechTree({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
      <circle cx="12" cy="3" r="2" fill={color} />
      <circle cx="12" cy="21" r="2" fill={color} />
      <line x1="12" y1="5" x2="12" y2="19" />
      <circle cx="5" cy="12" r="2" fill={color} />
      <circle cx="19" cy="12" r="2" fill={color} />
      <line x1="12" y1="12" x2="7" y2="12" />
      <line x1="12" y1="12" x2="17" y2="12" />
    </svg>
  );
}

function IconCivicsTree({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <rect x="4" y="18" width="16" height="2" />
      <rect x="5" y="7" width="2" height="11" />
      <rect x="11" y="7" width="2" height="11" />
      <rect x="17" y="7" width="2" height="11" />
      <rect x="4" y="5" width="16" height="2" />
      <ellipse cx="12" cy="4" rx="8" ry="2" />
    </svg>
  );
}

function IconGovernment({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <ellipse cx="12" cy="6" rx="9" ry="4" />
      <rect x="3" y="6" width="18" height="2" />
      <rect x="5" y="8" width="2" height="10" />
      <rect x="11" y="8" width="2" height="10" />
      <rect x="17" y="8" width="2" height="10" />
      <rect x="3" y="18" width="18" height="2" />
    </svg>
  );
}

function IconGreatPeople({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <polygon points="12,2 14,9 21,9 15.5,13.5 17.5,21 12,16.5 6.5,21 8.5,13.5 3,9 10,9" />
    </svg>
  );
}

function IconReports({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <rect x="3" y="14" width="4" height="7" />
      <rect x="10" y="9" width="4" height="12" />
      <rect x="17" y="4" width="4" height="17" />
    </svg>
  );
}

function IconMenu({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2">
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

function IconDiplomacy({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
      <circle cx="12" cy="12" r="9" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <path d="M12 3 Q18 12 12 21" />
      <path d="M12 3 Q6 12 12 21" />
    </svg>
  );
}

function IconHelp({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
      <circle cx="12" cy="12" r="10" />
      <path d="M9 9 Q9 6 12 6 Q15 6 15 9 Q15 12 12 12" />
      <circle cx="12" cy="16" r="1" fill={color} />
    </svg>
  );
}

function IconBell({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M12 2 C8 2 5 5.5 5 10 L5 15 L2 18 L22 18 L19 15 L19 10 C19 5.5 16 2 12 2Z" />
      <path d="M10 18 Q10 21 14 21 Q18 21 14 18" />
    </svg>
  );
}

function IconNextTurn({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke={color} strokeWidth="1.5" />
      <polygon points="10,8 18,12 10,16" fill={color} />
    </svg>
  );
}

function IconEra({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
      <path d="M4 20 Q12 4 20 20" />
      <line x1="12" y1="4" x2="12" y2="2" />
      <line x1="4" y1="12" x2="2" y2="11" />
      <line x1="20" y1="12" x2="22" y2="11" />
    </svg>
  );
}

function IconScroll({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
      <path d="M6 4 C4 4 3 5 3 7 C3 9 4 10 6 10 L18 10 C20 10 21 11 21 13 C21 15 20 16 18 16 L6 16" />
      <path d="M6 16 C4 16 3 17.5 3 18 C3 19.5 4.5 20 6 20 L18 20" />
      <path d="M6 4 L18 4 C20 4 21 5 21 7 L21 20" />
    </svg>
  );
}

function IconCog({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <circle cx="12" cy="12" r="3" fill="none" stroke={color} strokeWidth="2" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => (
        <rect key={i} x="11" y="2" width="2" height="4" transform={`rotate(${deg} 12 12)`} />
      ))}
    </svg>
  );
}

function IconFlag({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <line x1="6" y1="3" x2="6" y2="21" stroke={color} strokeWidth="2" />
      <polygon points="6,3 20,8 6,13" />
    </svg>
  );
}

function IconWorld({ size = 16, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5">
      <circle cx="12" cy="12" r="9" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <path d="M12 3 Q17 12 12 21" />
      <path d="M12 3 Q7 12 12 21" />
    </svg>
  );
}

function OrnamentFleur({ color = "currentColor", size = 20 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M12 4 C10 6 8 8 8 10 C8 12 10 13 12 13 C14 13 16 12 16 10 C16 8 14 6 12 4Z" />
      <path d="M12 20 C10 18 8 16 8 14 C8 12 10 11 12 11 C14 11 16 12 16 14 C16 16 14 18 12 20Z" />
      <rect x="11" y="4" width="2" height="16" />
    </svg>
  );
}

// ─── Panel ────────────────────────────────────────────────────────────────────

function Panel({
  children,
  style,
  className,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) {
  const t = useTheme();
  return (
    <div
      className={className}
      data-play-ui="true"
      style={{
        background: t.paper,
        border: `2px solid ${t.border}`,
        boxShadow: `inset 0 0 0 1px ${t.borderInner}, 0 4px 16px rgba(0,0,0,0.5)`,
        borderRadius: 4,
        fontFamily: t.fontBody,
        color: t.ink,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// ─── Btn ─────────────────────────────────────────────────────────────────────

function Btn({
  children,
  onClick,
  title,
  style,
  active,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  title?: string;
  style?: React.CSSProperties;
  active?: boolean;
}) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  return (
    <button
      title={title}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: 32,
        height: 32,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: active || hovered ? t.paperDark : t.paper,
        border: `1px solid ${t.border}`,
        boxShadow: active ? `inset 0 2px 4px rgba(0,0,0,0.3)` : "none",
        borderRadius: 3,
        cursor: "pointer",
        padding: 0,
        transition: "background 0.15s",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// ─── YieldChip ────────────────────────────────────────────────────────────────

function YieldChip({
  icon,
  value,
  color,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  color: string;
  label?: string;
}) {
  const t = useTheme();
  return (
    <div
      title={label}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 3,
        padding: "0 6px",
        height: 28,
        borderRight: `1px solid ${t.borderInner}`,
      }}
    >
      <span style={{ color }}>{icon}</span>
      <span style={{ fontSize: 12, fontWeight: 600, color: t.ink, fontFamily: t.fontHead }}>{value}</span>
    </div>
  );
}

// ─── OrnamentRow ─────────────────────────────────────────────────────────────

function OrnamentRow({ color }: { color?: string }) {
  const t = useTheme();
  const c = color ?? t.paperEdge;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "2px 4px" }}>
      <div style={{ flex: 1, height: 1, background: c }} />
      <OrnamentFleur color={c} size={14} />
      <div style={{ flex: 1, height: 1, background: c }} />
    </div>
  );
}

// ─── TopBar ───────────────────────────────────────────────────────────────────

function TopBar({ turn, onNextTurn }: { turn: number; onNextTurn?: () => void }) {
  const t = useTheme();
  const year = -3900 + (turn - 1) * 40;
  const yearLabel = year < 0 ? `${Math.abs(year)} BC` : `${year} AD`;

  return (
    <div
      data-play-ui="true"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: 52,
        zIndex: 60,
        background: t.paper,
        borderBottom: `2px solid ${t.border}`,
        boxShadow: `0 2px 12px rgba(0,0,0,0.5), inset 0 -1px 0 ${t.borderInner}`,
        display: "flex",
        alignItems: "center",
        pointerEvents: "auto",
      }}
    >
      {/* Left: Yields */}
      <div style={{ display: "flex", alignItems: "center", flex: 1 }}>
        <YieldChip icon={<IconScience size={14} />} value="+14.6" color={t.science} label="Science" />
        <YieldChip icon={<IconCulture size={14} />} value="+6.4" color={t.culture} label="Culture" />
        <YieldChip icon={<IconFaith size={14} />} value="1.6" color={t.faith} label="Faith" />
        <YieldChip icon={<IconGold size={14} />} value="292/+7" color={t.gold} label="Gold" />
        <YieldChip icon={<IconStrategic size={14} />} value="2/+1" color={t.ink} label="Strategic Resources" />
      </div>

      {/* Center: Envoys + Flags */}
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "0 16px",
        borderLeft: `1px solid ${t.borderInner}`,
        borderRight: `1px solid ${t.borderInner}`,
      }}>
        <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: t.inkSoft }}>
          <IconEnvoy size={14} color={t.inkSoft} /> 1/1
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: t.inkSoft }}>
          <IconFlag size={14} color={t.inkSoft} /> 2
        </span>
      </div>

      {/* Right: Turn + Controls */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 12px", flex: 1, justifyContent: "flex-end" }}>
        <span style={{ fontFamily: t.fontHead, fontSize: 11, color: t.inkSoft, letterSpacing: "0.1em" }}>
          TURN {turn} · {yearLabel}
        </span>
        <Btn title="Next Turn" onClick={onNextTurn} style={{ width: 36, height: 36, background: t.accent }}>
          <IconNextTurn size={18} color={t.paper} />
        </Btn>
        <Btn title="Settings">
          <IconCog size={14} color={t.inkSoft} />
        </Btn>
        <Btn title="Menu">
          <IconMenu size={14} color={t.inkSoft} />
        </Btn>
      </div>
    </div>
  );
}

// ─── ActionBar ────────────────────────────────────────────────────────────────

function ActionBar() {
  const t = useTheme();
  const router = useRouter();
  const actions = [
    { icon: <IconCivicsTree size={16} color={t.ink} />, label: "Civics", onClick: () => router.push("/play/civics") },
    { icon: <IconTechTree size={16} color={t.ink} />, label: "Tech", onClick: () => router.push("/play/tech") },
    { icon: <IconGovernment size={16} color={t.ink} />, label: "Government", onClick: () => {} },
    { icon: <IconGreatPeople size={16} color={t.ink} />, label: "Great People", onClick: () => {} },
    { icon: <IconReports size={16} color={t.ink} />, label: "Reports", onClick: () => {} },
  ];

  return (
    <div
      data-play-ui="true"
      style={{
        position: "fixed",
        top: 52,
        left: 0,
        zIndex: 59,
        display: "flex",
        flexDirection: "column",
        gap: 2,
        padding: 6,
        background: t.paper,
        borderRight: `2px solid ${t.border}`,
        borderBottom: `2px solid ${t.border}`,
        borderBottomRightRadius: 6,
        boxShadow: `2px 2px 12px rgba(0,0,0,0.4)`,
        pointerEvents: "auto",
      }}
    >
      {actions.map((a) => (
        <Btn key={a.label} title={a.label} onClick={a.onClick}>
          {a.icon}
        </Btn>
      ))}
    </div>
  );
}

// ─── WorldTracker ─────────────────────────────────────────────────────────────

function DotProgress({ filled, total, color }: { filled: number; total: number; color: string }) {
  const t = useTheme();
  return (
    <div style={{ display: "flex", gap: 3 }}>
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: i < filled ? color : t.paperEdge,
            border: `1px solid ${t.border}`,
          }}
        />
      ))}
    </div>
  );
}

function WorldTracker() {
  const t = useTheme();
  const trackers = [
    { label: "Construction", turns: 3, filled: 3, total: 5, color: t.production },
    { label: "Political Philosophy", turns: 3, filled: 4, total: 6, color: t.culture },
  ];

  return (
    <Panel
      data-play-ui="true"
      style={{
        position: "fixed",
        top: 52 + 5 * 34 + 12 + 8,
        left: 0,
        zIndex: 57,
        width: 196,
        pointerEvents: "auto",
      }}
    >
      <div style={{ padding: "6px 8px 2px" }}>
        <div style={{
          fontFamily: t.fontHead,
          fontSize: 10,
          letterSpacing: "0.1em",
          color: t.inkSoft,
          textTransform: "uppercase",
          textAlign: "center",
        }}>
          World Tracker
        </div>
        <OrnamentRow />
      </div>
      {trackers.map((tr) => (
        <div key={tr.label} style={{ padding: "4px 8px", borderTop: `1px solid ${t.borderInner}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: t.ink, fontFamily: t.fontBody }}>{tr.label}</span>
            <span style={{ fontSize: 10, color: t.inkSoft }}>{tr.turns}T</span>
          </div>
          <DotProgress filled={tr.filled} total={tr.total} color={tr.color} />
        </div>
      ))}
    </Panel>
  );
}

// ─── CivMinimap ───────────────────────────────────────────────────────────────

function CivMinimap() {
  const t = useTheme();
  return (
    <Panel
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        zIndex: 57,
        width: 196,
        pointerEvents: "auto",
      }}
    >
      {/* Mini toolbar */}
      <div style={{
        display: "flex",
        gap: 2,
        padding: "4px 6px",
        borderBottom: `1px solid ${t.borderInner}`,
      }}>
        <Btn title="World View" style={{ width: 24, height: 24 }}>
          <IconWorld size={12} color={t.inkSoft} />
        </Btn>
        <Btn title="Flags" style={{ width: 24, height: 24 }}>
          <IconFlag size={12} color={t.inkSoft} />
        </Btn>
        <Btn title="Religion" style={{ width: 24, height: 24 }}>
          <IconReligion size={12} color={t.inkSoft} />
        </Btn>
      </div>

      {/* SVG Map */}
      <svg
        width={192}
        height={120}
        viewBox="0 0 192 120"
        style={{ display: "block" }}
      >
        {/* Sea background */}
        <rect width={192} height={120} fill="#2a4a6a" />
        {/* Land masses */}
        <ellipse cx="96" cy="60" rx="70" ry="40" fill="#3a5a2a" />
        <ellipse cx="30" cy="90" rx="20" ry="15" fill="#3a5a2a" />
        <ellipse cx="160" cy="30" rx="22" ry="14" fill="#3a5a2a" />
        {/* Mountain highlights */}
        <ellipse cx="80" cy="50" rx="15" ry="10" fill="#5a7a4a" />
        <ellipse cx="110" cy="65" rx="12" ry="8" fill="#5a7a4a" />
        {/* City marker */}
        <circle cx="90" cy="58" r="5" fill={t.accent} stroke={t.paper} strokeWidth="1.5" />
        <circle cx="90" cy="58" r="2" fill={t.paper} />
      </svg>
    </Panel>
  );
}

// ─── CityPanel ────────────────────────────────────────────────────────────────

function CityPanel({
  onOpenLeft,
  onOpenRight,
}: {
  onOpenLeft: () => void;
  onOpenRight: () => void;
}) {
  const t = useTheme();
  const tabIcons = [
    <IconBuildings key="b" size={14} color={t.inkSoft} />,
    <IconCitizen key="c" size={14} color={t.inkSoft} />,
    <IconFood key="f" size={14} color={t.inkSoft} />,
    <IconHousing key="h" size={14} color={t.inkSoft} />,
    <IconAmenities key="a" size={14} color={t.inkSoft} />,
    <IconReligion key="r" size={14} color={t.inkSoft} />,
  ];

  return (
    <Panel
      style={{
        position: "fixed",
        bottom: 0,
        right: 180,
        zIndex: 57,
        width: 320,
        pointerEvents: "auto",
      }}
    >
      {/* Tab strip */}
      <div style={{
        display: "flex",
        borderBottom: `1px solid ${t.border}`,
      }}>
        {tabIcons.map((icon, i) => (
          <button
            key={i}
            style={{
              flex: 1,
              height: 28,
              background: i === 0 ? t.paperDark : t.paper,
              border: "none",
              borderRight: i < 5 ? `1px solid ${t.borderInner}` : "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {icon}
          </button>
        ))}
      </div>

      {/* Yields strip */}
      <div style={{
        display: "flex",
        borderBottom: `1px solid ${t.borderInner}`,
        background: t.paperDark,
      }}>
        {[
          { icon: <IconScience size={12} />, color: t.science, val: "8.6" },
          { icon: <IconCulture size={12} />, color: t.culture, val: "3.2" },
          { icon: <IconFaith size={12} />, color: t.faith, val: "0.8" },
          { icon: <IconGold size={12} />, color: t.gold, val: "+4" },
          { icon: <IconStrategic size={12} />, color: t.ink, val: "1" },
          { icon: <IconReligion size={12} />, color: t.faith, val: "0" },
        ].map((y, i) => (
          <div key={i} style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "2px 0",
            borderRight: i < 5 ? `1px solid ${t.borderInner}` : "none",
          }}>
            <span style={{ color: y.color }}>{y.icon}</span>
            <span style={{ fontSize: 9, color: t.ink, fontFamily: t.fontHead }}>{y.val}</span>
          </div>
        ))}
      </div>

      {/* City name banner */}
      <div style={{
        textAlign: "center",
        padding: "4px 0 2px",
        borderBottom: `1px solid ${t.borderInner}`,
      }}>
        <button
          onClick={onOpenLeft}
          style={{
            fontFamily: t.fontHead,
            fontSize: 14,
            letterSpacing: "0.2em",
            color: t.accent,
            background: "none",
            border: "none",
            cursor: "pointer",
            textTransform: "uppercase",
          }}
        >
          MYCENAE
        </button>
      </div>

      {/* Content row */}
      <div style={{ display: "flex", gap: 4, padding: "6px 8px" }}>
        {/* Emblem */}
        <div style={{
          width: 48,
          height: 48,
          borderRadius: "50%",
          background: t.accent,
          border: `2px solid ${t.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}>
          <span style={{ fontSize: 22, color: t.paper, fontFamily: t.fontHead }}>Ω</span>
        </div>

        {/* Stats grid */}
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 8px" }}>
          {[
            { icon: <IconBuildings size={10} color={t.inkSoft} />, label: "Buildings", val: "1" },
            { icon: <IconReligion size={10} color={t.inkSoft} />, label: "Religious Citizens", val: "0" },
            { icon: <IconAmenities size={10} color={t.inkSoft} />, label: "Amenities", val: "0" },
            { icon: <IconHousing size={10} color={t.inkSoft} />, label: "Housing", val: "3/7" },
          ].map((s) => (
            <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 3 }}>
              {s.icon}
              <span style={{ fontSize: 10, color: t.inkSoft }}>{s.label}:</span>
              <span style={{ fontSize: 10, fontWeight: 600, color: t.ink }}>{s.val}</span>
            </div>
          ))}
        </div>

        {/* Production panel */}
        <div style={{
          width: 72,
          border: `1px solid ${t.borderInner}`,
          borderRadius: 3,
          padding: 4,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 2,
          flexShrink: 0,
        }}>
          <IconProduction size={20} color={t.production} />
          <div style={{ fontSize: 9, color: t.ink, textAlign: "center", fontFamily: t.fontBody }}>Builder</div>
          <div style={{ fontSize: 9, color: t.inkSoft }}>2→3T</div>
          <button
            onClick={onOpenRight}
            style={{
              fontSize: 8,
              color: t.paper,
              background: t.production,
              border: "none",
              borderRadius: 2,
              padding: "1px 4px",
              cursor: "pointer",
              fontFamily: t.fontHead,
            }}
          >
            Change
          </button>
        </div>
      </div>

      {/* Bottom ribbons */}
      <div style={{ display: "flex", borderTop: `1px solid ${t.borderInner}` }}>
        <div style={{
          flex: 1,
          textAlign: "center",
          padding: "3px 4px",
          fontSize: 10,
          color: t.food,
          fontFamily: t.fontBody,
          borderRight: `1px solid ${t.borderInner}`,
          background: "rgba(74,122,58,0.08)",
        }}>
          2 Turns until Growth
        </div>
        <div style={{
          flex: 1,
          textAlign: "center",
          padding: "3px 4px",
          fontSize: 10,
          color: t.production,
          fontFamily: t.fontBody,
          background: "rgba(160,74,46,0.08)",
        }}>
          17 Turns until Complete
        </div>
      </div>
    </Panel>
  );
}

// ─── ProductionGear ───────────────────────────────────────────────────────────

function ProductionGear({ onClick }: { onClick: () => void }) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  return (
    <div
      data-play-ui="true"
      style={{
        position: "fixed",
        bottom: 12,
        right: 12,
        zIndex: 57,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 4,
        pointerEvents: "auto",
      }}
    >
      <div style={{
        fontFamily: t.fontHead,
        fontSize: 9,
        letterSpacing: "0.12em",
        color: t.inkSoft,
        textShadow: "0 1px 3px rgba(0,0,0,0.6)",
        textTransform: "uppercase",
      }}>
        Choose Production
      </div>
      <button
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          width: 100,
          height: 100,
          borderRadius: "50%",
          background: hovered ? t.paperDark : t.paper,
          border: `3px solid ${t.border}`,
          boxShadow: `0 0 0 2px ${t.borderInner}, 0 4px 16px rgba(0,0,0,0.5)`,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "background 0.15s, transform 0.15s",
          transform: hovered ? "scale(1.05)" : "scale(1)",
        }}
      >
        <svg width="60" height="60" viewBox="0 0 60 60" fill="none">
          <circle cx="30" cy="30" r="10" fill={t.production} />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, i) => (
            <rect
              key={i}
              x="28" y="4" width="4" height="10"
              rx="2"
              fill={t.production}
              transform={`rotate(${deg} 30 30)`}
            />
          ))}
        </svg>
      </button>
    </div>
  );
}

// ─── Notifications ────────────────────────────────────────────────────────────

function Notifications() {
  const t = useTheme();
  const notes = [
    { icon: <IconBell size={16} color={t.paper} />, bg: t.accent },
    { icon: <IconReligion size={16} color={t.paper} />, bg: t.faith },
    { icon: <IconDiplomacy size={16} color={t.paper} />, bg: t.inkSoft },
  ];
  return (
    <div
      data-play-ui="true"
      style={{
        position: "fixed",
        right: 8,
        top: "50%",
        transform: "translateY(-50%)",
        zIndex: 57,
        display: "flex",
        flexDirection: "column",
        gap: 6,
        pointerEvents: "auto",
      }}
    >
      {notes.map((n, i) => (
        <button
          key={i}
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: n.bg,
            border: `2px solid ${t.border}`,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
          }}
        >
          {n.icon}
        </button>
      ))}
    </div>
  );
}

// ─── ScoreCluster ─────────────────────────────────────────────────────────────

function ScoreCluster() {
  const t = useTheme();
  return (
    <div
      data-play-ui="true"
      style={{
        position: "fixed",
        top: 52,
        right: 0,
        zIndex: 58,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: 4,
        padding: 6,
        pointerEvents: "auto",
      }}
    >
      {/* Era badge */}
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
      }}>
        <div style={{
          width: 44,
          height: 44,
          borderRadius: "50%",
          background: t.paper,
          border: `2px solid ${t.border}`,
          boxShadow: `0 2px 8px rgba(0,0,0,0.4)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}>
          <IconEra size={16} color={t.inkSoft} />
          <span style={{ fontSize: 10, fontFamily: t.fontHead, color: t.ink, marginTop: 1 }}>6</span>
        </div>
      </div>

      {/* Small buttons row */}
      <div style={{ display: "flex", gap: 2 }}>
        <Btn title="Espionage">
          <IconScroll size={12} color={t.inkSoft} />
        </Btn>
        <Btn title="Diplomacy">
          <IconDiplomacy size={12} color={t.inkSoft} />
        </Btn>
        <Btn title="Help">
          <IconHelp size={12} color={t.inkSoft} />
        </Btn>
      </div>

      {/* Leader portrait */}
      <div style={{
        width: 52,
        height: 64,
        background: t.paperDark,
        border: `2px solid ${t.border}`,
        borderRadius: 4,
        overflow: "hidden",
        boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}>
        <svg width="40" height="56" viewBox="0 0 40 56" fill="none">
          {/* Bust silhouette */}
          <ellipse cx="20" cy="18" rx="10" ry="12" fill={t.inkSoft} />
          <path d="M5 56 Q5 34 20 30 Q35 34 35 56Z" fill={t.inkSoft} />
          {/* Simple crown */}
          <path d="M10 12 L12 6 L16 10 L20 4 L24 10 L28 6 L30 12Z" fill={t.gold} />
        </svg>
      </div>
    </div>
  );
}

// ─── CityDetailsSidebar ───────────────────────────────────────────────────────

function CollapsibleSection({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ borderBottom: `1px solid ${t.borderInner}` }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "6px 10px",
          background: t.paperDark,
          border: "none",
          cursor: "pointer",
          fontFamily: t.fontHead,
          fontSize: 10,
          letterSpacing: "0.1em",
          color: t.inkSoft,
          textTransform: "uppercase",
        }}
      >
        {title}
        <span style={{ fontSize: 14, color: t.inkSoft }}>{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div style={{ padding: "6px 10px" }}>
          {children}
        </div>
      )}
    </div>
  );
}

function CityDetailsSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  return (
    <div
      data-play-ui="true"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        bottom: 0,
        width: 292,
        zIndex: 70,
        transform: open ? "translateX(0)" : "translateX(-100%)",
        transition: "transform 0.25s ease",
        background: t.paper,
        borderRight: `2px solid ${t.border}`,
        boxShadow: "4px 0 20px rgba(0,0,0,0.5)",
        display: "flex",
        flexDirection: "column",
        overflowY: "auto",
        pointerEvents: "auto",
      }}
    >
      {/* Header */}
      <div style={{
        padding: "10px 12px",
        borderBottom: `2px solid ${t.border}`,
        background: t.paperDark,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <div style={{ fontFamily: t.fontHead, fontSize: 13, letterSpacing: "0.15em", color: t.ink }}>
          MYCENAE — CITY DETAILS
        </div>
        <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: t.inkSoft }}>
          ×
        </button>
      </div>

      {/* Sections */}
      <CollapsibleSection title="Citizen Growth">
        <div style={{ fontSize: 11, color: t.ink, fontFamily: t.fontBody }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span>Food per turn</span><span style={{ fontWeight: 600 }}>+3.2</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span>Food needed</span><span style={{ fontWeight: 600 }}>12</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
            <span>Population</span><span style={{ fontWeight: 600 }}>3</span>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: t.paperEdge, overflow: "hidden" }}>
            <div style={{ width: "45%", height: "100%", background: t.food, borderRadius: 3 }} />
          </div>
          <div style={{ fontSize: 10, color: t.inkSoft, marginTop: 2 }}>Amenity: Normal</div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Housing">
        <div style={{ fontSize: 11, color: t.ink, fontFamily: t.fontBody }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span>Housing</span><span style={{ fontWeight: 600 }}>3 / 7</span>
          </div>
          <div style={{ fontSize: 10, color: t.inkSoft }}>City Center provides base housing</div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Production">
        <div style={{ fontSize: 11, color: t.ink, fontFamily: t.fontBody }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span>Current</span><span style={{ fontWeight: 600, color: t.production }}>Builder</span>
          </div>
          <div style={{ height: 6, borderRadius: 3, background: t.paperEdge, overflow: "hidden", marginBottom: 2 }}>
            <div style={{ width: "60%", height: "100%", background: t.production, borderRadius: 3 }} />
          </div>
          <div style={{ fontSize: 10, color: t.inkSoft }}>17 turns remaining</div>
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Gold & Faith" defaultOpen={false}>
        <div style={{ fontSize: 11, color: t.ink, fontFamily: t.fontBody }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ color: t.gold }}>Gold output</span><span style={{ fontWeight: 600 }}>+4/turn</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: t.faith }}>Faith output</span><span style={{ fontWeight: 600 }}>0.8/turn</span>
          </div>
        </div>
      </CollapsibleSection>
    </div>
  );
}

// ─── ProductionSidebar ────────────────────────────────────────────────────────

const PROD_ITEMS = {
  districts: [
    { name: "City Center", turns: "—" },
    { name: "Monument", turns: "8" },
    { name: "Granary", turns: "11" },
    { name: "Barracks", turns: "15" },
  ],
  units: [
    { name: "Scout", turns: "5" },
    { name: "Settler", turns: "16" },
    { name: "Builder", turns: "17" },
    { name: "Warrior", turns: "9" },
    { name: "Slinger", turns: "7" },
  ],
};

type ProdTab = "production" | "gold" | "faith";

function ProductionSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  const [tab, setTab] = useState<ProdTab>("production");
  const [selected, setSelected] = useState("Builder");

  return (
    <div
      data-play-ui="true"
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        width: 320,
        zIndex: 70,
        transform: open ? "translateX(0)" : "translateX(100%)",
        transition: "transform 0.25s ease",
        background: t.paper,
        borderLeft: `2px solid ${t.border}`,
        boxShadow: "-4px 0 20px rgba(0,0,0,0.5)",
        display: "flex",
        flexDirection: "column",
        pointerEvents: "auto",
      }}
    >
      {/* Header */}
      <div style={{
        borderBottom: `2px solid ${t.border}`,
        background: t.paperDark,
      }}>
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 12px",
        }}>
          <div style={{ fontFamily: t.fontHead, fontSize: 11, letterSpacing: "0.15em", color: t.ink }}>
            CHOOSE PRODUCTION
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: t.inkSoft }}>
            ×
          </button>
        </div>
        {/* Tabs */}
        <div style={{ display: "flex", borderTop: `1px solid ${t.borderInner}` }}>
          {(["production", "gold", "faith"] as ProdTab[]).map((tb) => (
            <button
              key={tb}
              onClick={() => setTab(tb)}
              style={{
                flex: 1,
                padding: "5px 4px",
                background: tab === tb ? t.paper : t.paperDark,
                border: "none",
                borderRight: tb !== "faith" ? `1px solid ${t.borderInner}` : "none",
                fontFamily: t.fontHead,
                fontSize: 9,
                letterSpacing: "0.08em",
                color: tab === tb ? t.ink : t.inkSoft,
                cursor: "pointer",
                textTransform: "capitalize",
              }}
            >
              {tb === "gold" ? "Purchase (Gold)" : tb === "faith" ? "Purchase (Faith)" : "Production"}
            </button>
          ))}
        </div>
      </div>

      {/* Selected feature card */}
      <div style={{
        margin: 8,
        padding: 10,
        border: `1px solid ${t.border}`,
        borderRadius: 4,
        background: t.paperDark,
        display: "flex",
        gap: 8,
        alignItems: "center",
        flexShrink: 0,
      }}>
        <div style={{
          width: 40,
          height: 40,
          borderRadius: "50%",
          background: t.production,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}>
          <IconProduction size={22} color={t.paper} />
        </div>
        <div>
          <div style={{ fontFamily: t.fontHead, fontSize: 12, color: t.ink, letterSpacing: "0.1em" }}>{selected}</div>
          <div style={{ fontSize: 10, color: t.inkSoft, marginTop: 2 }}>Worker unit — improves tiles</div>
        </div>
      </div>

      {/* Scrollable list */}
      <div style={{ flex: 1, overflowY: "auto" }}>
        {/* Districts */}
        <div style={{
          padding: "4px 10px",
          fontSize: 9,
          fontFamily: t.fontHead,
          letterSpacing: "0.1em",
          color: t.inkSoft,
          background: t.paperDark,
          borderBottom: `1px solid ${t.borderInner}`,
          textTransform: "uppercase",
        }}>
          Districts &amp; Buildings
        </div>
        {PROD_ITEMS.districts.map((item) => (
          <button
            key={item.name}
            onClick={() => setSelected(item.name)}
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "7px 12px",
              background: selected === item.name ? t.paperDark : "transparent",
              border: "none",
              borderBottom: `1px solid ${t.borderInner}`,
              cursor: "pointer",
            }}
          >
            <span style={{ fontSize: 12, color: t.ink, fontFamily: t.fontBody }}>{item.name}</span>
            <span style={{ fontSize: 10, color: t.inkSoft }}>{item.turns}T</span>
          </button>
        ))}

        {/* Units */}
        <div style={{
          padding: "4px 10px",
          fontSize: 9,
          fontFamily: t.fontHead,
          letterSpacing: "0.1em",
          color: t.inkSoft,
          background: t.paperDark,
          borderBottom: `1px solid ${t.borderInner}`,
          textTransform: "uppercase",
        }}>
          Units
        </div>
        {PROD_ITEMS.units.map((item) => (
          <button
            key={item.name}
            onClick={() => setSelected(item.name)}
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "7px 12px",
              background: selected === item.name ? t.paperDark : "transparent",
              border: "none",
              borderBottom: `1px solid ${t.borderInner}`,
              cursor: "pointer",
            }}
          >
            <span style={{ fontSize: 12, color: t.ink, fontFamily: t.fontBody }}>{item.name}</span>
            <span style={{ fontSize: 10, color: t.inkSoft }}>{item.turns}T</span>
          </button>
        ))}
      </div>

      {/* Confirm button */}
      <div style={{ padding: 10, borderTop: `1px solid ${t.border}`, flexShrink: 0 }}>
        <button
          style={{
            width: "100%",
            padding: "9px 0",
            background: t.accent,
            border: `1px solid ${t.border}`,
            borderRadius: 3,
            color: t.paper,
            fontFamily: t.fontHead,
            fontSize: 11,
            letterSpacing: "0.15em",
            cursor: "pointer",
            textTransform: "uppercase",
          }}
        >
          Produce {selected}
        </button>
      </div>
    </div>
  );
}

// ─── CivHUD ───────────────────────────────────────────────────────────────────

function CivHUD() {
  const [turn] = useState(110);
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);

  const showBackdrop = leftOpen || rightOpen;

  return (
    <ThemeCtx.Provider value={THEME}>
      {/* Root wrapper: pointer-events-none so engine receives events by default */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 50,
          pointerEvents: "none",
        }}
      >
        {/* Backdrop tint when sidebar open */}
        {showBackdrop && (
          <div
            data-play-ui="true"
            onClick={() => { setLeftOpen(false); setRightOpen(false); }}
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(0,0,0,0.45)",
              zIndex: 55,
              pointerEvents: "auto",
              cursor: "pointer",
            }}
          />
        )}

        {/* Each panel individually gets pointer-events-auto */}
        <TopBar turn={turn} />
        <ActionBar />
        <WorldTracker />
        <CivMinimap />
        <CityPanel onOpenLeft={() => setLeftOpen(true)} onOpenRight={() => setRightOpen(true)} />
        <ProductionGear onClick={() => setRightOpen(true)} />
        <Notifications />
        <ScoreCluster />

        {/* Slide-in sidebars (above backdrop) */}
        <div style={{ pointerEvents: "auto" }}>
          <CityDetailsSidebar open={leftOpen} onClose={() => setLeftOpen(false)} />
          <ProductionSidebar open={rightOpen} onClose={() => setRightOpen(false)} />
        </div>
      </div>
    </ThemeCtx.Provider>
  );
}

export { CivHUD };
