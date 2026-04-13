import type { Item, Space, UserPreferences, StorageUsage } from "./types"

export interface StorageAdapter {
  // Bulk operations (migration/initial sync)
  getItems(): Promise<Item[]>
  setItems(items: Item[]): Promise<void>
  getSpaces(): Promise<Space[]>
  setSpaces(spaces: Space[]): Promise<void>
  getUser(): Promise<UserPreferences>
  setUser(user: UserPreferences): Promise<void>

  // Granular operations
  upsertItem(item: Item): Promise<void>
  deleteItem(id: string): Promise<void>
  upsertSpace(space: Space): Promise<void>
  deleteSpace(id: string, inboxId?: string): Promise<void>

  // Storage info
  getStorageUsage(): Promise<StorageUsage>

  // Change listener
  onChanged(callback: () => void): () => void

  // Tier (optional — only Supabase adapter implements this)
  getUserTier?(): Promise<"free" | "paid">
}
