import { NextResponse } from "next/server"
import clientPromise from "../../../../lib/mongodb.js"
import { authenticateToken } from "../../../../lib/auth.js"
import { ObjectId } from "mongodb"

// GET /api/products/[id] - Get single product
export async function GET(request, { params }) {
  try {
    const { id } = params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    const product = await db.collection("products").findOne({
      _id: new ObjectId(id),
    })

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    return NextResponse.json({ product })
  } catch (error) {
    console.error("  Error fetching product:", error)
    return NextResponse.json({ error: "Failed to fetch product" }, { status: 500 })
  }
}

// PUT /api/products/[id] - Update product (protected)
export async function PUT(request, { params }) {
  try {
    // Verify authentication
    const authResult = authenticateToken(request)
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const { id } = params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 })
    }

    const updateData = await request.json()
    const { name, description, price, category, image, stock } = updateData

    // Build update object (only include provided fields)
    const updateFields = {}
    if (name) updateFields.name = name
    if (description) updateFields.description = description
    if (price) updateFields.price = Number.parseFloat(price)
    if (category) updateFields.category = category
    if (image) updateFields.image = image
    if (stock !== undefined) updateFields.stock = Number.parseInt(stock)
    updateFields.updatedAt = new Date()

    const client = await clientPromise
    const db = client.db("ecommerce")

    const result = await db.collection("products").updateOne({ _id: new ObjectId(id) }, { $set: updateFields })

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    // Get updated product
    const updatedProduct = await db.collection("products").findOne({
      _id: new ObjectId(id),
    })

    return NextResponse.json({
      message: "Product updated successfully",
      product: updatedProduct,
    })
  } catch (error) {
    console.error("  Error updating product:", error)
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 })
  }
}

// DELETE /api/products/[id] - Delete product (protected)
export async function DELETE(request, { params }) {
  try {
    // Verify authentication
    const authResult = authenticateToken(request)
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const { id } = params

    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    const result = await db.collection("products").deleteOne({
      _id: new ObjectId(id),
    })

    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    return NextResponse.json({
      message: "Product deleted successfully",
    })
  } catch (error) {
    console.error("  Error deleting product:", error)
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 })
  }
}
