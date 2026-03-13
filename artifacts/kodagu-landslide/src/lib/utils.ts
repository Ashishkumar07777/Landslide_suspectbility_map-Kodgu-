import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCoordinate(coord: number | undefined): string {
  if (coord === undefined) return "N/A";
  return coord.toFixed(4);
}

export function getRiskColor(riskLevel: string) {
  switch (riskLevel.toLowerCase()) {
    case 'low':
    case 'green':
      return 'bg-safe text-safe-foreground border-safe/30 shadow-safe/20';
    case 'moderate':
    case 'yellow':
      return 'bg-warning text-warning-foreground border-warning/30 shadow-warning/20';
    case 'high':
    case 'orange':
      return 'bg-orange-500 text-white border-orange-500/30 shadow-orange-500/20';
    case 'critical':
    case 'very_high':
    case 'red':
      return 'bg-destructive text-destructive-foreground border-destructive/30 shadow-destructive/20 animate-pulse';
    default:
      return 'bg-muted text-muted-foreground border-muted shadow-none';
  }
}

export function getRiskHexColor(riskLevel: string) {
  switch (riskLevel.toLowerCase()) {
    case 'low':
    case 'green':
      return '#22c55e'; // safe
    case 'moderate':
    case 'yellow':
      return '#f59e0b'; // warning
    case 'high':
    case 'orange':
      return '#f97316'; // orange
    case 'critical':
    case 'very_high':
    case 'red':
      return '#ef4444'; // destructive
    default:
      return '#6b7280';
  }
}
