"use client";
import React, { createContext, useContext, useState, useMemo } from "react";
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

const ThemeCtx = createContext(THEME);
function useTheme() {
  return useContext(ThemeCtx);
}

// ─── Chip Icons ───────────────────────────────────────────────────────────────

function ChipUnit({ size = 12, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color}>
      <circle cx="8" cy="5" r="3" />
      <path d="M2 14 Q2 10 8 9 Q14 10 14 14Z" />
    </svg>
  );
}

function ChipBuilding({ size = 12, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color}>
      <rect x="2" y="6" width="6" height="8" />
      <rect x="10" y="9" width="4" height="5" />
      <rect x="3" y="3" width="4" height="3" />
    </svg>
  );
}

function ChipWonder({ size = 12, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color}>
      <polygon points="8,1 9.5,6 15,6 10.5,9.5 12,15 8,11.5 4,15 5.5,9.5 1,6 6.5,6" />
    </svg>
  );
}

function ChipDistrict({ size = 12, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color}>
      <polygon points="8,2 14,6 14,10 8,14 2,10 2,6" strokeWidth="0" />
    </svg>
  );
}

function ChipResource({ size = 12, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color}>
      <polygon points="8,1 15,8 8,15 1,8" />
    </svg>
  );
}

function ChipImprovement({ size = 12, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={color} strokeWidth="1.5">
      <rect x="2" y="6" width="12" height="8" />
      <path d="M4 6 L8 2 L12 6" />
    </svg>
  );
}

function ChipPolicy({ size = 12, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color}>
      <rect x="3" y="2" width="10" height="12" rx="1" />
      <line x1="5" y1="6" x2="11" y2="6" stroke="white" strokeWidth="1" />
      <line x1="5" y1="9" x2="11" y2="9" stroke="white" strokeWidth="1" />
    </svg>
  );
}

function ChipGovernment({ size = 12, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color}>
      <ellipse cx="8" cy="5" rx="6" ry="3" />
      <rect x="2" y="5" width="12" height="1" />
      <rect x="3" y="6" width="2" height="7" />
      <rect x="7" y="6" width="2" height="7" />
      <rect x="11" y="6" width="2" height="7" />
      <rect x="2" y="13" width="12" height="1" />
    </svg>
  );
}

// ─── Tech Medallion Icons ─────────────────────────────────────────────────────

function makeSimpleIcon(paths: React.ReactNode) {
  return function TechIcon({ size = 28, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill={color}>
        {paths}
      </svg>
    );
  };
}

const TechIconPottery = makeSimpleIcon(
  <>
    <path d="M10 28 Q8 20 8 16 Q8 8 16 6 Q24 8 24 16 Q24 20 22 28Z" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="8" y1="22" x2="24" y2="22" stroke="currentColor" strokeWidth="1.5" />
  </>,
);

const TechIconAnimalHusbandry = makeSimpleIcon(
  <path d="M6 20 Q6 12 12 10 Q20 8 24 14 Q28 20 24 24 Q20 28 14 26 Q8 24 6 20Z" fill="none" stroke="currentColor" strokeWidth="2" />,
);

const TechIconMining = makeSimpleIcon(
  <>
    <rect x="8" y="18" width="16" height="4" />
    <path d="M12 18 L10 8 L16 12 L22 8 L20 18" />
  </>,
);

const TechIconSailing = makeSimpleIcon(
  <>
    <path d="M16 4 L16 22" stroke="currentColor" strokeWidth="2" />
    <path d="M16 6 L28 18 L4 18Z" />
    <path d="M4 24 Q16 20 28 24" fill="none" stroke="currentColor" strokeWidth="2" />
  </>,
);

const TechIconAstrology = makeSimpleIcon(
  <>
    <circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="16" cy="16" r="4" />
    {[0, 60, 120, 180, 240, 300].map((deg, i) => (
      <line key={i} x1="16" y1="6" x2="16" y2="3" stroke="currentColor" strokeWidth="1.5" transform={`rotate(${deg} 16 16)`} />
    ))}
  </>,
);

const TechIconIrrigation = makeSimpleIcon(
  <>
    <path d="M4 24 Q8 18 12 22 Q16 26 20 18 Q24 12 28 16" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M4 18 Q8 12 12 16 Q16 20 20 12 Q24 6 28 10" fill="none" stroke="currentColor" strokeWidth="2" />
  </>,
);

const TechIconArchery = makeSimpleIcon(
  <>
    <line x1="6" y1="6" x2="26" y2="26" stroke="currentColor" strokeWidth="2" />
    <path d="M6 6 L10 6 L6 10Z" />
    <path d="M22 22 L26 22 L26 18Z" fill="currentColor" />
    <line x1="14" y1="12" x2="12" y2="10" stroke="currentColor" strokeWidth="1.5" />
    <line x1="18" y1="16" x2="16" y2="14" stroke="currentColor" strokeWidth="1.5" />
  </>,
);

const TechIconMasonry = makeSimpleIcon(
  <>
    <rect x="4" y="18" width="8" height="6" />
    <rect x="14" y="18" width="8" height="6" />
    <rect x="4" y="10" width="6" height="6" />
    <rect x="12" y="10" width="6" height="6" />
    <rect x="20" y="10" width="4" height="6" />
    <rect x="8" y="2" width="14" height="6" />
  </>,
);

const TechIconBronzeWorking = makeSimpleIcon(
  <>
    <polygon points="16,4 20,12 28,12 22,18 24,26 16,21 8,26 10,18 4,12 12,12" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <line x1="16" y1="4" x2="16" y2="28" stroke="currentColor" strokeWidth="1.5" />
  </>,
);

const TechIconWriting = makeSimpleIcon(
  <>
    <rect x="6" y="4" width="18" height="24" rx="1" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="10" y1="10" x2="22" y2="10" stroke="currentColor" strokeWidth="1.5" />
    <line x1="10" y1="15" x2="22" y2="15" stroke="currentColor" strokeWidth="1.5" />
    <line x1="10" y1="20" x2="18" y2="20" stroke="currentColor" strokeWidth="1.5" />
  </>,
);

