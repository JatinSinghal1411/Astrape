import { NextResponse } from "next/server"
import clientPromise from "../../../lib/mongodb.js"
import { authenticateToken } from "../../../lib/auth.js"

// GET /api/products - Fetch products with filtering
export async function GET(request) {
  try {
    console.log("  Products API called")

    const { searchParams } = new URL(request.url)
    const category = searchParams.get("category")
    const priceGte = searchParams.get("price_gte")
    const priceLte = searchParams.get("price_lte")
    const search = searchParams.get("search")
    const limit = Number.parseInt(searchParams.get("limit")) || 50
    const page = Number.parseInt(searchParams.get("page")) || 1
    const skip = (page - 1) * limit

    const client = await clientPromise
    const db = client.db("ecommerce")
    console.log("  Connected to database")

    const totalProductsInDB = await db.collection("products").countDocuments({})
    console.log("  Total products in database:", totalProductsInDB)

    if (totalProductsInDB === 0) {
      console.log("  No products found in database. Please run the seeding script.")
      return NextResponse.json({
        products: [],
        pagination: { page: 1, limit, totalCount: 0, totalPages: 0 },
        categories: ["Electronics", "Books", "Clothing"], // Default categories
        message: "No products found. Please run the seeding script to populate the database.",
      })
    }

    // Build filter query
    const filter = {}

    if (category) {
      filter.category = category
    }

    if (priceGte || priceLte) {
      filter.price = {}
      if (priceGte) filter.price.$gte = Number.parseFloat(priceGte)
      if (priceLte) filter.price.$lte = Number.parseFloat(priceLte)
    }

    if (search) {
      filter.$text = { $search: search }
    }

    console.log("  Product filter:", filter)

    // Get products with filtering and pagination
    const products = await db
      .collection("products")
      .find(filter)
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 })
      .toArray()

    console.log("  Found products:", products.length)
    if (products.length > 0) {
      console.log("  Sample product:", {
        name: products[0].name,
        category: products[0].category,
        price: products[0].price,
      })
    }

    // Get total count for pagination
    const totalCount = await db.collection("products").countDocuments(filter)

    // Get unique categories for filter options
    let categories = await db.collection("products").distinct("category")
    console.log("  Available categories from DB:", categories)

    const expectedCategories = ["Electronics", "Books", "Clothing"]
    if (categories.length === 0) {
      categories = expectedCategories
    } else {
      // Add any missing expected categories
      expectedCategories.forEach((cat) => {
        if (!categories.includes(cat)) {
          categories.push(cat)
        }
      })
    }

    console.log("  Final categories returned:", categories)

    return NextResponse.json({
      products,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
      categories,
    })
  } catch (error) {
    console.error("  Error fetching products:", error)
    return NextResponse.json(
      {
        error: "Failed to fetch products",
        products: [],
        categories: ["Electronics", "Books", "Clothing"],
        pagination: { page: 1, limit: 50, totalCount: 0, totalPages: 0 },
      },
      { status: 500 },
    )
  }
}

// POST /api/products - Create new product (protected)
export async function POST(request) {
  try {
    // Verify authentication
    const authResult = authenticateToken(request)
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const productData = await request.json()
    const { name, description, price, category, image, stock } = productData

    // Validation
    if (!name || !description || !price || !category) {
      return NextResponse.json({ error: "Name, description, price, and category are required" }, { status: 400 })
    }

    if (price <= 0) {
      return NextResponse.json({ error: "Price must be greater than 0" }, { status: 400 })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    const newProduct = {
      name,
      description,
      price: Number.parseFloat(price),
      category,
      image: image || "/diverse-products-still-life.png",
      stock: Number.parseInt(stock) || 0,
      createdAt: new Date(),
    }

    const result = await db.collection("products").insertOne(newProduct)

    return NextResponse.json(
      {
        message: "Product created successfully",
        product: { ...newProduct, _id: result.insertedId },
      },
      { status: 201 },
    )
  } catch (error) {
    console.error("  Error creating product:", error)
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 })
  }
}
