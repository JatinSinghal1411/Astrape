// API utility functions for frontend

// Generic API request function
async function apiRequest(endpoint, options = {}) {
  const url = endpoint.startsWith("/") ? endpoint : `/${endpoint}`
  const config = {
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    ...options,
  }

  // Add auth token if available
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token")
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }

  try {
    console.log("  Making API request to:", url)
    const response = await fetch(url, config)
    const data = await response.json()

    if (!response.ok) {
      console.error("  API error response:", data)
      throw new Error(data.error || "API request failed")
    }

    console.log("  API request successful:", url)
    return data
  } catch (error) {
    console.error("  API request error:", error)
    throw error
  }
}

// Product API functions
export const productAPI = {
  // Get all products with optional filtering
  getProducts: (filters = {}) => {
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        params.append(key, value)
      }
    })
    const queryString = params.toString()
    return apiRequest(`/api/products${queryString ? `?${queryString}` : ""}`)
  },

  // Get single product
  getProduct: (id) => apiRequest(`/api/products/${id}`),

  // Create product (admin)
  createProduct: (productData) =>
    apiRequest("/api/products", {
      method: "POST",
      body: JSON.stringify(productData),
    }),

  // Update product (admin)
  updateProduct: (id, productData) =>
    apiRequest(`/api/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(productData),
    }),

  // Delete product (admin)
  deleteProduct: (id) =>
    apiRequest(`/api/products/${id}`, {
      method: "DELETE",
    }),
}

// Cart API functions
export const cartAPI = {
  // Get user's cart
  getCart: () => apiRequest("/api/cart"),

  // Add item to cart
  addToCart: (productId, quantity = 1) =>
    apiRequest("/api/cart", {
      method: "POST",
      body: JSON.stringify({ productId, quantity }),
    }),

  // Update item quantity
  updateCartItem: (productId, quantity) =>
    apiRequest("/api/cart", {
      method: "PUT",
      body: JSON.stringify({ productId, quantity }),
    }),

  // Remove item from cart
  removeFromCart: (productId) =>
    apiRequest(`/api/cart?productId=${productId}`, {
      method: "DELETE",
    }),

  // Clear entire cart
  clearCart: () =>
    apiRequest("/api/cart/clear", {
      method: "DELETE",
    }),
}

// Auth API functions
export const authAPI = {
  // Register user
  register: (userData) =>
    apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(userData),
    }),

  // Login user
  login: (credentials) =>
    apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    }),

  // Verify token
  verifyToken: () => apiRequest("/api/auth/verify"),
}