const TechIconHorseback = makeSimpleIcon(
  <path d="M6 24 Q8 16 14 12 Q18 8 20 6 Q24 8 26 12 Q28 18 24 22 Q20 26 14 26 Q10 26 6 24Z" fill="none" stroke="currentColor" strokeWidth="2" />,
);

const TechIconIronWorking = makeSimpleIcon(
  <>
    <rect x="14" y="4" width="4" height="16" />
    <rect x="8" y="14" width="16" height="4" />
    <circle cx="16" cy="24" r="3" />
  </>,
);

const TechIconCurrency = makeSimpleIcon(
  <>
    <circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" strokeWidth="2" />
    <text x="16" y="21" textAnchor="middle" fontSize="12" fontWeight="bold">$</text>
  </>,
);

const TechIconConstruction = makeSimpleIcon(
  <>
    <polygon points="16,4 28,28 4,28" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="16" y1="12" x2="16" y2="22" stroke="currentColor" strokeWidth="1.5" />
    <line x1="11" y1="22" x2="21" y2="22" stroke="currentColor" strokeWidth="1.5" />
  </>,
);

const TechIconEngineering = makeSimpleIcon(
  <>
    <circle cx="16" cy="16" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, i) => (
      <rect key={i} x="15" y="4" width="2" height="4" transform={`rotate(${deg} 16 16)`} />
    ))}
  </>,
);

const TechIconMathematics = makeSimpleIcon(
  <>
    <text x="8" y="20" fontSize="14" fontWeight="bold">∑</text>
    <line x1="6" y1="6" x2="26" y2="26" stroke="currentColor" strokeWidth="1" />
  </>,
);

const TechIconShipBuilding = makeSimpleIcon(
  <>
    <path d="M4 20 L28 20 L24 28 L8 28Z" />
    <line x1="16" y1="4" x2="16" y2="20" stroke="currentColor" strokeWidth="2" />
    <path d="M16 5 L26 15 L6 15Z" />
  </>,
);

const TechIconMilitaryTactics = makeSimpleIcon(
  <>
    <polygon points="16,3 20,11 28,11 22,16 24,24 16,19 8,24 10,16 4,11 12,11" />
  </>,
);

const TechIconEducation = makeSimpleIcon(
  <>
    <path d="M6 28 L6 14 Q16 8 26 14 L26 28" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="6" y1="14" x2="26" y2="14" stroke="currentColor" strokeWidth="1.5" />
    <path d="M4 12 L16 6 L28 12 L16 14Z" />
  </>,
);

const TechIconCastles = makeSimpleIcon(
  <>
    <rect x="4" y="14" width="24" height="14" />
    <rect x="4" y="8" width="4" height="6" />
    <rect x="12" y="8" width="4" height="6" />
    <rect x="20" y="8" width="4" height="6" />
    <rect x="12" y="4" width="8" height="4" />
  </>,
);

const TechIconDivinityRight = makeSimpleIcon(
  <>
    <path d="M16 4 L16 28" stroke="currentColor" strokeWidth="2" />
    <path d="M8 12 L24 12" stroke="currentColor" strokeWidth="2" />
    <circle cx="16" cy="6" r="3" />
  </>,
);

const TechIconMillitary = makeSimpleIcon(
  <>
    <path d="M16 4 L20 20 L16 16 L12 20Z" />
    <path d="M16 4 L28 24 L4 24Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </>,
);

const TechIconSteelWorking = makeSimpleIcon(
  <>
    <rect x="10" y="4" width="12" height="6" />
    <path d="M10 10 L6 28 L26 28 L22 10Z" />
    <line x1="10" y1="19" x2="22" y2="19" stroke="white" strokeWidth="1" />
  </>,
);

const TechIconGunpowder = makeSimpleIcon(
  <>
    <rect x="6" y="16" width="20" height="6" rx="3" />
    <circle cx="24" cy="10" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="24" y1="5" x2="24" y2="2" stroke="currentColor" strokeWidth="2" />
  </>,
);

const TechIconPrinting = makeSimpleIcon(
  <>
    <rect x="4" y="6" width="24" height="18" rx="1" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="8" y1="12" x2="24" y2="12" stroke="currentColor" strokeWidth="1.5" />
    <line x1="8" y1="16" x2="24" y2="16" stroke="currentColor" strokeWidth="1.5" />
    <line x1="8" y1="20" x2="18" y2="20" stroke="currentColor" strokeWidth="1.5" />
    <rect x="4" y="4" width="24" height="4" />
  </>,
);

// ─── Civic Icons ──────────────────────────────────────────────────────────────

const CivicIconCraftsmanship = makeSimpleIcon(
  <>
    <circle cx="16" cy="16" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
    {[0, 60, 120, 180, 240, 300].map((deg, i) => (
      <rect key={i} x="15" y="5" width="2" height="5" transform={`rotate(${deg} 16 16)`} />
    ))}
  </>,
);

const CivicIconForeignTrade = makeSimpleIcon(
  <>
    <path d="M4 20 L14 8 L22 14 L28 6" fill="none" stroke="currentColor" strokeWidth="2" />
    <circle cx="14" cy="8" r="2" />
    <circle cx="22" cy="14" r="2" />
  </>,
);

const CivicIconCodeOfLaws = makeSimpleIcon(
  <>
    <rect x="8" y="4" width="16" height="24" rx="1" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="12" y1="10" x2="20" y2="10" stroke="currentColor" strokeWidth="1.5" />
    <line x1="12" y1="15" x2="20" y2="15" stroke="currentColor" strokeWidth="1.5" />
    <line x1="12" y1="20" x2="18" y2="20" stroke="currentColor" strokeWidth="1.5" />
  </>,
);

const CivicIconEarlyEmpire = makeSimpleIcon(
  <>
    <circle cx="16" cy="14" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M8 14 Q16 26 24 14" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="16" y1="6" x2="16" y2="2" stroke="currentColor" strokeWidth="2" />
  </>,
);

const CivicIconMysticism = makeSimpleIcon(
  <>
    <polygon points="16,4 18,13 27,13 20,18 22,27 16,22 10,27 12,18 5,13 14,13" />
  </>,
);

