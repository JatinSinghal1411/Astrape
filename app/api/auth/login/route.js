import { NextResponse } from "next/server"
import clientPromise from "../../../../lib/mongodb.js"
import { comparePassword, generateToken } from "../../../../lib/auth.js"

export async function POST(request) {
  try {
    const { email, password } = await request.json()

    // Validation
    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    // Find user by email
    const user = await db.collection("users").findOne({ email })
    if (!user) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
    }

    // Verify password
    const isPasswordValid = await comparePassword(password, user.password)
    if (!isPasswordValid) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
    }

    // Generate JWT token
    const token = generateToken(user._id.toString())

    // Return user data without password
    const userResponse = {
      id: user._id,
      email: user.email,
      name: user.name,
      cart: user.cart || [],
    }

    return NextResponse.json(
      {
        message: "Login successful",
        user: userResponse,
        token,
      },
      { status: 200 },
    )
  } catch (error) {
    console.error("  Login error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
