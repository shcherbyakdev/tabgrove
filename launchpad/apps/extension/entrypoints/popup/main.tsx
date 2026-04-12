import "../../styles/globals.css"
import { createRoot } from "react-dom/client"

const Popup = () => {
  return (
    <div className="w-80 p-4">
      <h1 className="text-lg font-semibold">Launchpad</h1>
      <p className="text-sm text-gray-500">Popup placeholder</p>
    </div>
  )
}

createRoot(document.getElementById("root")!).render(<Popup />)
