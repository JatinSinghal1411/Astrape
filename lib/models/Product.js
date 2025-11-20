export const ProductSchema = {
  _id: "ObjectId",
  name: "string",
  description: "string",
  price: "number",
  category: "string",
  image: "string",
  stock: "number",
  createdAt: "Date",
}

export const createProductIndexes = async (db) => {
  await db.collection("products").createIndex({ category: 1 })
  await db.collection("products").createIndex({ price: 1 })
  await db.collection("products").createIndex({ name: "text", description: "text" })
}
