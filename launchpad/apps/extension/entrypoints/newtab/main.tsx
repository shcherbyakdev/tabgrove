import "../../styles/globals.css"
import { createRoot } from "react-dom/client"

const NewTab = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-2xl font-bold">Good morning</h1>
      <p className="text-gray-500">New tab placeholder</p>
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<NewTab />)
