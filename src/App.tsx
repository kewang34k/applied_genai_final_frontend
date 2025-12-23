import './App.css'
import ShopifyVoiceAssistant from './ShopifyVoiceAssistant'
import { CartProvider } from './context/CartContext'
import { ShoppingCart } from './components/ShoppingCart'

function App() {
  return (
    <CartProvider>
      <ShopifyVoiceAssistant />
      <ShoppingCart />
    </CartProvider>
  )
}

export default App