const CivicIconStateWorkforce = makeSimpleIcon(
  <>
    <circle cx="16" cy="10" r="4" />
    <path d="M8 26 Q8 18 16 16 Q24 18 24 26" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="4" y1="26" x2="28" y2="26" stroke="currentColor" strokeWidth="2" />
  </>,
);

const CivicIconPoliticalPhilosophy = makeSimpleIcon(
  <>
    <ellipse cx="16" cy="8" rx="10" ry="5" fill="none" stroke="currentColor" strokeWidth="2" />
    <rect x="14" y="8" width="4" height="18" />
    <rect x="8" y="24" width="16" height="3" />
  </>,
);

const CivicIconGames = makeSimpleIcon(
  <>
    <circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
    <circle cx="16" cy="16" r="3" />
    <line x1="16" y1="6" x2="16" y2="26" stroke="currentColor" strokeWidth="1" />
    <line x1="6" y1="16" x2="26" y2="16" stroke="currentColor" strokeWidth="1" />
  </>,
);

const CivicIconRecording = makeSimpleIcon(
  <>
    <rect x="8" y="6" width="16" height="20" rx="1" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="12" y1="12" x2="20" y2="12" stroke="currentColor" strokeWidth="1.5" />
    <line x1="12" y1="16" x2="20" y2="16" stroke="currentColor" strokeWidth="1.5" />
    <line x1="12" y1="20" x2="16" y2="20" stroke="currentColor" strokeWidth="1.5" />
  </>,
);

const CivicIconMilitary = makeSimpleIcon(
  <>
    <path d="M16 4 Q24 8 26 16 Q24 24 16 28 Q8 24 6 16 Q8 8 16 4Z" fill="none" stroke="currentColor" strokeWidth="2" />
    <line x1="16" y1="10" x2="16" y2="22" stroke="currentColor" strokeWidth="2" />
    <line x1="11" y1="16" x2="21" y2="16" stroke="currentColor" strokeWidth="2" />
  </>,
);

const CivicIconDrama = makeSimpleIcon(
  <>
    <path d="M8 20 Q8 12 16 10 Q24 12 24 20" fill="none" stroke="currentColor" strokeWidth="2" />
    <circle cx="12" cy="14" r="2" />
    <circle cx="20" cy="14" r="2" />
    <path d="M10 22 Q16 28 22 22" fill="none" stroke="currentColor" strokeWidth="2" />
  </>,
);

const CivicIconGuildSystems = makeSimpleIcon(
  <>
    <polygon points="16,3 20,11 28,11 22,16 24,24 16,19 8,24 10,16 4,11 12,11" fill="none" stroke="currentColor" strokeWidth="2" />
    <circle cx="16" cy="14" r="4" />
  </>,
);

const CivicIconMedieval = makeSimpleIcon(
  <>
    <path d="M16 4 L20 20 L16 16 L12 20Z" />
    <line x1="6" y1="12" x2="26" y2="12" stroke="currentColor" strokeWidth="2" />
    <rect x="12" y="12" width="8" height="16" />
  </>,
);

const CivicIconCivicRepublicanism = makeSimpleIcon(
  <>
    <ellipse cx="16" cy="8" rx="8" ry="4" />
    <rect x="8" y="8" width="16" height="2" />
    <rect x="9" y="10" width="2" height="16" />
    <rect x="13" y="10" width="2" height="16" />
    <rect x="17" y="10" width="2" height="16" />
    <rect x="21" y="10" width="2" height="16" />
    <rect x="8" y="26" width="16" height="2" />
  </>,
);

// ─── Tree Data ────────────────────────────────────────────────────────────────

const COL_W = 280;
const ROW_H = 92;
const COL_X0 = 50;
const ROW_Y0 = 20;

function xy(col: number, row: number) {
  return { x: COL_X0 + col * COL_W, y: ROW_Y0 + row * ROW_H };
}

type NodeStatus = "researched" | "available" | "locked" | "boosted";

interface TreeNode {
  id: string;
  name: string;
  era: string;
  cost: number;
  status: NodeStatus;
  Icon: React.ComponentType<{ size?: number; color?: string }>;
  unlocks: Array<{ chip: React.ComponentType<{ size?: number; color?: string }>; label: string; color: string }>;
  boost?: string;
  x: number;
  y: number;
}

interface TreeEdge {
  from: string;
  to: string;
}

const T = THEME;

