export type InventoryItem = {
  id: string;
  name: string;
  category: "tops" | "jackets" | "dresses";
  inStock: boolean;
  overlayAssetUrl: string;
  tint: string;
};
