import {
  createIcons,
  ArrowRight,
  ArrowUpRight,
  Car,
  Check,
  ChevronRight,
  Copy,
  Mail,
  MapPin,
  Menu,
  Minus,
  Phone,
  Plus,
  SlidersHorizontal,
  Table,
  X
} from 'lucide';

const ICON_SET = {
  ArrowRight,
  ArrowUpRight,
  Car,
  Check,
  ChevronRight,
  Copy,
  Mail,
  MapPin,
  Menu,
  Minus,
  Phone,
  Plus,
  SlidersHorizontal,
  Table,
  X
};

export function renderIcons(root) {
  try {
    createIcons({
      icons: ICON_SET,
      attrs: { 'aria-hidden': 'true', 'stroke-width': '1.75' },
      ...(root ? { root } : {})
    });
  } catch (_) {
    // Icon rendering must never block core booking interactions
  }
}