const TECH_NODES: TreeNode[] = [
  // Ancient Era (col 0)
  { id: "pottery", name: "Pottery", era: "Ancient", cost: 25, status: "researched", Icon: TechIconPottery, unlocks: [{ chip: ChipBuilding, label: "Granary", color: T.production }], boost: "Clear a marsh", ...xy(0, 0) },
  { id: "animalHusbandry", name: "Animal Husbandry", era: "Ancient", cost: 25, status: "researched", Icon: TechIconAnimalHusbandry, unlocks: [{ chip: ChipImprovement, label: "Pasture", color: T.food }], boost: "Find a herd", ...xy(0, 1) },
  { id: "mining", name: "Mining", era: "Ancient", cost: 25, status: "researched", Icon: TechIconMining, unlocks: [{ chip: ChipImprovement, label: "Mine", color: T.gold }], boost: "Bonus resource adjacent", ...xy(0, 2) },

  // Ancient Era (col 1)
  { id: "sailing", name: "Sailing", era: "Ancient", cost: 50, status: "researched", Icon: TechIconSailing, unlocks: [{ chip: ChipUnit, label: "Galley", color: T.production }], boost: "Found on a coast", ...xy(1, 0) },
  { id: "astrology", name: "Astrology", era: "Ancient", cost: 50, status: "researched", Icon: TechIconAstrology, unlocks: [{ chip: ChipDistrict, label: "Holy Site", color: T.faith }], boost: "Find a natural wonder", ...xy(1, 1) },
  { id: "irrigation", name: "Irrigation", era: "Ancient", cost: 50, status: "available", Icon: TechIconIrrigation, unlocks: [{ chip: ChipImprovement, label: "Farm", color: T.food }], boost: "Farm on a river", ...xy(1, 2) },
  { id: "archery", name: "Archery", era: "Ancient", cost: 50, status: "available", Icon: TechIconArchery, unlocks: [{ chip: ChipUnit, label: "Archer", color: T.production }], boost: "Kill a unit", ...xy(1, 3) },
  { id: "masonry", name: "Masonry", era: "Ancient", cost: 80, status: "available", Icon: TechIconMasonry, unlocks: [{ chip: ChipBuilding, label: "Walls", color: T.production }, { chip: ChipWonder, label: "Stonehenge", color: T.gold }], boost: "Build a Quarry", ...xy(1, 4) },

  // Classical Era (col 2)
  { id: "bronzeWorking", name: "Bronze Working", era: "Classical", cost: 80, status: "boosted", Icon: TechIconBronzeWorking, unlocks: [{ chip: ChipUnit, label: "Spearman", color: T.production }], boost: "Kill 3 barbarians", ...xy(2, 1) },
  { id: "writing", name: "Writing", era: "Classical", cost: 110, status: "available", Icon: TechIconWriting, unlocks: [{ chip: ChipDistrict, label: "Campus", color: T.science }], boost: "Trade with major civ", ...xy(2, 2) },
  { id: "horsebackRiding", name: "Horseback Riding", era: "Classical", cost: 110, status: "locked", Icon: TechIconHorseback, unlocks: [{ chip: ChipUnit, label: "Horseman", color: T.production }], boost: "Build a Pasture", ...xy(2, 3) },

  // Classical Era (col 3)
  { id: "ironWorking", name: "Iron Working", era: "Classical", cost: 120, status: "locked", Icon: TechIconIronWorking, unlocks: [{ chip: ChipUnit, label: "Swordsman", color: T.production }], boost: "Build a Mine", ...xy(3, 1) },
  { id: "currency", name: "Currency", era: "Classical", cost: 120, status: "locked", Icon: TechIconCurrency, unlocks: [{ chip: ChipBuilding, label: "Market", color: T.gold }], boost: "Find a Natural Wonder", ...xy(3, 2) },
  { id: "construction", name: "Construction", era: "Classical", cost: 200, status: "locked", Icon: TechIconConstruction, unlocks: [{ chip: ChipBuilding, label: "Colosseum", color: T.production }], boost: "Own 2 Quarries", ...xy(3, 3) },

  // Medieval Era (col 4)
  { id: "engineering", name: "Engineering", era: "Medieval", cost: 200, status: "locked", Icon: TechIconEngineering, unlocks: [{ chip: ChipBuilding, label: "Aqueduct", color: T.food }], boost: "Build 2 Mines", ...xy(4, 2) },
  { id: "mathematics", name: "Mathematics", era: "Medieval", cost: 200, status: "locked", Icon: TechIconMathematics, unlocks: [{ chip: ChipUnit, label: "Catapult", color: T.production }], boost: "Own a Trader", ...xy(4, 3) },
  { id: "shipBuilding", name: "Shipbuilding", era: "Medieval", cost: 200, status: "locked", Icon: TechIconShipBuilding, unlocks: [{ chip: ChipUnit, label: "Quadrireme", color: T.production }], boost: "Own a Galley", ...xy(4, 0) },
  { id: "militaryTactics", name: "Military Tactics", era: "Medieval", cost: 240, status: "locked", Icon: TechIconMilitaryTactics, unlocks: [{ chip: ChipUnit, label: "Pikeman", color: T.production }], boost: "Kill 3 units", ...xy(4, 4) },

  // Renaissance Era (col 5)
  { id: "education", name: "Education", era: "Renaissance", cost: 290, status: "locked", Icon: TechIconEducation, unlocks: [{ chip: ChipBuilding, label: "University", color: T.science }], boost: "Enter the Renaissance Era", ...xy(5, 2) },
  { id: "castles", name: "Castles", era: "Renaissance", cost: 290, status: "locked", Icon: TechIconCastles, unlocks: [{ chip: ChipBuilding, label: "Castle", color: T.production }], boost: "Build 2 Walls", ...xy(5, 3) },
  { id: "steelWorking", name: "Steel Working", era: "Renaissance", cost: 290, status: "locked", Icon: TechIconSteelWorking, unlocks: [{ chip: ChipUnit, label: "Man-at-Arms", color: T.production }], boost: "Kill 4 units", ...xy(5, 4) },

  // Industrial Era (col 6)
  { id: "gunpowder", name: "Gunpowder", era: "Industrial", cost: 310, status: "locked", Icon: TechIconGunpowder, unlocks: [{ chip: ChipUnit, label: "Musketman", color: T.production }], boost: "Enter the Industrial Era", ...xy(6, 3) },
  { id: "printing", name: "Printing", era: "Industrial", cost: 310, status: "locked", Icon: TechIconPrinting, unlocks: [{ chip: ChipBuilding, label: "Printing Press", color: T.culture }], boost: "Research Education", ...xy(6, 2) },
];

const TECH_EDGES: TreeEdge[] = [
  { from: "pottery", to: "sailing" },
  { from: "pottery", to: "writing" },
  { from: "animalHusbandry", to: "horsebackRiding" },
  { from: "mining", to: "masonry" },
  { from: "mining", to: "bronzeWorking" },
  { from: "sailing", to: "shipBuilding" },
  { from: "archery", to: "horsebackRiding" },
  { from: "archery", to: "militaryTactics" },
  { from: "masonry", to: "construction" },
  { from: "bronzeWorking", to: "ironWorking" },
  { from: "writing", to: "currency" },
  { from: "writing", to: "education" },
  { from: "horsebackRiding", to: "construction" },
  { from: "ironWorking", to: "steelWorking" },
  { from: "currency", to: "mathematics" },
  { from: "construction", to: "engineering" },
  { from: "construction", to: "castles" },
  { from: "engineering", to: "education" },
  { from: "mathematics", to: "gunpowder" },
  { from: "castles", to: "steelWorking" },
  { from: "education", to: "printing" },
  { from: "gunpowder", to: "printing" },
];

