import { NextResponse } from "next/server";
import { PRODUCTS, Product } from "@/lib/data";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";

let serverProducts: Product[] = [...PRODUCTS];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const query = searchParams.get("q")?.toLowerCase();
  const sort = searchParams.get("sort");

  let products = [...serverProducts];

  if (isDatabaseConfigured()) {
    try {
      const dbProducts = await prisma.product.findMany({
        include: { category: true },
        orderBy: { createdAt: "desc" },
      });
      if (dbProducts && dbProducts.length > 0) {
        products = dbProducts.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          category: p.category.name,
          price: p.price,
          compareAtPrice: p.compareAtPrice || undefined,
          rating: p.rating,
          reviewsCount: p.reviewsCount,
          inventory: p.inventory,
          description: p.description,
          features: p.tags.length > 0 ? p.tags : ["Precision engineering"],
          specs: { Category: p.category.name },
          colors: [{ name: "Obsidian", hex: "#0f172a" }],
          images: p.images.length > 0 ? p.images : ["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80"],
          isFeatured: p.isFeatured,
        }));
      }
    } catch (e) {
      console.warn("[Products API] Database query error, using in-memory:", (e as Error).message);
    }
  }

  let filtered = [...products];

  if (category && category !== "all") {
    filtered = filtered.filter((p) => p.category.toLowerCase() === category.toLowerCase());
  }

  if (query) {
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.features.some((f) => f.toLowerCase().includes(query))
    );
  }

  if (sort === "price-asc") {
    filtered.sort((a, b) => a.price - b.price);
  } else if (sort === "price-desc") {
    filtered.sort((a, b) => b.price - a.price);
  } else if (sort === "rating") {
    filtered.sort((a, b) => b.rating - a.rating);
  }

  return NextResponse.json({
    success: true,
    totalCount: filtered.length,
    products: filtered,
    syncedAt: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name || !body.price || !body.category) {
      return NextResponse.json(
        { error: "Product name, price, and category are required" },
        { status: 400 }
      );
    }

    const priceNum = Number(body.price);
    const inventoryNum = body.inventory !== undefined ? Number(body.inventory) : 25;
    if (!Number.isFinite(priceNum) || priceNum <= 0 || !Number.isFinite(inventoryNum) || inventoryNum < 0) {
      return NextResponse.json(
        { error: "Product price must be > 0 and inventory must be >= 0" },
        { status: 400 }
      );
    }

    const newProduct: Product = {
      id: body.id || `prod-${crypto.randomUUID().slice(0, 8)}`,
      name: String(body.name).trim(),
      slug:
        body.slug ||
        String(body.name)
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, ""),
      category: body.category,
      price: priceNum,
      compareAtPrice: body.compareAtPrice ? Number(body.compareAtPrice) : undefined,
      rating: body.rating || 4.8,
      reviewsCount: body.reviewsCount || 1,
      inventory: Math.floor(inventoryNum),
      description: body.description || "",
      features: body.features || ["Aerospace engineered precision"],
      specs: body.specs || { Warranty: "2-Year Manufacturer" },
      colors: body.colors || [{ name: "Obsidian", hex: "#0f172a" }],
      images: body.images || [
        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
      ],
      isFeatured: Boolean(body.isFeatured),
    };

    serverProducts = [newProduct, ...serverProducts];

    if (isDatabaseConfigured()) {
      try {
        const categorySlug = String(newProduct.category)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "general";
        const categoryRecord = await prisma.category.upsert({
          where: { slug: categorySlug },
          update: {},
          create: {
            name: newProduct.category,
            slug: categorySlug,
          },
        });
        await prisma.product.create({
          data: {
            id: newProduct.id,
            name: newProduct.name,
            slug: `${newProduct.slug}-${Date.now()}`,
            description: newProduct.description,
            price: newProduct.price,
            compareAtPrice: newProduct.compareAtPrice ?? null,
            inventory: newProduct.inventory,
            rating: newProduct.rating,
            reviewsCount: newProduct.reviewsCount,
            images: newProduct.images,
            tags: newProduct.features,
            isFeatured: Boolean(newProduct.isFeatured),
            categoryId: categoryRecord.id,
          },
        });
      } catch (dbErr) {
        console.warn("[Products API] Database create error, stored in memory:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Product catalog updated",
      product: newProduct,
    });
  } catch {
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const updated = await request.json();
    if (!updated.id) {
      return NextResponse.json({ error: "Missing product ID" }, { status: 400 });
    }

    serverProducts = serverProducts.map((p) =>
      p.id === updated.id ? { ...p, ...updated } : p
    );

    if (isDatabaseConfigured()) {
      try {
        await prisma.product.update({
          where: { id: updated.id },
          data: {
            ...(updated.name !== undefined ? { name: updated.name } : {}),
            ...(updated.description !== undefined ? { description: updated.description } : {}),
            ...(updated.price !== undefined ? { price: Number(updated.price) } : {}),
            ...(updated.inventory !== undefined ? { inventory: Number(updated.inventory) } : {}),
            ...(updated.isFeatured !== undefined ? { isFeatured: Boolean(updated.isFeatured) } : {}),
          },
        });
      } catch (dbErr) {
        console.warn("[Products API] Database update error:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Product inventory updated",
      product: updated,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Missing product id" }, { status: 400 });
  }

  serverProducts = serverProducts.filter((p) => p.id !== id);

  if (isDatabaseConfigured()) {
    try {
      await prisma.product.delete({
        where: { id },
      });
    } catch (dbErr) {
      console.warn("[Products API] Database delete error:", (dbErr as Error).message);
    }
  }

  return NextResponse.json({
    success: true,
    message: "Product deleted",
    remainingCount: serverProducts.length,
  });
}

