import clientPromise from "../lib/mongodb.js"
import { dummyProducts } from "../data/products.js"
import { createUserIndexes } from "../lib/models/User.js"
import { createProductIndexes } from "../lib/models/Product.js"
import bcrypt from "bcryptjs"
import { config } from "dotenv"
import { fileURLToPath } from "url"
import { dirname, join } from "path"

// Load environment variables from .env.local
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
config({ path: join(__dirname, "../.env.local") })

async function seedDatabase() {
  try {
    console.log("  Starting database seeding...")
    console.log("  MongoDB URI exists:", !!process.env.MONGODB_URI)

    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI environment variable is not set")
    }

    const client = await clientPromise
    const db = client.db("ecommerce")

    console.log("  Connected to MongoDB successfully")

    // Test basic connectivity
    try {
      const adminDb = client.db().admin()
      const serverStatus = await adminDb.serverStatus()
      console.log("  MongoDB server version:", serverStatus.version)
    } catch (adminError) {
      console.log("  Admin access not available, continuing with regular operations")
    }

    // Create indexes
    console.log("  Creating database indexes...")
    await createUserIndexes(db)
    await createProductIndexes(db)
    console.log("  Database indexes created successfully")

    console.log("  Creating admin user...")
    const adminEmail = "admin@ecommerce.com"
    const existingAdmin = await db.collection("users").findOne({ email: adminEmail })

    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash("admin123", 12)
      const adminUser = {
        name: "Admin User",
        email: adminEmail,
        password: hashedPassword,
        role: "admin",
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      await db.collection("users").insertOne(adminUser)
      console.log("  Admin user created successfully")
      console.log("  Admin credentials - Email: admin@ecommerce.com, Password: admin123")
    } else {
      console.log("  Admin user already exists")
    }

    // Check current products count
    const currentCount = await db.collection("products").countDocuments()
    console.log("  Current products in database:", currentCount)

    // Clear existing products
    if (currentCount > 0) {
      const deleteResult = await db.collection("products").deleteMany({})
      console.log("  Cleared existing products:", deleteResult.deletedCount)
    }

    // Prepare products with timestamps and IDs
    const productsWithTimestamps = dummyProducts.map((product, index) => ({
      ...product,
      _id: undefined, // Let MongoDB generate the ID
      createdAt: new Date(),
      updatedAt: new Date(),
    }))

    console.log("  Preparing to insert", productsWithTimestamps.length, "products...")

    // Insert products one by one to catch individual errors
    let insertedCount = 0
    for (const product of productsWithTimestamps) {
      try {
        await db.collection("products").insertOne(product)
        insertedCount++
        console.log(`  Inserted product: ${product.name}`)
      } catch (insertError) {
        console.error(`  Failed to insert product ${product.name}:`, insertError.message)
      }
    }

    console.log(`  Successfully inserted ${insertedCount} out of ${productsWithTimestamps.length} products`)

    // Verify insertion and display stats
    const finalCount = await db.collection("products").countDocuments()
    const electronicsCount = await db.collection("products").countDocuments({ category: "Electronics" })
    const booksCount = await db.collection("products").countDocuments({ category: "Books" })
    const clothingCount = await db.collection("products").countDocuments({ category: "Clothing" })

    console.log("  Database seeding completed!")
    console.log(`  Total products in database: ${finalCount}`)
    console.log(`  Electronics: ${electronicsCount}, Books: ${booksCount}, Clothing: ${clothingCount}`)

    console.log("  Seeding process finished successfully")
  } catch (error) {
    console.error("  Error seeding database:", error.message)
    console.error("  Error details:", error)
    if (error.stack) {
      console.error("  Error stack:", error.stack)
    }
    process.exit(1)
  }
}

seedDatabase().catch((error) => {
  console.error("  Unhandled error in seedDatabase:", error)
  process.exit(1)
})