const CIVIC_NODES: TreeNode[] = [
  // Ancient Era (col 0)
  { id: "craftsmanship", name: "Craftsmanship", era: "Ancient", cost: 40, status: "researched", Icon: CivicIconCraftsmanship, unlocks: [{ chip: ChipPolicy, label: "Ilkum", color: T.culture }], boost: "Build 3 Improvements", ...xy(0, 0) },
  { id: "foreignTrade", name: "Foreign Trade", era: "Ancient", cost: 40, status: "researched", Icon: CivicIconForeignTrade, unlocks: [{ chip: ChipPolicy, label: "Maritime Trade", color: T.gold }], boost: "Find a Natural Wonder", ...xy(0, 1) },
  { id: "codeOfLaws", name: "Code of Laws", era: "Ancient", cost: 20, status: "researched", Icon: CivicIconCodeOfLaws, unlocks: [{ chip: ChipPolicy, label: "Urban Planning", color: T.food }], boost: "Have a trading post", ...xy(0, 2) },

  // Ancient Era (col 1)
  { id: "earlyEmpire", name: "Early Empire", era: "Ancient", cost: 70, status: "researched", Icon: CivicIconEarlyEmpire, unlocks: [{ chip: ChipPolicy, label: "Colonization", color: T.food }], boost: "Reach a population of 6", ...xy(1, 0) },
  { id: "mysticism", name: "Mysticism", era: "Ancient", cost: 50, status: "researched", Icon: CivicIconMysticism, unlocks: [{ chip: ChipPolicy, label: "Scripture", color: T.faith }], boost: "Found a religion", ...xy(1, 2) },
  { id: "stateWorkforce", name: "State Workforce", era: "Ancient", cost: 70, status: "available", Icon: CivicIconStateWorkforce, unlocks: [{ chip: ChipPolicy, label: "Survey", color: T.production }], boost: "Build any district", ...xy(1, 3) },

  // Classical Era (col 2)
  { id: "politicalPhilosophy", name: "Political Philosophy", era: "Classical", cost: 110, status: "boosted", Icon: CivicIconPoliticalPhilosophy, unlocks: [{ chip: ChipGovernment, label: "Classical Republic", color: T.culture }], boost: "Meet 3 city-states", ...xy(2, 1) },
  { id: "gamesRecreation", name: "Games & Recreation", era: "Classical", cost: 110, status: "available", Icon: CivicIconGames, unlocks: [{ chip: ChipBuilding, label: "Arena", color: T.culture }], boost: "Build a Colosseum", ...xy(2, 2) },
  { id: "recordedHistory", name: "Recorded History", era: "Classical", cost: 110, status: "locked", Icon: CivicIconRecording, unlocks: [{ chip: ChipDistrict, label: "Theater Square", color: T.culture }], boost: "Build 2 Campuses", ...xy(2, 3) },

  // Classical Era (col 3)
  { id: "militaryTradition", name: "Military Tradition", era: "Classical", cost: 140, status: "locked", Icon: CivicIconMilitary, unlocks: [{ chip: ChipPolicy, label: "Discipline", color: T.production }], boost: "Declare a Formal War", ...xy(3, 0) },
  { id: "dramaPoetry", name: "Drama & Poetry", era: "Classical", cost: 140, status: "locked", Icon: CivicIconDrama, unlocks: [{ chip: ChipBuilding, label: "Amphitheater", color: T.culture }], boost: "Build a Theater Square", ...xy(3, 2) },
  { id: "theologyClassics", name: "Theology", era: "Classical", cost: 140, status: "locked", Icon: CivicIconMysticism, unlocks: [{ chip: ChipBuilding, label: "Temple", color: T.faith }], boost: "Build a Holy Site", ...xy(3, 3) },

  // Medieval Era (col 4)
  { id: "guildSystems", name: "Guild Systems", era: "Medieval", cost: 385, status: "locked", Icon: CivicIconGuildSystems, unlocks: [{ chip: ChipBuilding, label: "Market Guild", color: T.gold }], boost: "Build 3 Markets", ...xy(4, 1) },
  { id: "medievalFairs", name: "Medieval Fairs", era: "Medieval", cost: 385, status: "locked", Icon: CivicIconMedieval, unlocks: [{ chip: ChipPolicy, label: "Trade Confederation", color: T.gold }], boost: "Own 3 Traders", ...xy(4, 2) },
  { id: "theologyMedieval", name: "Reformed Church", era: "Medieval", cost: 385, status: "locked", Icon: CivicIconMysticism, unlocks: [{ chip: ChipPolicy, label: "Simultaneum", color: T.faith }], boost: "Build 3 Holy Sites", ...xy(4, 3) },

  // Renaissance Era (col 5)
  { id: "civicRepublicanism", name: "Republicanism", era: "Renaissance", cost: 540, status: "locked", Icon: CivicIconCivicRepublicanism, unlocks: [{ chip: ChipGovernment, label: "Republic", color: T.culture }], boost: "Enter Renaissance", ...xy(5, 1) },
  { id: "exploration", name: "Exploration", era: "Renaissance", cost: 400, status: "locked", Icon: CivicIconForeignTrade, unlocks: [{ chip: ChipPolicy, label: "Navigation Acts", color: T.gold }], boost: "Build a Harbor", ...xy(5, 2) },
];

const CIVIC_EDGES: TreeEdge[] = [
  { from: "codeOfLaws", to: "craftsmanship" },
  { from: "codeOfLaws", to: "foreignTrade" },
  { from: "codeOfLaws", to: "mysticism" },
  { from: "codeOfLaws", to: "stateWorkforce" },
  { from: "craftsmanship", to: "earlyEmpire" },
  { from: "foreignTrade", to: "earlyEmpire" },
  { from: "earlyEmpire", to: "politicalPhilosophy" },
  { from: "stateWorkforce", to: "gamesRecreation" },
  { from: "stateWorkforce", to: "recordedHistory" },
  { from: "politicalPhilosophy", to: "dramaPoetry" },
  { from: "gamesRecreation", to: "dramaPoetry" },
  { from: "recordedHistory", to: "dramaPoetry" },
  { from: "mysticism", to: "theologyClassics" },
  { from: "dramaPoetry", to: "medievalFairs" },
  { from: "dramaPoetry", to: "guildSystems" },
  { from: "theologyClassics", to: "theologyMedieval" },
  { from: "guildSystems", to: "civicRepublicanism" },
  { from: "medievalFairs", to: "exploration" },
];

