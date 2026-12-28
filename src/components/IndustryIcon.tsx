import {
  Activity,
  Banknote,
  Building2,
  Compass,
  Cpu,
  CreditCard,
  Globe,
  Landmark,
  Plane,
  ShieldCheck,
  Ship,
  ShoppingBag,
  Users,
  UtensilsCrossed,
} from 'lucide-react';

interface IndustryIconProps {
  name: string;
  className?: string;
}

export function IndustryIcon({ name, className = 'h-4 w-4' }: IndustryIconProps) {
  switch (name) {
    case 'Globe':
      return <Globe className={className} />;
    case 'Compass':
      return <Compass className={className} />;
    case 'Landmark':
      return <Landmark className={className} />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} />;
    case 'Ship':
      return <Ship className={className} />;
    case 'Cpu':
      return <Cpu className={className} />;
    case 'Building2':
      return <Building2 className={className} />;
    case 'ShoppingBag':
      return <ShoppingBag className={className} />;
    case 'Plane':
      return <Plane className={className} />;
    case 'UtensilsCrossed':
      return <UtensilsCrossed className={className} />;
    case 'CreditCard':
      return <CreditCard className={className} />;
    case 'Users':
      return <Users className={className} />;
    case 'Banknote':
      return <Banknote className={className} />;
    default:
      return <Activity className={className} />;
  }
}
