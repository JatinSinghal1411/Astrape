import { NextResponse } from "next/server"
import clientPromise from "../../../../lib/mongodb.js"
import { authenticateToken } from "../../../../lib/auth.js"
import { ObjectId } from "mongodb"

export async function GET(request) {
  try {
    // Verify token
    const authResult = authenticateToken(request)
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    // Get user data
    const user = await db.collection("users").findOne(
      { _id: new ObjectId(authResult.userId) },
      { projection: { password: 0 } }, // Exclude password
    )

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const userResponse = {
      id: user._id,
      email: user.email,
      name: user.name,
      cart: user.cart || [],
    }

    return NextResponse.json(
      {
        message: "Token valid",
        user: userResponse,
      },
      { status: 200 },
    )
  } catch (error) {
    console.error("  Token verification error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