// ─── Status Styles ────────────────────────────────────────────────────────────

function statusStyle(status: NodeStatus, t: typeof THEME) {
  switch (status) {
    case "researched":
      return {
        bg: t.paperDark,
        border: t.border,
        opacity: 0.85,
        medallionBg: t.inkSoft,
        medallionFg: t.paper,
      };
    case "available":
      return {
        bg: t.paper,
        border: t.border,
        opacity: 1,
        medallionBg: t.accent,
        medallionFg: t.paper,
      };
    case "boosted":
      return {
        bg: t.paper,
        border: t.science,
        opacity: 1,
        medallionBg: t.science,
        medallionFg: t.paper,
      };
    case "locked":
      return {
        bg: "#d4c49a",
        border: t.paperEdge,
        opacity: 0.7,
        medallionBg: t.paperEdge,
        medallionFg: t.inkSoft,
      };
  }
}

// ─── Edge Path ────────────────────────────────────────────────────────────────

function edgePath(
  from: TreeNode,
  to: TreeNode,
): string {
  const NODE_W = 220;
  const NODE_H = 70;
  const x1 = from.x + NODE_W;
  const y1 = from.y + NODE_H / 2;
  const x2 = to.x;
  const y2 = to.y + NODE_H / 2;
  const midX = (x1 + x2) / 2;
  return `M${x1},${y1} C${midX},${y1} ${midX},${y2} ${x2},${y2}`;
}

// ─── TreeNodeCard ─────────────────────────────────────────────────────────────

