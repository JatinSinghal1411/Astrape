"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { cartAPI, productAPI } from "@/lib/api"
import { useAuth } from "./auth-context"

interface CartItem {
  productId: string
  quantity: number
  product: {
    _id: string
    name: string
    price: number
    image: string
    stock: number
    category: string
  }
  subtotal: number
}

interface CartSummary {
  totalItems: number
  totalAmount: number
}

interface CartContextType {
  items: CartItem[]
  summary: CartSummary
  loading: boolean
  addToCart: (productId: string, quantity?: number) => Promise<void>
  updateQuantity: (productId: string, quantity: number) => Promise<void>
  removeFromCart: (productId: string) => Promise<void>
  clearCart: () => Promise<void>
  syncCart: () => Promise<void>
}

const CartContext = createContext<CartContextType | undefined>(undefined)

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [summary, setSummary] = useState<CartSummary>({ totalItems: 0, totalAmount: 0 })
  const [loading, setLoading] = useState(false)
  const { user } = useAuth()

  // Load cart from localStorage on mount
  useEffect(() => {
    const loadLocalCart = () => {
      try {
        const localCart = localStorage.getItem("cart")
        if (localCart) {
          const parsedCart = JSON.parse(localCart)
          setItems(parsedCart.items || [])
          setSummary(parsedCart.summary || { totalItems: 0, totalAmount: 0 })
          console.log("  Loaded cart from localStorage:", parsedCart.items?.length || 0, "items")
        }
      } catch (error) {
        console.error("  Error loading local cart:", error)
        // Clear corrupted cart data
        localStorage.removeItem("cart")
      }
    }

    loadLocalCart()
  }, [])

  // Sync cart when user logs in
  useEffect(() => {
    if (user) {
      syncCart()
    }
  }, [user])

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    const cartData = { items, summary }
    localStorage.setItem("cart", JSON.stringify(cartData))
    console.log("  Saved cart to localStorage:", items.length, "items")
  }, [items, summary])

  const syncCart = async () => {
    if (!user) return

    try {
      setLoading(true)
      console.log("  Syncing cart for user:", user.email)

      // Get server cart
      const serverCart = await cartAPI.getCart()
      console.log("  Server cart:", serverCart.cart.length, "items")

      // Get local cart
      const localCartData = localStorage.getItem("cart")
      const localCart = localCartData
        ? JSON.parse(localCartData)
        : { items: [], summary: { totalItems: 0, totalAmount: 0 } }
      console.log("  Local cart:", localCart.items.length, "items")

      // Merge carts - add local items to server cart
      for (const localItem of localCart.items) {
        try {
          const existingServerItem = serverCart.cart.find((item) => item.productId === localItem.productId)

          if (existingServerItem) {
            // Update quantity to sum of local and server quantities
            const newQuantity = existingServerItem.quantity + localItem.quantity
            await cartAPI.updateCartItem(localItem.productId, newQuantity)
            console.log("  Updated existing item quantity:", localItem.productId, "to", newQuantity)
          } else {
            // Add local item to server cart
            await cartAPI.addToCart(localItem.productId, localItem.quantity)
            console.log("  Added local item to server:", localItem.productId, "qty:", localItem.quantity)
          }
        } catch (error) {
          console.error("  Error syncing item:", localItem.productId, error)
        }
      }

      // Refresh cart from server after sync
      const updatedCart = await cartAPI.getCart()
      setItems(updatedCart.cart)
      setSummary(updatedCart.summary)

      // Clear local cart after successful sync
      localStorage.setItem("cart", JSON.stringify({ items: [], summary: { totalItems: 0, totalAmount: 0 } }))
      console.log("  Cart sync completed successfully")
    } catch (error) {
      console.error("  Error syncing cart:", error)
    } finally {
      setLoading(false)
    }
  }

  const addToCart = async (productId: string, quantity = 1) => {
    try {
      setLoading(true)
      console.log("  CartContext addToCart called - ProductID:", productId, "Quantity:", quantity)
      console.log("  User authenticated:", !!user)

      if (user) {
        console.log("  Adding to server cart for user:", user.email)
        console.log("  Calling cartAPI.addToCart...")

        const addResult = await cartAPI.addToCart(productId, quantity)
        console.log("  cartAPI.addToCart result:", addResult)

        console.log("  Fetching updated cart...")
        const updatedCart = await cartAPI.getCart()
        console.log("  Updated cart received:", updatedCart)

        setItems(updatedCart.cart)
        setSummary(updatedCart.summary)
        console.log(
          "  Cart state updated - Items:",
          updatedCart.cart.length,
          "Total:",
          updatedCart.summary.totalItems,
        )
      } else {
        // Add to local cart - fetch product details first
        console.log("  Adding to local cart:", productId, "qty:", quantity)

        // Fetch product details
        const productResponse = await productAPI.getProduct(productId)
        const product = productResponse.product

        if (!product) {
          throw new Error("Product not found")
        }

        // Check stock
        if (product.stock < quantity) {
          throw new Error("Insufficient stock")
        }

        const existingItemIndex = items.findIndex((item) => item.productId === productId)
        const updatedItems = [...items]

        if (existingItemIndex >= 0) {
          // Update existing item quantity
          const newQuantity = updatedItems[existingItemIndex].quantity + quantity

          if (newQuantity > product.stock) {
            throw new Error("Cannot add more items than available stock")
          }

          updatedItems[existingItemIndex] = {
            ...updatedItems[existingItemIndex],
            quantity: newQuantity,
            subtotal: product.price * newQuantity,
          }
        } else {
          // Add new item to local cart
          const newItem: CartItem = {
            productId,
            quantity,
            product: {
              _id: product._id,
              name: product.name,
              price: product.price,
              image: product.image,
              stock: product.stock,
              category: product.category,
            },
            subtotal: product.price * quantity,
          }
          updatedItems.push(newItem)
        }

        setItems(updatedItems)

        // Recalculate summary
        const newSummary = {
          totalItems: updatedItems.reduce((sum, item) => sum + item.quantity, 0),
          totalAmount: updatedItems.reduce((sum, item) => sum + item.subtotal, 0),
        }
        setSummary(newSummary)
        console.log("  Added to local cart successfully")
      }
    } catch (error) {
      console.error("  Error adding to cart:", error)
      if (error instanceof Error) {
        console.error("  Error message:", error.message)
        console.error("  Error stack:", error.stack)
      }
      throw error
    } finally {
      setLoading(false)
    }
  }

  const updateQuantity = async (productId: string, quantity: number) => {
    try {
      setLoading(true)

      if (user) {
        await cartAPI.updateCartItem(productId, quantity)
        const updatedCart = await cartAPI.getCart()
        setItems(updatedCart.cart)
        setSummary(updatedCart.summary)
      } else {
        // Update local cart
        const updatedItems = items
          .map((item) => {
            if (item.productId === productId) {
              if (quantity <= 0) {
                return null // Will be filtered out
              }
              return {
                ...item,
                quantity,
                subtotal: item.product.price * quantity,
              }
            }
            return item
          })
          .filter((item): item is CartItem => item !== null)

        setItems(updatedItems)

        const newSummary = {
          totalItems: updatedItems.reduce((sum, item) => sum + item.quantity, 0),
          totalAmount: updatedItems.reduce((sum, item) => sum + item.subtotal, 0),
        }
        setSummary(newSummary)
      }
    } catch (error) {
      console.error("  Error updating quantity:", error)
      throw error
    } finally {
      setLoading(false)
    }
  }

  const removeFromCart = async (productId: string) => {
    try {
      setLoading(true)

      if (user) {
        await cartAPI.removeFromCart(productId)
        const updatedCart = await cartAPI.getCart()
        setItems(updatedCart.cart)
        setSummary(updatedCart.summary)
      } else {
        // Remove from local cart
        const updatedItems = items.filter((item) => item.productId !== productId)
        setItems(updatedItems)

        const newSummary = {
          totalItems: updatedItems.reduce((sum, item) => sum + item.quantity, 0),
          totalAmount: updatedItems.reduce((sum, item) => sum + item.subtotal, 0),
        }
        setSummary(newSummary)
      }
    } catch (error) {
      console.error("  Error removing from cart:", error)
      throw error
    } finally {
      setLoading(false)
    }
  }

  const clearCart = async () => {
    try {
      setLoading(true)

      if (user) {
        await cartAPI.clearCart()
      }

      setItems([])
      setSummary({ totalItems: 0, totalAmount: 0 })

      // Explicitly clear localStorage
      localStorage.setItem("cart", JSON.stringify({ items: [], summary: { totalItems: 0, totalAmount: 0 } }))
      console.log("  Cart cleared successfully")
    } catch (error) {
      console.error("  Error clearing cart:", error)
      throw error
    } finally {
      setLoading(false)
    }
  }

  const value: CartContextType = {
    items,
    summary,
    loading,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    syncCart,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const context = useContext(CartContext)
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider")
  }
  return context
}
