import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/theme';
import { AdminWorkerItem, WorkerVerificationStatus } from '@/types';

export type AdminNavSection = 'overview' | 'pending' | 'workers' | 'categories';

export type WorkerStatusFilter = 'all' | 'verified' | 'rejected' | 'suspended';

export interface PendingDecision {
  worker: AdminWorkerItem;
  decision: WorkerVerificationStatus;
}

export interface ZoomedDocState {
  title: string;
  url: string;
}

export interface CategoryVisualMeta {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  border: string;
  color: string;
}

export interface AdminNavMetaItem {
  title: string;
  subtitle: string;
  navLabel: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export const ADMIN_NAV_META: Record<AdminNavSection, AdminNavMetaItem> = {
  overview: {
    title: 'Executive Overview',
    subtitle: 'Barangay Tinago marketplace health, verification backlog, and trade coverage',
    navLabel: 'Overview',
    icon: 'speedometer-outline',
  },
  pending: {
    title: 'Verification Queue',
    subtitle: 'Inspect worker clearances and approve or reject Barangay Tinago applicants',
    navLabel: 'Verification Queue',
    icon: 'shield-checkmark-outline',
  },
  workers: {
    title: 'Worker Directory',
    subtitle: 'Search, audit, suspend, or re-verify managed skilled workers',
    navLabel: 'Worker Directory',
    icon: 'people-outline',
  },
  categories: {
    title: 'Service Categories',
    subtitle: 'Control active repair trades visible to Barangay Tinago residents',
    navLabel: 'Service Categories',
    icon: 'grid-outline',
  },
};

export function formatAdminDate(isoString?: string | null): string {
  if (!isoString) return 'Recent';
  try {
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) return 'Recent';
    return parsed.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

export function getWorkerStatusBadgeMeta(
  status: WorkerVerificationStatus
): { label: string; status: 'success' | 'warning' | 'error' | 'neutral' } {
  switch (status) {
    case 'verified':
      return { label: 'Verified', status: 'success' };
    case 'pending':
      return { label: 'Pending Review', status: 'warning' };
    case 'rejected':
      return { label: 'Rejected', status: 'error' };
    case 'suspended':
      return { label: 'Suspended', status: 'error' };
    default:
      return { label: 'Unknown', status: 'neutral' };
  }
}

export function getCategoryVisualMeta(categoryName: string): CategoryVisualMeta {
  const normalized = categoryName.trim().toLowerCase();

  if (normalized.includes('plumb') || normalized.includes('pipe') || normalized.includes('water')) {
    return {
      icon: 'water-outline',
      bg: Colors.categoryPlumbingBg,
      border: Colors.categoryPlumbingBorder,
      color: Colors.categoryPlumbingText,
    };
  }

  if (normalized.includes('electr') || normalized.includes('wir') || normalized.includes('power')) {
    return {
      icon: 'flash-outline',
      bg: Colors.categoryElectricalBg,
      border: Colors.categoryElectricalBorder,
      color: Colors.categoryElectricalText,
    };
  }

  if (
    normalized.includes('carpent') ||
    normalized.includes('wood') ||
    normalized.includes('roof') ||
    normalized.includes('mason')
  ) {
    return {
      icon: 'hammer-outline',
      bg: Colors.categoryCarpentryBg,
      border: Colors.categoryCarpentryBorder,
      color: Colors.categoryCarpentryText,
    };
  }

  if (
    normalized.includes('appliance') ||
    normalized.includes('aircon') ||
    normalized.includes('air cond') ||
    normalized.includes('hvac') ||
    normalized.includes('fridge') ||
    normalized.includes('refrigerat') ||
    normalized.includes('washer')
  ) {
    return {
      icon: 'hardware-chip-outline',
      bg: Colors.categoryApplianceBg,
      border: Colors.categoryApplianceBorder,
      color: Colors.categoryApplianceText,
    };
  }

  return {
    icon: 'construct-outline',
    bg: Colors.categoryGeneralBg,
    border: Colors.categoryGeneralBorder,
    color: Colors.categoryGeneralText,
  };
}

export function getWorkerDisplayName(worker: AdminWorkerItem): string {
  return worker.profile?.full_name || `@${worker.profile?.username || 'Worker'}`;
}
