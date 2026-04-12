import type { Item, Space, UserPreferences } from "./types"

export interface StorageAdapter {
  getItems(): Promise<Item[]>
  setItems(items: Item[]): Promise<void>
  getSpaces(): Promise<Space[]>
  setSpaces(spaces: Space[]): Promise<void>
  getUser(): Promise<UserPreferences>
  setUser(user: UserPreferences): Promise<void>
  getStorageUsage(): Promise<number>
  onChanged(callback: () => void): () => void
}
