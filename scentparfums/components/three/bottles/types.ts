import type { Product } from '@/data/products';
import type { Quality } from '@/lib/store';
import type { LiquidUniforms } from '../materials';

export interface BottleModelProps {
  product: Product;
  quality: Quality;
  /** Reçoit les uniforms du liquide pour l'animer (vague, inclinaison). */
  onLiquid?: (u: LiquidUniforms) => void;
}
