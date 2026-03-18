import { InventoryItem } from "./types";

export const mockInventory: InventoryItem[] = [
  {
    id: "SKU_TOP_001",
    name: "Summer Blue Tee",
    category: "tops",
    inStock: true,
    overlayAssetUrl: "/garments/top-blue.svg",
    tint: "#2f80ed"
  },
  {
    id: "SKU_TOP_002",
    name: "Classic Red Tee",
    category: "tops",
    inStock: true,
    overlayAssetUrl: "/garments/top-red.svg",
    tint: "#eb5757"
  },
  {
    id: "SKU_JACKET_001",
    name: "Street Black Jacket",
    category: "jackets",
    inStock: true,
    overlayAssetUrl: "/garments/jacket-black.svg",
    tint: "#1f1f1f"
  },
  {
    id: "SKU_DRESS_001",
    name: "Mint Midi Dress",
    category: "dresses",
    inStock: false,
    overlayAssetUrl: "/garments/dress-mint.svg",
    tint: "#27ae60"
  }
];
