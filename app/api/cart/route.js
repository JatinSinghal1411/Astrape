import { NextResponse } from "next/server"
import clientPromise from "../../../lib/mongodb.js"
import { authenticateToken } from "../../../lib/auth.js"
import { ObjectId } from "mongodb"

// GET /api/cart - Get user's cart with product details
export async function GET(request) {
  try {
    // Verify authentication
    const authResult = authenticateToken(request)
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    // Get user's cart
    const user = await db
      .collection("users")
      .findOne({ _id: new ObjectId(authResult.userId) }, { projection: { cart: 1 } })

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Get product details for cart items
    const cartItems = user.cart || []
    const cartWithDetails = []

    for (const item of cartItems) {
      const product = await db.collection("products").findOne({
        _id: new ObjectId(item.productId),
      })

      if (product) {
        cartWithDetails.push({
          productId: item.productId,
          quantity: item.quantity,
          product: {
            _id: product._id,
            name: product.name,
            price: product.price,
            image: product.image,
            stock: product.stock,
            category: product.category,
          },
          subtotal: product.price * item.quantity,
        })
      }
    }

    // Calculate totals
    const totalItems = cartWithDetails.reduce((sum, item) => sum + item.quantity, 0)
    const totalAmount = cartWithDetails.reduce((sum, item) => sum + item.subtotal, 0)

    return NextResponse.json({
      cart: cartWithDetails,
      summary: {
        totalItems,
        totalAmount: Number.parseFloat(totalAmount.toFixed(2)),
      },
    })
  } catch (error) {
    console.error("  Error fetching cart:", error)
    return NextResponse.json({ error: "Failed to fetch cart" }, { status: 500 })
  }
}

// POST /api/cart - Add item to cart
export async function POST(request) {
  try {
    // Verify authentication
    const authResult = authenticateToken(request)
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const { productId, quantity = 1 } = await request.json()

    // Validation
    if (!productId) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 })
    }

    if (!ObjectId.isValid(productId)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 })
    }

    if (quantity <= 0) {
      return NextResponse.json({ error: "Quantity must be greater than 0" }, { status: 400 })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    // Check if product exists and has sufficient stock
    const product = await db.collection("products").findOne({
      _id: new ObjectId(productId),
    })

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (product.stock < quantity) {
      return NextResponse.json({ error: "Insufficient stock" }, { status: 400 })
    }

    // Get user's current cart
    const user = await db
      .collection("users")
      .findOne({ _id: new ObjectId(authResult.userId) }, { projection: { cart: 1 } })

    const currentCart = user.cart || []
    const existingItemIndex = currentCart.findIndex((item) => item.productId === productId)

    let updatedCart
    if (existingItemIndex >= 0) {
      // Update existing item quantity
      const newQuantity = currentCart[existingItemIndex].quantity + quantity

      if (newQuantity > product.stock) {
        return NextResponse.json({ error: "Cannot add more items than available stock" }, { status: 400 })
      }

      updatedCart = [...currentCart]
      updatedCart[existingItemIndex].quantity = newQuantity
    } else {
      // Add new item to cart
      updatedCart = [...currentCart, { productId, quantity }]
    }

    // Update user's cart
    await db.collection("users").updateOne({ _id: new ObjectId(authResult.userId) }, { $set: { cart: updatedCart } })

    return NextResponse.json({
      message: "Item added to cart successfully",
      cart: updatedCart,
    })
  } catch (error) {
    console.error("  Error adding to cart:", error)
    return NextResponse.json({ error: "Failed to add item to cart" }, { status: 500 })
  }
}

// PUT /api/cart - Update item quantity
export async function PUT(request) {
  try {
    // Verify authentication
    const authResult = authenticateToken(request)
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const { productId, quantity } = await request.json()

    // Validation
    if (!productId || quantity === undefined) {
      return NextResponse.json({ error: "Product ID and quantity are required" }, { status: 400 })
    }

    if (!ObjectId.isValid(productId)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 })
    }

    if (quantity < 0) {
      return NextResponse.json({ error: "Quantity cannot be negative" }, { status: 400 })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    // Check product stock if quantity > 0
    if (quantity > 0) {
      const product = await db.collection("products").findOne({
        _id: new ObjectId(productId),
      })

      if (!product) {
        return NextResponse.json({ error: "Product not found" }, { status: 404 })
      }

      if (product.stock < quantity) {
        return NextResponse.json({ error: "Insufficient stock" }, { status: 400 })
      }
    }

    // Get user's current cart
    const user = await db
      .collection("users")
      .findOne({ _id: new ObjectId(authResult.userId) }, { projection: { cart: 1 } })

    const currentCart = user.cart || []
    const existingItemIndex = currentCart.findIndex((item) => item.productId === productId)

    if (existingItemIndex === -1) {
      return NextResponse.json({ error: "Item not found in cart" }, { status: 404 })
    }

    const updatedCart = [...currentCart]

    if (quantity === 0) {
      // Remove item from cart
      updatedCart.splice(existingItemIndex, 1)
    } else {
      // Update quantity
      updatedCart[existingItemIndex].quantity = quantity
    }

    // Update user's cart
    await db.collection("users").updateOne({ _id: new ObjectId(authResult.userId) }, { $set: { cart: updatedCart } })

    return NextResponse.json({
      message: quantity === 0 ? "Item removed from cart" : "Cart updated successfully",
      cart: updatedCart,
    })
  } catch (error) {
    console.error("  Error updating cart:", error)
    return NextResponse.json({ error: "Failed to update cart" }, { status: 500 })
  }
}

// DELETE /api/cart - Remove item from cart
export async function DELETE(request) {
  try {
    // Verify authentication
    const authResult = authenticateToken(request)
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const { searchParams } = new URL(request.url)
    const productId = searchParams.get("productId")

    if (!productId) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 })
    }

    if (!ObjectId.isValid(productId)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 })
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    // Get user's current cart
    const user = await db
      .collection("users")
      .findOne({ _id: new ObjectId(authResult.userId) }, { projection: { cart: 1 } })

    const currentCart = user.cart || []
    const updatedCart = currentCart.filter((item) => item.productId !== productId)

    if (updatedCart.length === currentCart.length) {
      return NextResponse.json({ error: "Item not found in cart" }, { status: 404 })
    }

    // Update user's cart
    await db.collection("users").updateOne({ _id: new ObjectId(authResult.userId) }, { $set: { cart: updatedCart } })

    return NextResponse.json({
      message: "Item removed from cart successfully",
      cart: updatedCart,
    })
  } catch (error) {
    console.error("  Error removing from cart:", error)
    return NextResponse.json({ error: "Failed to remove item from cart" }, { status: 500 })
  }
}
