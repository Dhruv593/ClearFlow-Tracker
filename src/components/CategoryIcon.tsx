import {
  Briefcase,
  Car,
  Coffee,
  Dumbbell,
  Gift,
  GraduationCap,
  Heart,
  Home,
  Laptop,
  LayoutGrid,
  Plane,
  Repeat,
  RotateCcw,
  ShoppingCart,
  TrendingUp,
  Utensils,
  Zap,
} from 'lucide-react';
import { CategoryIconName } from '../types/finance';

interface CategoryIconProps {
  name: CategoryIconName;
  className?: string;
}

export function CategoryIcon({ name, className = 'w-5 h-5' }: CategoryIconProps) {
  switch (name) {
    case 'home':
      return <Home className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'shopping_cart':
      return <ShoppingCart className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'restaurant':
      return <Utensils className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'directions_car':
      return <Car className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'bolt':
      return <Zap className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'subscriptions':
      return <Repeat className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'flight':
      return <Plane className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'favorite':
      return <Heart className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'school':
      return <GraduationCap className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'local_cafe':
      return <Coffee className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'fitness_center':
      return <Dumbbell className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'work':
      return <Briefcase className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'laptop_mac':
      return <Laptop className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'assignment_return':
      return <RotateCcw className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'trending_up':
      return <TrendingUp className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'redeem':
      return <Gift className={className} aria-hidden="true" strokeWidth={1.8} />;
    case 'category':
    default:
      return <LayoutGrid className={className} aria-hidden="true" strokeWidth={1.8} />;
  }
}
