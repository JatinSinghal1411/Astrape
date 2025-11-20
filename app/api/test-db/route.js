import { NextResponse } from "next/server"
import clientPromise from "../../../lib/mongodb.js"

// GET /api/test-db - Test database connection and show collections
export async function GET() {
  try {
    console.log("  Testing database connection...")

    const client = await clientPromise
    const db = client.db("ecommerce")

    // List all collections
    const collections = await db.listCollections().toArray()
    console.log(
      "  Collections:",
      collections.map((c) => c.name),
    )

    // Count documents in each collection
    const stats = {}
    for (const collection of collections) {
      const count = await db.collection(collection.name).countDocuments()
      stats[collection.name] = count
    }

    // Get sample products with full details
    const sampleProducts = await db.collection("products").find({}).limit(5).toArray()

    // Get products by category for better overview
    const productsByCategory = await db
      .collection("products")
      .aggregate([{ $group: { _id: "$category", count: { $sum: 1 }, products: { $push: "$name" } } }])
      .toArray()

    return NextResponse.json({
      message: "Database connection successful",
      collections: collections.map((c) => c.name),
      documentCounts: stats,
      sampleProducts,
      productsByCategory,
      totalProducts: await db.collection("products").countDocuments(),
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error("  Database test error:", error)
    return NextResponse.json(
      {
        error: "Database connection failed",
        details: error.message,
      },
      { status: 500 },
    )
  }
}
