import { NextResponse } from "next/server"
import clientPromise from "../../../../lib/mongodb.js"
import { authenticateToken } from "../../../../lib/auth.js"
import { ObjectId } from "mongodb"

// DELETE /api/cart/clear - Clear entire cart
export async function DELETE(request) {
  try {
    // Verify authentication
    const authResult = authenticateToken(request)
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    // Clear user's cart
    await db.collection("users").updateOne({ _id: new ObjectId(authResult.userId) }, { $set: { cart: [] } })

    return NextResponse.json({
      message: "Cart cleared successfully",
      cart: [],
    })
  } catch (error) {
    console.error("  Error clearing cart:", error)
    return NextResponse.json({ error: "Failed to clear cart" }, { status: 500 })
  }
}
