import jwt from "jsonwebtoken"
import bcrypt from "bcryptjs"

// JWT utilities
export const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" })
}

export const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET)
  } catch (error) {
    return null
  }
}

// Password utilities
export const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(12)
  return bcrypt.hash(password, salt)
}

export const comparePassword = async (password, hashedPassword) => {
  return bcrypt.compare(password, hashedPassword)
}

// Middleware to verify JWT token
export const authenticateToken = (req) => {
  const authHeader = req.headers.get("Authorization"); // Correctly get the header
  const token = authHeader && authHeader.split(" ")[1] // Bearer TOKEN

  if (!token) {
    return { error: "Access token required", status: 401 }
  }

  const decoded = verifyToken(token)
  if (!decoded) {
    return { error: "Invalid or expired token", status: 403 }
  }

  return { userId: decoded.userId }
}