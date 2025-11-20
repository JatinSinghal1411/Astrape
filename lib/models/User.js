export const UserSchema = {
  _id: "ObjectId",
  email: "string",
  password: "string", // hashed
  name: "string",
  createdAt: "Date",
  cart: [
    {
      productId: "ObjectId",
      quantity: "number",
    },
  ],
}

export const createUserIndexes = async (db) => {
  await db.collection("users").createIndex({ email: 1 }, { unique: true })
}
