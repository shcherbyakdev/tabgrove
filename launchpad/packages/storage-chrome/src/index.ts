import type { StorageAdapter, Item, Space, UserPreferences } from "@launchpad/shared"
import { DEFAULT_USER } from "@launchpad/shared"

const KEYS = {
  items: "launchpad_items",
  spaces: "launchpad_spaces",
  user: "launchpad_user",
} as const

export class ChromeStorageAdapter implements StorageAdapter {
  async getItems(): Promise<Item[]> {
    const result = await chrome.storage.sync.get([KEYS.items])
    return (result[KEYS.items] as Item[]) ?? []
  }

  async setItems(items: Item[]): Promise<void> {
    await chrome.storage.sync.set({ [KEYS.items]: items })
  }

  async getSpaces(): Promise<Space[]> {
    const result = await chrome.storage.sync.get([KEYS.spaces])
    return (result[KEYS.spaces] as Space[]) ?? []
  }

  async setSpaces(spaces: Space[]): Promise<void> {
    await chrome.storage.sync.set({ [KEYS.spaces]: spaces })
  }

  async getUser(): Promise<UserPreferences> {
    const result = await chrome.storage.sync.get([KEYS.user])
    return (result[KEYS.user] as UserPreferences) ?? { ...DEFAULT_USER }
  }

  async setUser(user: UserPreferences): Promise<void> {
    await chrome.storage.sync.set({ [KEYS.user]: user })
  }

  async getStorageUsage(): Promise<number> {
    return chrome.storage.sync.getBytesInUse()
  }

  onChanged(callback: () => void): () => void {
    const listener = () => callback()
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }
}
