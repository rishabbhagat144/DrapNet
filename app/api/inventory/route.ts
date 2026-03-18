import { NextRequest, NextResponse } from "next/server";
import { mockInventory } from "@/lib/mockInventory";

export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get("category");
  const inStockParam = request.nextUrl.searchParams.get("inStock");
  const inStockOnly = inStockParam !== "false";

  const items = mockInventory.filter((item) => {
    const stockOk = inStockOnly ? item.inStock : true;
    const categoryOk = category ? item.category === category : true;
    return stockOk && categoryOk;
  });

  return NextResponse.json(
    {
      items,
      total: items.length,
      generatedAt: new Date().toISOString()
    },
    { status: 200 }
  );
}