function TreeNodeCard({
  node,
  focused,
  onClick,
}: {
  node: TreeNode;
  focused: boolean;
  onClick: () => void;
}) {
  const t = useTheme();
  const ss = statusStyle(node.status, t);
  const NODE_W = 220;
  const NODE_H = 70;

  return (
    <div
      onClick={onClick}
      style={{
        position: "absolute",
        left: node.x,
        top: node.y,
        width: NODE_W,
        height: NODE_H,
        background: ss.bg,
        border: `2px solid ${focused ? t.accent : ss.border}`,
        borderRadius: 6,
        opacity: ss.opacity,
        boxShadow: focused
          ? `0 0 0 3px ${t.accent}, 0 4px 16px rgba(0,0,0,0.5)`
          : "0 2px 8px rgba(0,0,0,0.3)",
        cursor: node.status === "locked" ? "not-allowed" : "pointer",
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "0 8px",
        transition: "box-shadow 0.15s, border-color 0.15s",
        userSelect: "none",
        overflow: "hidden",
      }}
    >
      {/* Medallion */}
      <div style={{
        width: 44,
        height: 44,
        borderRadius: "50%",
        background: ss.medallionBg,
        border: `2px solid ${ss.border}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}>
        <node.Icon size={24} color={ss.medallionFg} />
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontFamily: t.fontHead,
          fontSize: 11,
          letterSpacing: "0.08em",
          color: t.ink,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}>
          {node.name}
        </div>
        <div style={{ fontSize: 10, color: t.inkSoft, marginBottom: 3 }}>{node.cost} ◈</div>

        {/* Unlock chips */}
        <div style={{ display: "flex", gap: 3, flexWrap: "nowrap", overflow: "hidden" }}>
          {node.unlocks.slice(0, 3).map((u) => (
            <div
              key={u.label}
              title={u.label}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                background: `${u.color}22`,
                border: `1px solid ${u.color}66`,
                borderRadius: 3,
                padding: "1px 3px",
              }}
            >
              <u.chip size={10} color={u.color} />
              <span style={{ fontSize: 9, color: u.color, fontFamily: t.fontBody }}>{u.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Boost indicator */}
      {node.boost && node.status !== "researched" && (
        <div
          title={`Boost: ${node.boost}`}
          style={{
            position: "absolute",
            top: 4,
            right: 4,
            width: 14,
            height: 14,
            borderRadius: "50%",
            background: node.status === "boosted" ? t.science : t.paperEdge,
            border: `1px solid ${node.status === "boosted" ? t.science : t.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span style={{ fontSize: 9, color: node.status === "boosted" ? t.paper : t.inkSoft }}>⚡</span>
        </div>
      )}
    </div>
  );
}

// ─── EraHeader ────────────────────────────────────────────────────────────────

const ERAS = ["Ancient", "Classical", "Medieval", "Renaissance", "Industrial", "Modern", "Atomic", "Information"];
const ERA_COLORS: Record<string, string> = {
  Ancient: "#8b6a2a",
  Classical: "#6a4a8a",
  Medieval: "#2a4a6a",
  Renaissance: "#2a6a4a",
  Industrial: "#6a2a2a",
  Modern: "#2a5a6a",
  Atomic: "#4a2a6a",
  Information: "#2a4a2a",
};

function EraHeaders({ kind }: { kind: "tech" | "civics" }) {
  const t = useTheme();
  const colCount = kind === "tech" ? 7 : 6;
  const eraLabels = ERAS.slice(0, colCount);

  return (
    <div style={{
      position: "absolute",
      top: 0,
      left: 0,
      display: "flex",
      pointerEvents: "none",
    }}>
      {eraLabels.map((era, i) => (
        <div
          key={era}
          style={{
            width: COL_W,
            marginLeft: i === 0 ? COL_X0 : 0,
            height: ROW_Y0 - 4,
            display: "flex",
            alignItems: "flex-end",
            paddingBottom: 2,
            paddingLeft: 8,
          }}
        >
          <span style={{
            fontFamily: t.fontHead,
            fontSize: 10,
            letterSpacing: "0.15em",
            textTransform: "uppercase",
            color: ERA_COLORS[era] ?? t.inkSoft,
            borderBottom: `2px solid ${ERA_COLORS[era] ?? t.paperEdge}`,
            paddingBottom: 2,
            paddingRight: 12,
          }}>
            {era}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── TreeSidebar ──────────────────────────────────────────────────────────────

type FilterStatus = "all" | NodeStatus;

function TreeSidebar({
  search,
  onSearch,
  filter,
  onFilter,
  hideKey,
  onHideKey,
}: {
  search: string;
  onSearch: (v: string) => void;
  filter: FilterStatus;
  onFilter: (v: FilterStatus) => void;
  hideKey: boolean;
  onHideKey: (v: boolean) => void;
}) {
  const t = useTheme();
  const filters: FilterStatus[] = ["all", "researched", "available", "boosted", "locked"];

  return (
    <div style={{
      width: 200,
      flexShrink: 0,
      background: t.paper,
      borderRight: `2px solid ${t.border}`,
      display: "flex",
      flexDirection: "column",
      overflowY: "auto",
      padding: 10,
      gap: 10,
    }}>
      {/* Search */}
      <div>
        <div style={{
          fontFamily: t.fontHead,
          fontSize: 9,
          letterSpacing: "0.1em",
          color: t.inkSoft,
          textTransform: "uppercase",
          marginBottom: 4,
        }}>
          Search
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Filter..."
          style={{
            width: "100%",
            padding: "4px 8px",
            background: t.paperDark,
            border: `1px solid ${t.border}`,
            borderRadius: 3,
            fontFamily: t.fontBody,
            fontSize: 12,
            color: t.ink,
            outline: "none",
            boxSizing: "border-box",
          }}
        />
      </div>

      {/* Filter pills */}
      <div>
        <div style={{
          fontFamily: t.fontHead,
          fontSize: 9,
          letterSpacing: "0.1em",
          color: t.inkSoft,
          textTransform: "uppercase",
          marginBottom: 4,
        }}>
          Status
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {filters.map((f) => (
            <button
              key={f}
              onClick={() => onFilter(f)}
              style={{
                padding: "3px 8px",
                background: filter === f ? t.accent : t.paperDark,
                border: `1px solid ${filter === f ? t.border : t.borderInner}`,
                borderRadius: 12,
                fontFamily: t.fontBody,
                fontSize: 11,
                color: filter === f ? t.paper : t.ink,
                cursor: "pointer",
                textTransform: "capitalize",
                textAlign: "left",
              }}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Hide unlocked */}
      <div>
        <label style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          cursor: "pointer",
          fontFamily: t.fontBody,
          fontSize: 12,
          color: t.ink,
        }}>
          <input
            type="checkbox"
            checked={hideKey}
            onChange={(e) => onHideKey(e.target.checked)}
            style={{ accentColor: t.accent }}
          />
          Hide Researched
        </label>
      </div>

      {/* Legend */}
      <div>
        <div style={{
          fontFamily: t.fontHead,
          fontSize: 9,
          letterSpacing: "0.1em",
          color: t.inkSoft,
          textTransform: "uppercase",
          marginBottom: 6,
        }}>
          Legend
        </div>
        {[
          { label: "Researched", color: t.inkSoft },
          { label: "Available", color: t.accent },
          { label: "Boosted", color: t.science },
          { label: "Locked", color: t.paperEdge },
        ].map((l) => (
          <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: l.color, flexShrink: 0 }} />
            <span style={{ fontSize: 11, color: t.ink, fontFamily: t.fontBody }}>{l.label}</span>
          </div>
        ))}
      </div>

      {/* Unlock chip legend */}
      <div>
        <div style={{
          fontFamily: t.fontHead,
          fontSize: 9,
          letterSpacing: "0.1em",
          color: t.inkSoft,
          textTransform: "uppercase",
          marginBottom: 6,
        }}>
          Unlocks
        </div>
        {[
          { chip: ChipUnit, label: "Unit", color: t.production },
          { chip: ChipBuilding, label: "Building", color: t.production },
          { chip: ChipDistrict, label: "District", color: t.science },
          { chip: ChipWonder, label: "Wonder", color: t.gold },
          { chip: ChipPolicy, label: "Policy", color: t.culture },
          { chip: ChipGovernment, label: "Government", color: t.culture },
          { chip: ChipImprovement, label: "Improvement", color: t.food },
        ].map((l) => (
          <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
            <l.chip size={11} color={l.color} />
            <span style={{ fontSize: 10, color: t.ink, fontFamily: t.fontBody }}>{l.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── EraTimeline ──────────────────────────────────────────────────────────────

function EraTimeline({ currentEra, turn }: { currentEra: string; turn: number }) {
  const t = useTheme();
  return (
    <div style={{
      height: 76,
      background: t.paperDark,
      borderTop: `2px solid ${t.border}`,
      display: "flex",
      alignItems: "center",
      padding: "0 20px",
      gap: 4,
      overflowX: "auto",
      flexShrink: 0,
    }}>
      {ERAS.map((era, i) => {
        const isCurrent = era === currentEra;
        const isPast = ERAS.indexOf(currentEra) > i;
        return (
          <div key={era} style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <div style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
            }}>
              <div style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: isCurrent ? ERA_COLORS[era] ?? t.accent : isPast ? t.inkSoft : t.paperEdge,
                border: `2px solid ${isCurrent ? t.border : t.borderInner}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: isCurrent ? "0 0 0 3px rgba(139,58,46,0.3)" : "none",
              }}>
                <span style={{ fontSize: 8, fontFamily: t.fontHead, color: isCurrent ? t.paper : isPast ? t.paper : t.ink, textAlign: "center", letterSpacing: "0.05em" }}>
                  {era.slice(0, 3).toUpperCase()}
                </span>
              </div>
              <span style={{ fontSize: 9, fontFamily: t.fontBody, color: isCurrent ? t.ink : t.inkSoft, whiteSpace: "nowrap" }}>
                {era}
              </span>
            </div>
            {i < ERAS.length - 1 && (
              <div style={{
                width: 32,
                height: 2,
                background: isPast ? t.inkSoft : t.paperEdge,
                marginBottom: 16,
              }} />
            )}
          </div>
        );
      })}
      {/* Turn flag */}
      <div style={{
        marginLeft: 16,
        paddingLeft: 16,
        borderLeft: `1px solid ${t.borderInner}`,
        fontFamily: t.fontHead,
        fontSize: 10,
        color: t.inkSoft,
        letterSpacing: "0.1em",
        whiteSpace: "nowrap",
      }}>
        TURN {turn}
      </div>
    </div>
  );
}

// ─── CivTree ──────────────────────────────────────────────────────────────────

interface CivTreeProps {
  kind: "tech" | "civics";
  turn: number;
}

function CivTree({ kind, turn }: CivTreeProps) {
  const t = THEME;
  const router = useRouter();
  const [focused, setFocused] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [hideKey, setHideKey] = useState(false);
  const [filter, setFilter] = useState<FilterStatus>("all");

  const nodes = kind === "tech" ? TECH_NODES : CIVIC_NODES;
  const edges = kind === "tech" ? TECH_EDGES : CIVIC_EDGES;
  const title = kind === "tech" ? "Technology Tree" : "Civics Tree";
  const currentEra = "Ancient";
  const themeColor = kind === "tech" ? t.science : t.culture;

  // Build node map for edges
  const nodeMap = useMemo(() => {
    const m: Record<string, TreeNode> = {};
    for (const n of nodes) m[n.id] = n;
    return m;
  }, [nodes]);

  // Filter nodes
  const visibleNodes = useMemo(() => {
    return nodes.filter((n) => {
      if (hideKey && n.status === "researched") return false;
      if (filter !== "all" && n.status !== filter) return false;
      if (search && !n.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [nodes, hideKey, filter, search]);

  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  // Canvas dimensions
  const maxX = Math.max(...nodes.map((n) => n.x)) + 280;
  const maxY = Math.max(...nodes.map((n) => n.y)) + 100;

  return (
    <ThemeCtx.Provider value={t}>
      <div style={{
        position: "fixed",
        inset: 0,
        background: t.paper,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        fontFamily: t.fontBody,
        color: t.ink,
      }}>
        {/* Vignette overlay */}
        <div style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse at center, transparent 50%, rgba(44,30,16,0.25) 100%)",
          pointerEvents: "none",
          zIndex: 1,
        }} />

        {/* Top header */}
        <div style={{
          flexShrink: 0,
          height: 52,
          background: t.paperDark,
          borderBottom: `2px solid ${t.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 20px",
          zIndex: 10,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              background: themeColor,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}>
              {kind === "tech" ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="3" fill={t.paper} />
                  {[0,45,90,135,180,225,270,315].map((deg,i) => (
                    <ellipse key={i} cx="12" cy="12" rx="9" ry="3" stroke={t.paper} strokeWidth="1.2" transform={`rotate(${deg*2} 12 12)`} />
                  ))}
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill={t.paper}>
                  <rect x="4" y="18" width="16" height="2" />
                  <rect x="5" y="7" width="2" height="11" />
                  <rect x="11" y="7" width="2" height="11" />
                  <rect x="17" y="7" width="2" height="11" />
                  <rect x="4" y="5" width="16" height="2" />
                  <ellipse cx="12" cy="4" rx="8" ry="2" />
                </svg>
              )}
            </div>
            <span style={{
              fontFamily: t.fontHead,
              fontSize: 16,
              letterSpacing: "0.2em",
              color: t.ink,
              textTransform: "uppercase",
            }}>
              {title}
            </span>
          </div>

          <button
            onClick={() => router.push("/play")}
            style={{
              padding: "6px 16px",
              background: t.paperDark,
              border: `1px solid ${t.border}`,
              borderRadius: 3,
              fontFamily: t.fontHead,
              fontSize: 10,
              letterSpacing: "0.1em",
              color: t.inkSoft,
              cursor: "pointer",
              textTransform: "uppercase",
            }}
          >
            ← Back to Game
          </button>
        </div>

        {/* Main area: sidebar + canvas */}
        <div style={{ flex: 1, display: "flex", overflow: "hidden", position: "relative", zIndex: 2 }}>
          {/* Left sidebar */}
          <TreeSidebar
            search={search}
            onSearch={setSearch}
            filter={filter}
            onFilter={setFilter}
            hideKey={hideKey}
            onHideKey={setHideKey}
          />

          {/* Tree canvas */}
          <div style={{
            flex: 1,
            overflow: "auto",
            position: "relative",
            background: `repeating-linear-gradient(0deg, transparent, transparent 91px, ${t.borderInner} 91px, ${t.borderInner} 92px), repeating-linear-gradient(90deg, transparent, transparent 279px, ${t.borderInner} 279px, ${t.borderInner} 280px)`,
          }}>
            {/* Era column headers */}
            <EraHeaders kind={kind} />

            {/* SVG edges */}
            <svg
              style={{ position: "absolute", top: 0, left: 0, pointerEvents: "none", overflow: "visible" }}
              width={maxX}
              height={maxY}
            >
              {edges.map((e) => {
                const from = nodeMap[e.from];
                const to = nodeMap[e.to];
                if (!from || !to) return null;
                const bothVisible = visibleIds.has(e.from) && visibleIds.has(e.to);
                const fromResearched = from.status === "researched";
                return (
                  <path
                    key={`${e.from}-${e.to}`}
                    d={edgePath(from, to)}
                    fill="none"
                    stroke={fromResearched ? t.inkSoft : t.paperEdge}
                    strokeWidth={fromResearched ? 2 : 1.5}
                    strokeDasharray={fromResearched ? "none" : "6 4"}
                    opacity={bothVisible ? 0.7 : 0.2}
                  />
                );
              })}
            </svg>

            {/* Nodes */}
            <div style={{ position: "relative", width: maxX, height: maxY }}>
              {visibleNodes.map((node) => (
                <TreeNodeCard
                  key={node.id}
                  node={node}
                  focused={focused === node.id}
                  onClick={() => setFocused(focused === node.id ? null : node.id)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Era timeline */}
        <EraTimeline currentEra={currentEra} turn={turn} />
      </div>
    </ThemeCtx.Provider>
  );
}

export { CivTree };
