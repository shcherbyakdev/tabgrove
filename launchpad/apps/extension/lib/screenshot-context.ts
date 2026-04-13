import { createContext, useContext } from "react"

export type GetScreenshotFn = (id: string) => Promise<string | null>

export const ScreenshotContext = createContext<GetScreenshotFn>(async () => null)

export const useGetScreenshot = () => useContext(ScreenshotContext)
