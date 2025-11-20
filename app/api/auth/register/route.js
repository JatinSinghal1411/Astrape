import { NextResponse } from "next/server"
import clientPromise from "../../../../lib/mongodb.js"
import { hashPassword, generateToken } from "../../../../lib/auth.js"

export async function POST(request) {
  try {
    console.log("  Registration attempt started")
    const { email, password, name } = await request.json()
    console.log("  Registration data received:", { email, name })

    // Validation
    if (!email || !password || !name) {
      console.log("  Registration failed: Missing required fields")
      return NextResponse.json({ error: "Email, password, and name are required" }, { status: 400 })
    }

    if (password.length < 6) {
      console.log("  Registration failed: Password too short")
      return NextResponse.json({ error: "Password must be at least 6 characters long" }, { status: 400 })
    }

    console.log("  Attempting to connect to MongoDB...")
    const client = await clientPromise
    const db = client.db("ecommerce")
    console.log("  Connected to ecommerce database")

    // Check if user already exists
    console.log("  Checking for existing user...")
    const existingUser = await db.collection("users").findOne({ email })
    if (existingUser) {
      console.log("  Registration failed: User already exists")
      return NextResponse.json({ error: "User with this email already exists" }, { status: 409 })
    }

    // Hash password and create user
    console.log("  Hashing password...")
    const hashedPassword = await hashPassword(password)
    const newUser = {
      email,
      password: hashedPassword,
      name,
      cart: [],
      createdAt: new Date(),
    }

    console.log("  Inserting new user into database...")
    const result = await db.collection("users").insertOne(newUser)
    console.log("  User inserted successfully with ID:", result.insertedId)

    // Generate JWT token
    console.log("  Generating JWT token...")
    const token = generateToken(result.insertedId.toString())

    // Return user data without password
    const userResponse = {
      id: result.insertedId,
      email,
      name,
      cart: [],
    }

    console.log("  Registration completed successfully")
    return NextResponse.json(
      {
        message: "User registered successfully",
        user: userResponse,
        token,
      },
      { status: 201 },
    )
  } catch (error) {
    console.error("  Registration error:", error)
    console.error("  Error stack:", error.stack)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
